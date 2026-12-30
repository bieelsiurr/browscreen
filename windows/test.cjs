const assert=require('node:assert/strict');
const {launch,adapters}=require('./app/server');
(async()=>{
 {const os=require('node:os'),real=os.networkInterfaces,a=(address,mac)=>[{family:'IPv4',internal:false,address,mac}];
  os.networkInterfaces=()=>({'Ethernet 2':a('192.168.56.1','0a:00:27:00:00:05'),'vEthernet (Default Switch)':a('172.20.0.1','00:15:5d:01:02:03'),'Ethernet 3':a('192.168.80.1','00:50:56:c0:00:08'),'Wi-Fi':a('10.0.0.5','04:7c:16:00:00:01')});
  try{const list=adapters();assert.equal(list[0].name,'Wi-Fi');assert.equal(list.length,4);assert.deepEqual(Object.keys(list[0]),['name','ip'])}finally{os.networkInterfaces=real}}
 const realNow=Date.now;
 let offset=0,lost=0;
 Date.now=()=>realNow()+offset;
 const hub=await launch('127.0.0.1',{port:0,lost:()=>lost++});
 try{
 const post=(path,body,origin)=>fetch(hub.url+'/tv/'+path,{method:'POST',body:JSON.stringify(body),headers:origin?{origin}:{}});
 for(const at of ['','/tv'])assert((await (await fetch(hub.url+at)).text()).includes('Conectar'));
 assert.equal((await post('pair',{pin:hub.info().pin})).status,409);
 hub.start();
 const expired=hub.info().pin;offset+=301000;
 assert.equal((await post('pair',{pin:expired})).status,401);
 hub.renew();const pin=hub.info().pin;
 assert.equal((await post('pair',{pin:'000000'})).status,401);
 assert.equal((await post('pair',{pin},'https://example.com')).status,403);
 const sid=await (await post('pair',{pin})).text();assert.equal(sid.length,48);
 assert.equal((await post('pair',{pin})).status,409);
 assert.equal((await post('ready',{sid:'invalid'})).status,403);
 const request=hub.info().pending;
 assert.equal(await (await post('approval',{sid})).text(),'wait');
 assert.equal((await post('ready',{sid})).status,403);
 assert(!hub.decide('stale',true));assert(hub.decide(request,true));assert(!hub.decide(request,true));
 assert.equal(await (await post('approval',{sid})).text(),'ok');
 const id=await (await post('ready',{sid})).text();assert.equal(id,hub.get('ready'));
 assert.equal((await post('status',{sid,id,sound:true})).status,403);
 const nonce='test';hub.offer(JSON.stringify({id,nonce,desc:{type:'offer'}}));
 assert.equal((await (await post('offer',{sid})).json()).id,id);
 assert.equal((await post('answer',{sid,id,nonce:'stale',desc:{type:'answer'}})).status,400);
 assert.equal((await post('answer',{sid,id,nonce,desc:{type:'answer',sdp:'v=0'}})).status,200);
 assert.equal((await post('status',{sid,id,sound:'false'})).status,403);
 assert(!hub.get('answer').includes(sid));
 for(const decodedFps of [0,57,240,-1,241,0.5,'12',null,undefined]){
  assert.equal((await post('status',{sid,id,sound:true,decodedFps})).status,200);
  assert(hub.audible());assert.equal(hub.decodedFps(),[0,57,240].includes(decodedFps)?decodedFps:undefined)
 }
 await post('status',{sid,id,sound:false,decodedFps:30});assert.equal(hub.decodedFps(),30);assert(!hub.audible());
 offset+=4100;assert.equal(hub.decodedFps(),undefined);
 await post('status',{sid,id,sound:true,decodedFps:60});
 hub.renew();assert(!hub.audible());assert.equal(hub.decodedFps(),undefined);assert.equal((await post('offer',{sid})).status,403);
 const sid2=await (await post('pair',{pin:hub.info().pin})).text();
 assert.equal(sid2.length,48);assert.notEqual(sid,sid2);
 assert(hub.decide(hub.info().pending,true));
 offset+=19000;
 assert.equal((await post('ready',{sid:sid2})).status,403);
 assert.equal(lost,1);assert(!hub.info().owner);
 const leaving=await (await post('pair',{pin:hub.info().pin})).text();
 assert(hub.decide(hub.info().pending,true));
 assert.equal((await post('leave',{sid})).status,403);
 assert(hub.info().owner);
 assert.equal((await post('leave',{sid:leaving})).status,200);
 assert.equal(lost,2);assert(!hub.info().owner);
 assert.equal((await post('ready',{sid:leaving})).status,403);
 const abc=await (await post('pair',{pin:hub.info().pin})).text();
 assert(hub.decide(hub.info().pending,true));
 const sessionId=await (await post('ready',{sid:abc})).text();
 hub.offer(JSON.stringify({id:sessionId,nonce:'n',desc:{type:'offer'}}));
 assert.equal((await post('answer',{sid:abc,id:sessionId,nonce:'n',desc:{type:'answer',sdp:'v=0'}})).status,200);
 await post('status',{sid:abc,id:sessionId,sound:true});assert(hub.audible());
 offset+=7500;assert(!hub.audible());
 offset+=1800;assert.equal((await post('status',{sid:abc,id:sessionId,sound:true})).status,403);
 assert(!hub.info().owner);
 const denied=await (await post('pair',{pin:hub.info().pin})).text();
 assert(hub.decide(hub.info().pending,false));assert.equal((await post('approval',{sid:denied})).status,403);
 const stale=await (await post('pair',{pin:hub.info().pin})).text();
 const before=lost;
 offset+=31000;assert(!hub.decide(hub.info().pending,true));
 assert.equal((await post('approval',{sid:stale})).status,403);
 assert.equal(lost,before,'una solicitud caducada no es una desconexion');assert(!hub.info().owner);
 for(let i=0;i<5;i++)await post('pair',{pin:'000000'});
 assert.equal((await post('pair',{pin:hub.info().pin})).status,429);
 hub.stop();assert.equal(hub.info().enabled,false);
 console.log('OK: approval, rejection, expiry, reconnect, PIN, origin, single viewer, session key, answer, audio, revoke, throttling, stop.');
 }finally{Date.now=realNow;hub.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
