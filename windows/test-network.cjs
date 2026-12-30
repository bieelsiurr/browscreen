'use strict';
// P0-03: otro equipo de la red, sesiones robadas, saturacion y cambios de red. Solo loopback (127.0.0.1 a 127.0.0.3).
const assert=require('node:assert/strict'),http=require('node:http'),net=require('node:net'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),os=require('node:os');
const server=require('./app/server');
const fails=[],test=async(name,fn)=>{try{await fn();console.log('PASS',name)}catch(e){fails.push(name);console.log('FAIL',name,'·',e.message.split('\n')[0])}};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function request(port,{from='127.0.0.1',to='127.0.0.1',method='POST',url='/tv/pair',body={},headers={},raw}={}){
 return new Promise((res,rej)=>{const data=raw??JSON.stringify(body);
  const r=http.request({host:to,port,localAddress:from,method,path:url,agent:false,headers:{...(method==='POST'&&{'Content-Length':Buffer.byteLength(data)}),...headers}},m=>{let s='';m.on('data',d=>s+=d).on('end',()=>res({status:m.statusCode,text:s}))});
  r.setTimeout(3000,()=>r.destroy(Error('sin respuesta')));r.on('error',rej);r.end(method==='POST'?data:undefined)})
}
const TV='127.0.0.2',EVE='127.0.0.3';
(async()=>{
 const make=async()=>{const h=await server.launch('127.0.0.1',{port:0});h.start();return h};
 const post=(h,url,body,from=TV,headers)=>request(h.port,{from,url:'/tv/'+url,body,headers});
 const pair=async h=>{const r=await post(h,'pair',{pin:h.info().pin});assert.equal(r.status,200);return r.text};
 async function connected(h){const sid=await pair(h);h.decide(h.info().pending,true);const id=(await post(h,'ready',{sid})).text;h.offer(JSON.stringify({id,nonce:'n',desc:{type:'offer'}}));return {sid,id}}
 await test('sesion robada desde otra IP: rechazada en todas las rutas y sin afectar a la TV',async()=>{
  const h=await make();try{const s=await connected(h);
   for(const url of ['approval','ready','offer','answer','status','leave'])assert.equal((await post(h,url,{...s,nonce:'n',sound:true,desc:{type:'answer',sdp:'v=0'}},EVE)).status,403,url);
   assert.equal(h.info().owner,TV);assert.equal((await post(h,'offer',s)).status,200)}finally{h.close()}});
 await test('segundo receptor rechazado durante solicitud y sesion',async()=>{
  const h=await make();try{const pin=h.info().pin;await pair(h);assert.equal((await post(h,'pair',{pin},EVE)).status,409);h.decide(h.info().pending,true);assert.equal((await post(h,'pair',{pin},EVE)).status,409)}finally{h.close()}});
 await test('iconos de la página y nada más',async()=>{
  const h=await make();try{for(const [p,type,head] of [['icon.png','image/png','89504e47'],['touch.png','image/png','89504e47'],['favicon.ico','image/x-icon','00000100']]){const r=await fetch(h.url+'/'+p);assert.equal(r.headers.get('content-type'),type);assert.equal(Buffer.from(await r.arrayBuffer()).subarray(0,4).toString('hex'),head)}
  assert.equal((await fetch(h.url+'/constructor')).status,404);assert.equal((await fetch(h.url+'/icon.ico')).status,404)}finally{h.close()}});
 await test('PIN de un solo uso y nuevo tras rechazar o desvincular',async()=>{
  let asked=0;const h=await server.launch('127.0.0.1',{port:0,asked:()=>asked++});h.start();try{const pin=h.info().pin;assert.equal((await post(h,'pair',{pin:'0'})).status,401);assert.equal(asked,0);await pair(h);assert.equal(asked,1);h.decide(h.info().pending,false);assert.notEqual(h.info().pin,pin);assert.equal((await post(h,'pair',{pin})).status,401)}finally{h.close()}});
 await test('respuesta repetida no sustituye a la primera',async()=>{
  const h=await make();try{const s=await connected(h),a=sdp=>post(h,'answer',{...s,nonce:'n',desc:{type:'answer',sdp}});assert.equal((await a('v=0 a')).status,200);assert.equal((await a('v=0 b')).status,400);assert(h.get('answer').includes('v=0 a'))}finally{h.close()}});
 await test('origen nulo, ajeno, host falso y metodos no previstos rechazados',async()=>{
  const h=await make();try{const pin=h.info().pin;
   for(const headers of [{Origin:'null'},{Origin:'http://malo.test'},{Host:'malo.test:'+h.port},{Origin:'http://127.0.0.1:1'}])assert.equal((await post(h,'pair',{pin},TV,headers)).status,403,JSON.stringify(headers));
   assert.equal((await request(h.port,{method:'GET',url:'/tv',headers:{Host:'malo.test'}})).status,403);
   assert.equal((await request(h.port,{method:'GET',url:'/api/info'})).status,404);assert(h.info().pin===pin)}finally{h.close()}});
 await test('cuerpos invalidos no tumban el servidor',async()=>{
  const h=await make();try{for(const raw of ['','null','[]','{"pin":{}}','{','"x"','{"__proto__":{"a":1}}'])assert((await request(h.port,{from:TV,raw})).status>=400);
   assert.equal((await request(h.port,{from:TV,raw:'x'.repeat(64001)})).status,413);assert.equal((await request(h.port,{method:'GET',url:'/tv'})).status,200)}finally{h.close()}});
 await test('un equipo que adivina el PIN no bloquea la vinculacion de otro',async()=>{
  const h=await make();try{for(let i=0;i<7;i++)await post(h,'pair',{pin:'000000'},EVE);assert.equal((await post(h,'pair',{pin:h.info().pin},EVE)).status,429);assert.equal((await post(h,'pair',{pin:h.info().pin},TV)).status,200)}finally{h.close()}});
 await test('muchos equipos adivinando: limite global',async()=>{
  const h=await make();try{for(let n=10;n<30;n++)for(let i=0;i<4;i++)await post(h,'pair',{pin:'000000'},'127.0.1.'+n);assert.equal((await post(h,'pair',{pin:'000000'},'127.0.1.99')).status,429)}finally{h.close()}});
 await test('un equipo que acapara conexiones no deja fuera a la TV',async()=>{
  const h=await make(),socks=[];try{for(let i=0;i<30;i++){const s=net.connect({port:h.port,host:'127.0.0.1',localAddress:EVE});s.on('error',()=>{});socks.push(s)}await wait(200);assert.equal((await request(h.port,{from:TV,method:'GET',url:'/tv'})).status,200)}finally{socks.forEach(s=>s.destroy());h.close()}});
 await test('cerrar la aplicacion a media vinculacion libera el puerto',async()=>{
  const h=await make();await pair(h);const port=h.port;h.close();await wait(100);const again=await server.launch('127.0.0.1',{port});again.close()});
 // Cambios de red con la logica real de main.js.
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'ts-net-'));let nets=[{name:'Ethernet',ip:'127.0.0.1'}],hubs=[];
 const noop=()=>{},modules={electron:{app:{setName:noop,getPath:()=>root,setPath:noop,setAppUserModelId:noop,on:noop,getVersion:()=>'prueba'},crashReporter:{start:noop},protocol:{registerSchemesAsPrivileged:noop},screen:{getAllDisplays:()=>[],getPrimaryDisplay:()=>({})}},'node:path':path,'node:fs':fs,'node:child_process':{execFile:(file,args,options,done)=>done(Error('sin herramienta'))},'node:crypto':require('node:crypto'),'./channel.json':{},'./license.json':{url:'https://browscreen.test'},'./updates':{notices:()=>({refresh:async()=>null,version:()=>''})},'./cast':{connect:{}},'./cast.json':{appId:''},'./server':{adapters:()=>nets,launch:async(...a)=>{const h=await server.launch(...a);hubs.push(h);return h}}};
 const source=fs.readFileSync(path.join(__dirname,'app/main.js'),'utf8');
 const ctx=vm.createContext({URL,process:{argv:[],on:noop,resourcesPath:'.'},__dirname:'.',require:n=>modules[n]});
 vm.runInContext(source.slice(0,source.indexOf('if(!smoke&&!app.requestSingleInstanceLock()'))+'loadSettings();globalThis.api={command,share(){active="1";hub.start()},pin:()=>hub.info().pin};',ctx);
 const api=ctx.api,info=async()=>JSON.parse(await api.command('info',''));
 try{
 await api.command('network','127.0.0.1');const port=(await info()).port;
 await test('una VPN que aparece no cambia la red en uso ni corta',async()=>{api.share();nets=[{name:'VPN',ip:'127.0.0.9'},...nets];const x=await info();assert.equal(x.ip,'127.0.0.1');assert.equal(x.active,'1');assert.equal(x.enabled,true)});
 await test('perder la red en uso detiene la transmision y cierra el servidor viejo',async()=>{nets=[{name:'Wi-Fi',ip:'127.0.0.2'}];const x=await info();assert(!x.url&&!x.active&&!x.ip);await wait(50);await assert.rejects(request(port,{method:'GET',url:'/tv'}))});
 await test('la nueva red conserva el puerto y exige volver a compartir',async()=>{await api.command('network','127.0.0.2');const x=await info();assert.equal(x.url,'http://127.0.0.2:'+port);assert.equal(x.enabled,false)});
 await test('no acepta escuchar en una direccion que no es de un adaptador',()=>assert.rejects(api.command('network','0.0.0.0'),/no disponible/));
 }finally{hubs.forEach(h=>h.close());fs.rmSync(root,{recursive:true,force:true})}
 console.log(fails.length?'FALLOS '+fails.length:'TODO PASS');process.exitCode=fails.length?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
