'use strict';
const http=require('node:http'),os=require('node:os'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const QR=require('./qrcode');
const token=()=>crypto.randomBytes(24).toString('hex');
function adapters(){
 return Object.entries(os.networkInterfaces()).flatMap(([name,list])=>list.filter(a=>a.family==='IPv4'&&!a.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)).map(a=>({name,ip:a.address,mac:a.mac}))).sort((a,b)=>rank(a)-rank(b)).map(({name,ip})=>({name,ip}));
}
// Las redes internas de VirtualBox, VMware y Hyper-V se llaman a veces «Ethernet 2». Las delata el prefijo de su MAC. Solo van al final de la lista.
function rank(a){return /warp|vpn|docker|virtual|hyper|vmware|vbox|tunnel|wsl/i.test(a.name)||/^(0a:00:27|00:50:56|00:15:5d)/i.test(a.mac||'')?9:/^192\.168/.test(a.ip)?0:1}
function launch(ip,opts={}){
 const html=fs.readFileSync(path.join(__dirname,'tv.html'),'utf8');
 const pictures=Object.fromEntries([['/icon.png','image/png'],['/touch.png','image/png'],['/favicon.ico','image/x-icon']].map(([p,type])=>[p,{type,body:fs.readFileSync(path.join(__dirname,p.slice(1)))}])),buttons=opts.deck?fs.readFileSync(path.join(__dirname,'deck.html'),'utf8'):'';
 let state={},owner='',sid='',expiry=0,last=0,playing=0,port=opts.port??6767,enabled=false;
 let denied='',deniedUntil=0;
 // Limite por equipo, para que uno no bloquee al resto, y otro global contra varios a la vez.
 const guesses=new Map(),total={n:0,until:0},sockets=new Map();
 function failed(from,now){
  if(guesses.size>512)guesses.clear();
  const g=guesses.get(from)||{n:0,until:0};guesses.set(from,g);
  if(++g.n>=5){g.n=0;g.until=now+30000}
  if(++total.n>=40){total.n=0;total.until=now+30000}
 }
 let code,pending='',deadline=0;
 function expired(now){return pending?now>=deadline:now-last>(state.answer?9000:18000)}
 function reset(){pending='';deadline=0;code=String(crypto.randomInt(100000,1000000));sid='';owner='';state={};last=playing=0;expiry=Date.now()+300000}
 reset();
 // Una solicitud sin contestar no era una pantalla conectada: solo cambia el PIN.
 function lapse(){const connected=!!owner&&!pending;reset();if(connected)opts.lost?.()}
 // Los mismos controles para el navegador y para Chromecast, que llega por otro canal.
 function answered(data){
  if(state.answer||!state.offer||data.id!==state.ready||data.nonce!==JSON.parse(state.offer).nonce||data.desc?.type!=='answer'||typeof data.desc.sdp!=='string'||!data.desc.sdp.startsWith('v=0'))return false;
  last=Date.now();state.answer=JSON.stringify({id:data.id,nonce:data.nonce,desc:{type:'answer',sdp:data.desc.sdp}});return true
 }
 function status(data){
  if(!state.answer||!state.ready||data.id!==state.ready||typeof data.sound!=='boolean')return false;
  last=Date.now();playing=data.sound?last:0;
  const fps=data.decodedFps;
  state.decodedFps=Number.isInteger(fps)&&fps>=0&&fps<=240?fps:undefined;
  return true
 }
 const server=http.createServer({maxHeaderSize:8192,requestTimeout:8000,headersTimeout:5000},async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','same-origin');
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src 'self'; media-src blob:; connect-src 'self'; frame-ancestors 'none'");
  function send(status,data='',type='text/plain'){res.writeHead(status,{'Content-Type':type+'; charset=utf-8'});res.end(data)}
  try{
   const from=req.socket.remoteAddress,host=ip+':'+port;
   if(req.headers.host!==host||req.headers.origin&&req.headers.origin!=='http://'+host)return send(403);
   const p=req.url;
   if(req.method==='GET'&&(p==='/tv'||p==='/tv/'||p==='/'))return send(200,html.replace('__LANG__',opts.lang?.()||'es').replace('__PACK__',()=>opts.pack?.()||'null'),'text/html');
   if(req.method==='GET'&&Object.hasOwn(pictures,p)){res.writeHead(200,{'Content-Type':pictures[p].type});return res.end(pictures[p].body)}
   if(buttons&&req.method==='GET'&&p==='/botones')return send(200,buttons.replace(/__LANG__/g,opts.lang?.()||'es').replace('__PACK__',()=>opts.pack?.()||'null'),'text/html');
   const press=!!buttons&&p==='/botones';
   if(req.method!=='POST'||!press&&!p.startsWith('/tv/'))return send(404);
   const len=Number(req.headers['content-length']);
   if(!Number.isInteger(len)||len>64000)return send(413);
   let body='';req.setEncoding('utf8');for await(const s of req){body+=s;if(body.length>64000)return send(413)}
   let data;try{data=JSON.parse(body)}catch{return send(400)}
   if(!data||typeof data!=='object')return send(400);
   // Los botones del móvil van aparte: no ocupan el sitio de la pantalla ni necesitan que se comparta.
   if(press)return send(...await opts.deck(data));
   const now=Date.now();
   if(p==='/tv/pair'){
    if(!enabled)return send(409,'Pulsa Compartir en el emisor y vuelve a intentarlo.');
    if(now<total.until||now<(guesses.get(from)?.until||0))return send(429,'Espera 30 segundos y vuelve a intentarlo.');
    if(owner)return send(409,'Ya hay una pantalla conectada.');
    if(now>expiry||data.pin!==code){
     failed(from,now);
     return send(401,'PIN incorrecto o caducado. Mira el que muestra ahora el emisor.');
    }
    reset();owner=from;sid=token();last=now;guesses.delete(from);pending=token();deadline=now+30000;opts.asked?.();
    return send(200,sid);
   }
   if(p==='/tv/approval'&&denied&&data.sid===denied&&now<deniedUntil)return send(403,'REJECTED');
   if(!enabled||!sid||data.sid!==sid||owner!==from)return send(403);
   if(expired(now)){lapse();return send(403)}
   if(p==='/tv/leave'){lapse();return send(200,'ok')}
   if(p==='/tv/approval')return send(200,pending?'wait':'ok');
   if(pending)return send(403);
   if(p==='/tv/ready'){if(state.ready)return send(409);last=now;state={ready:token()};playing=0;return send(200,state.ready)}
   if(p==='/tv/offer')return send(200,state.offer||'');
   if(p==='/tv/answer')return answered(data)?send(200,'ok'):send(400);
   if(p==='/tv/status')return status(data)?send(200,'ok'):send(403);
   return send(404);
  }catch{if(!res.headersSent)send(400)}
 });
 server.maxConnections=96;
 server.on('connection',s=>{
  const from=s.remoteAddress,n=(sockets.get(from)||0)+1;
  sockets.set(from,n);s.on('close',()=>{const left=sockets.get(from)-1;left?sockets.set(from,left):sockets.delete(from)});
  if(n>12)s.destroy()
 });server.setTimeout(8000);
 const timer=setInterval(()=>{if((owner&&expired(Date.now()))||(!owner&&Date.now()>expiry))lapse()},1000);
 return new Promise((resolve,reject)=>{
  function listen(){server.listen(port,ip)}
  server.on('error',e=>{if(e.code==='EADDRINUSE'&&opts.port===undefined&&port<6777){port++;listen()}else{clearInterval(timer);reject(e)}});
  server.on('listening',()=>{
   port=server.address().port;
   const url='http://'+ip+':'+port;
   const qr=QR(0,'M');qr.addData(url);qr.make();
   const svg=qr.createSvgTag(3,10);
   resolve({url,port,svg,info:()=>({url,pin:owner?'':code,owner,pending,enabled,expires:Math.max(0,Math.ceil((expiry-Date.now())/1000))}),
    start(){if(!enabled){reset();enabled=true}},stop(){enabled=false;reset()},
    decide(request,allow){
     if(!enabled||!pending||pending!==request||expired(Date.now()))return false;
     if(!allow){denied=sid;deniedUntil=Date.now()+32000;reset();return true}
     pending='';last=Date.now();return true
    },
    // Chromecast: el usuario ya lo ha elegido en el emisor, así que no hay PIN ni solicitud. Nadie puede usar esta sesión por HTTP.
    adopt(name){if(!enabled||owner)return false;reset();owner=name;sid=token();last=Date.now();state={ready:token()};return true},
    answered,status,leave:lapse,
    renew:reset,audible:()=>enabled&&Date.now()-playing<7000,
    decodedFps:()=>enabled&&Date.now()-last<4000?state.decodedFps:undefined,
    get:k=>state[k]||'',offer(body){if(enabled&&!pending&&state.ready&&JSON.parse(body).id===state.ready)state.offer=body},
    close(){enabled=false;clearInterval(timer);server.close();server.closeAllConnections()}
   })
  });listen();
 })
}
module.exports={launch,adapters};
