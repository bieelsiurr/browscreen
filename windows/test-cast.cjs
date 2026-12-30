'use strict';
// Chromecast inventado en este equipo: búsqueda, apertura, mensajes, cierres y datos corruptos. No sale nada a la red.
const assert=require('node:assert/strict'),dgram=require('node:dgram'),tls=require('node:tls'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const {find,connect,encode,decode,devices,question,NS,CORE,SERVICE}=require('./app/cast');
const label=n=>Buffer.concat([...n.split('.').map(l=>Buffer.concat([Buffer.from([l.length]),Buffer.from(l)])),Buffer.from([0])]);
function answer({fn='Salón',ca='4101',ip='192.168.1.50',port=8009,id='abc'}={}){
 const own=label('tele-'+id+'.'+SERVICE),host=label(id+'.local'),u16=(...n)=>{const b=Buffer.alloc(n.length*2);n.forEach((x,i)=>b.writeUInt16BE(x,i*2));return b};
 const rec=(name,type,data)=>Buffer.concat([name,u16(type,1,0,120,data.length),data]);
 const txt=Buffer.concat(['id='+id,'fn='+fn,'md=Chromecast','ca='+ca].map(s=>Buffer.concat([Buffer.from([Buffer.byteLength(s)]),Buffer.from(s)])));
 return Buffer.concat([u16(0,0x8400,0,1,0,3),rec(label(SERVICE),12,own),rec(own,16,txt),rec(own,33,Buffer.concat([u16(0,0,port),host])),rec(host,1,Buffer.from(ip.split('.').map(Number)))])
}
const openssl=path.join(process.env.ProgramFiles,'Git/usr/bin/openssl.exe'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'browscreen-cast-'));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 let server;const udp=dgram.createSocket('udp4');
 try{
  // Búsqueda
  assert.deepEqual(devices(answer(),'192.168.1.50'),[{id:'abc',name:'Salón',model:'Chromecast',ip:'192.168.1.50',port:8009}]);
  assert.deepEqual(devices(answer({ca:'2052'}),''),[],'un altavoz no tiene imagen');
  assert.deepEqual(devices(answer({ip:'8.8.8.8'}),''),[],'solo la red local');
  assert.equal(devices(answer({fn:'Sa\u202elón\n'}),'')[0].name,'Salón');
  for(let n=0;n<answer().length;n++)assert(Array.isArray(devices(answer().subarray(0,n),'')));
  for(let n=0;n<3000;n++){const b=answer();b[Math.floor(Math.random()*b.length)]=Math.floor(Math.random()*256);assert(Array.isArray(devices(b,'192.168.1.9')))}
  udp.on('message',(m,from)=>{assert(m.equals(question(SERVICE)));for(const o of [{},{id:'def',fn:'Cocina'}])udp.send(answer(o),from.port,from.address)});
  await new Promise(r=>udp.bind(0,'127.0.0.1',r));
  assert.deepEqual((await find('127.0.0.1',500,{address:'127.0.0.1',port:udp.address().port})).map(d=>d.name),['Cocina','Salón']);
  console.log('PASS búsqueda, altavoces fuera y respuestas corruptas');
  // Mensajes
  const m={from:'a',to:'b',ns:NS,data:{type:'offer',sdp:'ñ'.repeat(9000)}};assert.deepEqual(decode(encode(m).subarray(4)),m);
  for(let n=1;n<200;n++){let x;try{x=decode(encode(m).subarray(4,4+n))}catch{continue}assert.equal(x.data,null,'un mensaje cortado no lleva datos')}
  // Sesión
  execFileSync(openssl,['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=cast','-keyout','k','-out','c'],{cwd:dir,windowsHide:true,stdio:'pipe'});
  let mode='ok',seen=[],peer;
  const app={appId:'TEST',sessionId:'s1',transportId:'t1',namespaces:[{name:NS}]};
  const say=(ns,data,from='receiver-0')=>peer.write(encode({from,to:'*',ns,data}));
  server=tls.createServer({key:fs.readFileSync(path.join(dir,'k')),cert:fs.readFileSync(path.join(dir,'c'))},s=>{
   peer=s;let data=Buffer.alloc(0);s.on('error',()=>{});
   s.on('data',c=>{data=Buffer.concat([data,c]);while(data.length>=4&&data.length>=4+data.readUInt32BE(0)){const m=decode(data.subarray(4,4+data.readUInt32BE(0)));data=data.subarray(4+data.readUInt32BE(0));seen.push(m);
    if(m.data.type==='LAUNCH'){
     if(mode==='missing')say(CORE+'receiver',{type:'LAUNCH_ERROR',reason:'NOT_FOUND'});
     else if(mode==='basura')s.write(Buffer.from([0,0,0,3,255,255,255]));
     else if(mode==='enorme')s.write(Buffer.from([255,255,255,255]));
     else if(mode!=='mudo'){say(CORE+'receiver',{type:'RECEIVER_STATUS',status:{applications:[{...app,namespaces:[]}]}});
      // Partido en dos trozos, como puede llegar por la red.
      const b=encode({from:'receiver-0',to:'*',ns:CORE+'receiver',data:{type:'RECEIVER_STATUS',status:{applications:[app]}}});s.write(b.subarray(0,7));setTimeout(()=>s.write(b.subarray(7)),30)}
    }}})
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const got=[],ends=[],open=(timeout=1500)=>connect({ip:'127.0.0.1',port:server.address().port},'TEST',{message:x=>got.push(x),closed:w=>ends.push(w),timeout});
  let c=await open();
  c.send({type:'offer',id:'1'});await wait(80);
  assert(seen.some(x=>x.ns===NS&&x.to==='t1'&&x.data.type==='offer'));assert(seen.some(x=>x.to==='t1'&&x.data.type==='CONNECT'));
  say(NS,{type:'answer'},'t1');say(NS,{type:'falso'},'otro');say(CORE+'tp.heartbeat',{type:'PING'});await wait(80);
  assert.deepEqual(got,[{type:'answer'}]);assert(seen.some(x=>x.data.type==='PONG'));
  c.close();await wait(80);assert(seen.some(x=>x.data.type==='STOP'&&x.data.sessionId==='s1'));assert.deepEqual(ends,['stop']);
  await open();say(CORE+'receiver',{type:'RECEIVER_STATUS',status:{applications:[]}});await wait(80);assert.equal(ends.pop(),'ended');
  await open();peer.destroy();await wait(80);assert.equal(ends.pop(),'lost');
  for(const [k,why] of [['missing','missing'],['basura','lost'],['enorme','lost'],['mudo','timeout']]){mode=k;await assert.rejects(open(400),{message:why},k)}
  const pending=open(5000);connect.cancel();await assert.rejects(pending,{message:'cancel'});
  await assert.rejects(connect({ip:'127.0.0.1',port:1},'TEST',{message(){},closed(){}}),{message:'lost'});
  console.log('PASS apertura, mensajes, cierre desde la tele y desde el PC, cortes, rechazo, espera y cancelación');
 }finally{udp.close();server?.close();fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:200})}
 process.exit(0)
})().catch(e=>{console.error(e);process.exit(1)});
