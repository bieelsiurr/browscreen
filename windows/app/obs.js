'use strict';
// Cliente obs-websocket 5. Solo se conecta por petición del panel a la máquina local.
// No se guarda la contraseña ni se reenvían órdenes arbitrarias del teléfono.
const crypto=require('node:crypto');
const digest=text=>crypto.createHash('sha256').update(text).digest('base64');
const names=(rows,key)=>Array.isArray(rows)?rows.map(r=>r[key]).filter(n=>typeof n==='string'&&n.length&&n.length<=256).slice(0,500):[];
function create({Socket=WebSocket,allowed,confirm}){
 let connection=null,seq=0,prompt=false;
 const valid=c=>c&&connection===c&&allowed();
 function close(){
  const c=connection;if(!c)return;
  connection=null;clearInterval(c.timer);clearTimeout(c.deadline);
  c.fail(Error('OBS'));
  for(const p of c.pending.values()){clearTimeout(p.timer);p.reject(Error('OBS'))}
  c.pending.clear();c.socket.close()
 }
 function request(c,requestType,requestData={}){
  return new Promise((resolve,reject)=>{
   if(!valid(c)||!c.ready)return reject(Error('OBS'));
   const requestId=String(++seq);
   const timer=setTimeout(()=>{if(connection===c)close()},3500);
   c.pending.set(requestId,{resolve,reject,timer});
   c.socket.send(JSON.stringify({op:6,d:{requestType,requestId,requestData}}))
  })
 }
 async function refresh(c){
  if(!valid(c)){if(connection===c)close();return}
  if(c.refreshing){c.again=true;return}
  c.refreshing=true;
  try{
   const [scene,inputs,record,stream]=await Promise.all(['GetSceneList','GetInputList','GetRecordStatus','GetStreamStatus'].map(k=>request(c,k)));
   const sources=names(inputs.inputs,'inputName'),muted=new Map();
   for(const inputName of c.watch){
    if(!sources.includes(inputName))continue;
    try{const x=await request(c,'GetInputMute',{inputName});muted.set(inputName,x.inputMuted)}catch{if(!valid(c))return}
   }
   c.state={scenes:names(scene.scenes,'sceneName'),current:scene.currentProgramSceneName,sources,muted,record:record.outputActive,stream:stream.outputActive}
  }finally{c.refreshing=false;if(c.again&&valid(c)){c.again=false;refresh(c).catch(()=>{if(connection===c)close()})}}
 }
 function connect(password,port=4455){
  if(!allowed()||typeof password!=='string'||password.length>512||!Number.isInteger(port)||port<1024||port>65535||port===6767)throw Error('OBS');
  close();
  return new Promise((resolve,reject)=>{
   const socket=new Socket('ws://127.0.0.1:'+port,'obswebsocket.json');
   const c=connection={socket,fail:reject,pending:new Map(),watch:new Set(),ready:false};
   const stop=()=>{if(connection===c)close()};
   c.deadline=setTimeout(stop,6500);
   socket.onerror=socket.onclose=stop;
   socket.onmessage=({data})=>{
    if(!valid(c))return stop();
    try{
     if(typeof data!=='string'||data.length>2000000)return stop();
     const {op,d}=JSON.parse(data);
     if(op===0&&!c.hello){
      c.hello=true;
      const a=d.authentication,hello={rpcVersion:1,eventSubscriptions:0};
      if(a)hello.authentication=digest(digest(password+a.salt)+a.challenge);
      password='';
      socket.send(JSON.stringify({op:1,d:hello}))
     }else if(op===2&&c.hello&&!c.ready){
      c.ready=true;
      refresh(c).then(()=>{
       if(!valid(c))return stop();
       clearTimeout(c.deadline);resolve();
       c.timer=setInterval(()=>refresh(c).catch(stop),2000)
      },stop)
     }else if(op===7){
      const p=c.pending.get(d.requestId);if(!p)return;
      clearTimeout(p.timer);c.pending.delete(d.requestId);
      if(d.requestStatus.result)p.resolve(d.responseData||{});else p.reject(Error('OBS'))
     }
    }catch{stop()}
   }
  })
 }
 function info(){
  const c=connection;if(!valid(c)||!c.state)return null;
  return {scenes:c.state.scenes,sources:c.state.sources}
 }
 function status(b){
  const c=connection;if(!valid(c)||!c.state)return null;
  const s=c.state;
  if(b.action==='scene')return s.scenes.includes(b.target)?s.current===b.target:null;
  if(b.action==='mute'){
   if(!s.sources.includes(b.target))return null;
   c.watch.add(b.target);return s.muted.get(b.target)??null
  }
  return s[b.action]??null
 }
 async function run(b,stillAllowed){
  const c=connection;
  if(!valid(c)||!c.state||!stillAllowed())throw Error('OBS');
  if(b.action==='scene'&&c.state.scenes.includes(b.target))await request(c,'SetCurrentProgramScene',{sceneName:b.target});
  else if(b.action==='mute'&&c.state.sources.includes(b.target))await request(c,'ToggleInputMute',{inputName:b.target});
  else if(['record','stream'].includes(b.action)){
   if(prompt)throw Error('OBS');
   const type=b.action==='record'?'Record':'Stream',on=c.state[b.action];
   if(typeof on!=='boolean')throw Error('OBS');
   prompt=true;
   // El móvil debe poder soltar otras teclas mientras se responde en el PC.
   const until=Date.now()+30000;
   Promise.resolve().then(()=>confirm(b.action,on)).then(async ok=>{
    if(!ok||!valid(c)||!stillAllowed()||Date.now()>until)return;
    const fresh=await request(c,'Get'+type+'Status');
    if(fresh.outputActive===on&&stillAllowed()&&Date.now()<=until)await request(c,(on?'Stop':'Start')+type);
    await refresh(c)
   }).catch(()=>{}).finally(()=>{prompt=false});
   return 'pending'
  }else throw Error('OBS');
  await refresh(c)
 }
 return {connect,close,run,info,status}
}
module.exports={create};
