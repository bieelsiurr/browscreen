'use strict';
// Transporte ficticio: no abre puertos, no ejecuta OBS ni toca dispositivos.
const assert=require('node:assert/strict'),{create}=require('./app/obs'),deck=require('./app/deck');
let last,allowed=true,answer=false,started=false,live=false,mute=false,scene='A',requests=[];
const settle=()=>new Promise(r=>setImmediate(r));
class Socket{
 constructor(url,protocol){
  assert.equal(url,'ws://127.0.0.1:4455');assert.equal(protocol,'obswebsocket.json');
  last=this;queueMicrotask(()=>this.emit(0,{authentication:{salt:'salt',challenge:'challenge'}}))
 }
 close(){this.closed=true}
 emit(op,d){this.onmessage({data:JSON.stringify({op,d})})}
 send(text){
  const {op,d}=JSON.parse(text);
  if(op===1){
   const h=x=>require('crypto').createHash('sha256').update(x).digest('base64');
   if(d.authentication!==h(h('sample'+'salt')+'challenge'))return queueMicrotask(()=>this.onclose());
   return queueMicrotask(()=>this.emit(2,{}))
  }
  assert.equal(op,6);requests.push(d.requestType);
  let responseData={};
  switch(d.requestType){
   case 'GetSceneList':responseData={scenes:[{sceneName:'A'},{sceneName:'B'}],currentProgramSceneName:scene};break;
   case 'GetInputList':responseData={inputs:[{inputName:'Mic'}]};break;
   case 'GetInputMute':responseData={inputMuted:mute};break;
   case 'GetRecordStatus':responseData={outputActive:started};break;
   case 'GetStreamStatus':responseData={outputActive:live};break;
   case 'SetCurrentProgramScene':scene=d.requestData.sceneName;break;
   case 'ToggleInputMute':assert.equal(d.requestData.inputName,'Mic');mute=!mute;break;
   case 'StartRecord':started=true;break;
   case 'StopRecord':started=false;break;
   case 'StartStream':live=true;break;
   case 'StopStream':live=false;break;
   default:throw Error('unexpected')
  }
  queueMicrotask(()=>this.emit(7,{requestId:d.requestId,requestStatus:{result:true},responseData}))
 }
}
const obs=create({Socket,allowed:()=>allowed,confirm:async()=>answer});
(async()=>{
 const b={id:'123456789abc',name:'OBS',icon:'mic',color:'blue',kind:'obs',action:'scene',target:'B'};
 const page=x=>[{cols:1,rows:1,list:[x]}],yes=()=>true;
 assert.throws(()=>deck.clean(page({...b,action:'other'})));
 assert.throws(()=>deck.clean(page({...b,target:'x'.repeat(257)})));
 assert.deepEqual(deck.clean(page(b)),page(b));
 assert.throws(()=>obs.connect('sample',-1));
 await assert.rejects(obs.connect('wrong'));assert.equal(obs.info(),null);
 await obs.connect('sample');assert.deepEqual(obs.info(),{scenes:['A','B'],sources:['Mic']});
 assert.equal(obs.status(b),false);await obs.run(b,yes);assert.equal(obs.status(b),true);
 await assert.rejects(obs.run({...b,target:'C'},yes));
 const mic={action:'mute',target:'Mic'};obs.status(mic);await obs.run(mic,yes);assert.equal(obs.status(mic),true);
 for(const action of ['record','stream']){
  const btn={action};
  answer=false;await obs.run(btn,yes);await settle();assert.equal(obs.status(btn),false);
  answer=true;let valid=true;await obs.run(btn,()=>valid);valid=false;await settle();assert.equal(obs.status(btn),false);
  assert.equal(await obs.run(btn,yes),'pending');await settle();assert.equal(obs.status(btn),true);
  await obs.run(btn,yes);await settle();assert.equal(obs.status(btn),false);
 }
 assert.equal(requests.filter(x=>x==='StartStream').length,1);
 allowed=false;await assert.rejects(obs.run(b,yes));assert.equal(obs.status(b),null);
 obs.close();assert(last.closed);assert.throws(()=>obs.connect('sample'));
 console.log('PASS OBS simulado: conexión, escenas, audio, confirmación, grabación, directo y revocación')
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>obs.close());
