'use strict';
// Chromecast. La búsqueda y la señalización van por la red local, con el protocolo Cast v2. El vídeo es el WebRTC de siempre.
// La página que se abre en la tele es web/public/cast.html y se registra en Google con el identificador de cast.json.
const dgram=require('node:dgram'),tls=require('node:tls');
const NS='urn:x-cast:app.browscreen',CORE='urn:x-cast:com.google.cast.',SERVICE='_googlecast._tcp.local';
const local=ip=>/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(ip);
const word=(s,n=60)=>String(s||'').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,n);

// Búsqueda por mDNS. Desde un puerto cualquiera, cada equipo contesta solo a quien pregunta.
function question(name){
 const labels=name.split('.').flatMap(l=>[Buffer.from([Buffer.byteLength(l)]),Buffer.from(l)]);
 return Buffer.concat([Buffer.from([0,0,0,0,0,1,0,0,0,0,0,0]),...labels,Buffer.from([0,0,12,0,1])])
}
function readName(b,at){
 const labels=[];let next=0,jumps=0;
 for(;;){
  const n=b.readUInt8(at);
  if((n&0xc0)===0xc0){if(++jumps>10)throw Error();next||=at+2;at=b.readUInt16BE(at)&0x3fff;continue}
  if(n>63)throw Error();
  at++;if(!n)break;
  if(at+n>b.length||labels.length>20)throw Error();
  labels.push(b.toString('utf8',at,at+n));at+=n
 }
 return {name:labels.join('.'),next:next||at}
}
function records(b){
 const list=[];let at=12;
 for(let i=b.readUInt16BE(4);i>0;i--)at=readName(b,at).next+4;
 for(let i=b.readUInt16BE(6)+b.readUInt16BE(8)+b.readUInt16BE(10);i>0;i--){
  const {name,next}=readName(b,at),type=b.readUInt16BE(next),size=b.readUInt16BE(next+8),data=next+10;
  if(data+size>b.length)throw Error();
  if(type===12)list.push({name,type,target:readName(b,data).name});
  if(type===33)list.push({name,type,port:b.readUInt16BE(data+4),target:readName(b,data+6).name});
  if(type===1&&size===4)list.push({name,type,address:[...b.subarray(data,data+4)].join('.')});
  if(type===16){
   const text={};
   for(let p=data;p<data+size;){const n=b[p++],s=b.toString('utf8',p,Math.min(p+n,data+size)),cut=s.indexOf('=');if(cut>0)text[s.slice(0,cut)]=s.slice(cut+1);p+=n}
   list.push({name,type,text})
  }
  at=data+size
 }
 return list
}
function devices(packet,from){
 let list;try{list=records(packet)}catch{return []}
 return list.filter(r=>r.type===12&&r.name.toLowerCase()===SERVICE).flatMap(({target})=>{
  const at=list.find(r=>r.type===33&&r.name===target),info=list.find(r=>r.type===16&&r.name===target)?.text||{};
  if(!at||!at.port)return [];
  const ip=list.find(r=>r.type===1&&r.name===at.target)?.address||from;
  // El bit 1 de «ca» indica salida de vídeo. Los altavoces y los grupos de sonido no lo tienen.
  if(!local(ip)||info.ca&&!(Number(info.ca)&1))return [];
  return [{id:word(info.id||target),name:word(info.fn)||'Chromecast',model:word(info.md),ip,port:at.port}]
 })
}
function find(ip,ms=3500,target={address:'224.0.0.251',port:5353}){
 return new Promise((resolve,reject)=>{
  const found=new Map(),socket=dgram.createSocket('udp4'),ask=question(SERVICE);let again;
  const end=error=>{clearTimeout(timer);clearInterval(again);try{socket.close()}catch{}error?reject(error):resolve([...found.values()].sort((a,b)=>a.name.localeCompare(b.name)))};
  const timer=setTimeout(end,ms);
  socket.on('error',end);
  socket.on('message',(packet,from)=>{if(found.size<32)for(const d of devices(packet,from.address))found.set(d.id,d)});
  socket.bind(0,ip,()=>{
   try{if(target.address.startsWith('224.'))socket.setMulticastInterface(ip)}catch(e){return end(e)}
   const send=()=>socket.send(ask,target.port,target.address,()=>{});
   send();again=setInterval(send,900)
  })
 })
}

// CastMessage de Google, escrito a mano: seis campos no justifican una biblioteca.
const varint=n=>{const out=[];while(n>127){out.push(n&127|128);n=Math.floor(n/128)}out.push(n);return Buffer.from(out)};
const text=(field,s)=>{const b=Buffer.from(s);return Buffer.concat([Buffer.from([field<<3|2]),varint(b.length),b])};
function encode(m){
 const body=Buffer.concat([Buffer.from([8,0]),text(2,m.from),text(3,m.to),text(4,m.ns),Buffer.from([40,0]),text(6,JSON.stringify(m.data))]);
 const size=Buffer.alloc(4);size.writeUInt32BE(body.length);return Buffer.concat([size,body])
}
function decode(b){
 const m={};let at=0;
 const number=()=>{let n=0,k=1;for(;;){if(at>=b.length||k>2**42)throw Error();const x=b[at++];n+=(x&127)*k;if(x<128)return n;k*=128}};
 while(at<b.length){
  const key=number(),field=key>>3;
  if((key&7)===0){number();continue}
  if((key&7)!==2)throw Error();
  const size=number();if(at+size>b.length)throw Error();
  const name={2:'from',3:'to',4:'ns',6:'data'}[field];
  if(name)m[name]=b.toString('utf8',at,at+size);
  at+=size
 }
 m.data=m.data===undefined?null:JSON.parse(m.data);return m
}
// Abre la página de Browscreen en el Chromecast. Se resuelve cuando ya escucha.
// Su certificado es propio de cada aparato: el canal va cifrado, pero no demuestra que sea un Chromecast auténtico.
function connect({ip,port},appId,{message,closed,timeout=20000}){
 return new Promise((resolve,reject)=>{
  const me='sender-'+require('node:crypto').randomBytes(6).toString('hex');
  let data=Buffer.alloc(0),transport='',session='',request=0,heard=Date.now(),state='opening';
  const socket=tls.connect({host:ip,port,rejectUnauthorized:false});
  const send=(ns,body,to='receiver-0')=>{if(!socket.destroyed)socket.write(encode({from:me,to,ns,data:body}))};
  const end=why=>{
   if(state==='closed')return;
   const before=state;state='closed';clearTimeout(timer);clearInterval(beat);
   if(session)send(CORE+'receiver',{type:'STOP',requestId:++request,sessionId:session});
   socket.end();setTimeout(()=>socket.destroy(),400).unref();
   if(before==='open')closed(why);else reject(Error(why||'cancel'))
  };
  const timer=setTimeout(end,timeout,'timeout');
  const beat=setInterval(()=>{if(Date.now()-heard>15000)return end('lost');send(CORE+'tp.heartbeat',{type:'PING'})},5000);
  socket.setNoDelay(true);
  socket.on('secureConnect',()=>{
   send(CORE+'tp.connection',{type:'CONNECT'});
   send(CORE+'receiver',{type:'LAUNCH',requestId:++request,appId})
  });
  socket.on('error',()=>end('lost'));socket.on('close',()=>end('lost'));
  socket.on('data',chunk=>{
   heard=Date.now();data=Buffer.concat([data,chunk]);
   while(data.length>=4){
    const size=data.readUInt32BE(0);
    if(size>65536)return end('lost');
    if(data.length<4+size)return;
    let m;try{m=decode(data.subarray(4,4+size))}catch{return end('lost')}
    data=data.subarray(4+size);receive(m)
   }
  });
  function receive({ns,from,data:body}){
   if(state==='closed'||!body||typeof body!=='object')return;
   if(ns===CORE+'tp.heartbeat'){if(body.type==='PING')send(ns,{type:'PONG'},from);return}
   if(ns===CORE+'tp.connection'){if(body.type==='CLOSE'&&(from===transport||from==='receiver-0')){session='';end('ended')}return}
   if(ns===NS){if(state==='open'&&from===transport)message(body);return}
   if(ns!==CORE+'receiver')return;
   if(body.type==='LAUNCH_ERROR')return end(body.reason==='NOT_FOUND'?'missing':'refused');
   if(body.type!=='RECEIVER_STATUS')return;
   const app=(body.status?.applications||[]).find(a=>a.appId===appId);
   // Otra persona ha enviado algo a la tele, o alguien ha cerrado la página.
   if(!app||session&&app.sessionId!==session){if(session){session='';end('ended')}return}
   if(state!=='opening'||!app.namespaces?.some(n=>n.name===NS))return;
   session=app.sessionId;transport=app.transportId;state='open';clearTimeout(timer);
   send(CORE+'tp.connection',{type:'CONNECT'},transport);
   resolve({send:body=>send(NS,body,transport),close:()=>end('stop')})
  }
  // Permite cancelar mientras se abre.
  connect.cancel=()=>{if(state==='opening')end('cancel')}
 })
}
module.exports={find,connect,encode,decode,devices,question,NS,CORE,SERVICE};
