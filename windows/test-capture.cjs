'use strict';
{
 const {sessions,describe}=require('../tests/turbo.cjs');
 const row=n=>new Date(n*60000).toISOString()+' 0.4.16 medida 60 s · Rust · 1080p · fps 58 (min 44) · fps decodificados - · codificador privado · memoria 512 MB';
 const rows=Array.from({length:31},(_,i)=>row(i+1));
 const all=sessions([...rows,row(36),row(37).replace('Rust','estandar'),row(38)].join('\n'));
 require('node:assert/strict').deepEqual(all.map(s=>s.seconds),[1860,60,60]);
 require('node:assert/strict').doesNotMatch(describe(all[0]),/privado/);
}
// Run the production capture and selection logic with no access to Electron or Windows.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'app/main.js'),'utf8');
const noop=()=>{};
const monitor=(id,label,x)=>({id,label,bounds:{x,y:0,width:1920,height:1080}});
const physical=monitor(21,'Panel',0),virtual=monitor(825,'VDD by MTT',1920);
let monitors=[physical,virtual],approval=0,questions=0,scans=0,interrupt=noop;
const screen={getAllDisplays:()=>monitors,getPrimaryDisplay:()=>monitors[0]};
const dialog={showMessageBox:async()=>{questions++;return {response:approval}}};
const desktopCapturer={getSources:async()=>{
 scans++;interrupt();return monitors.slice().reverse().map(d=>({display_id:String(d.id)}));
}};
const electron={app:{setName:noop,getPath:()=>'.',setPath:noop,setAppUserModelId:noop,on:noop,getVersion:()=>'prueba'},crashReporter:{start:noop},screen,dialog,desktopCapturer,protocol:{registerSchemesAsPrivileged:noop}};
const modules={electron,'node:path':path,'node:fs':{existsSync:()=>false},'node:child_process':{},'./server':{adapters:()=>[]},'./channel.json':{},'./license.json':{url:'https://browscreen.test'},'./updates':{notices:()=>({refresh:async()=>null,version:()=>''})},'./pixels':require('./app/pixels.js'),'./idle':require('./app/idle.js'),'./cast':{connect:{}},'./cast.json':{appId:''}};
const context=vm.createContext({URL,AbortSignal,ReadableStream,process:{argv:[],on:noop},__dirname:'.',require(name){assert(Object.hasOwn(modules,name));return modules[name]}});
const cut=source.indexOf('if(!smoke&&!app.requestSingleInstanceLock()');assert(cut>0);
const audioCommands=[];let helpers=0,playing=false;
context.process.resourcesPath='mock';
context.audible=()=>playing;
modules['node:child_process'].spawn=file=>{
 assert.equal(path.basename(file),'Audio.exe');helpers++;
 return {on:noop,stdout:{on:noop},stdin:{writable:true,on:noop,write:m=>audioCommands.push(m)}}
};
vm.runInContext(source.slice(0,cut)+
 'win={isDestroyed:()=>false,webContents:{mainFrame:{url:home},executeJavaScript:async()=>{}}};'+
 'hub={audible,stop(){},close(){},info(){return {enabled:true}},decodedFps(){return 0}};'+
 'globalThis.api={raise,setWin:w=>win=w,frameStream,framePart,pickVirtual,command,capture,stop,clearDisplay,frame:win.webContents.mainFrame,auto(){chosen=pickVirtual();manual=false},active:()=>active};',context);
const api=context.api;
async function request(extra={}){
 let response;
 await api.capture({frame:api.frame,videoRequested:true,audioRequested:true,...extra},x=>response=x);
 return response;
}
(async()=>{
 {
  // Una solicitud sube la ventana sin robar el foco. Si ya se está usando, no hace nada.
  const did=[],before=vm.runInContext('win',context);let focused=true;
  api.setWin({isDestroyed:()=>false,isFocused:()=>focused,showInactive:()=>did.push('ver'),setAlwaysOnTop:x=>did.push(x),flashFrame:x=>did.push('parpadeo '+x)});
  api.raise();assert.deepEqual(did,[]);focused=false;api.raise();assert.deepEqual(did,['ver',true,false,'parpadeo true']);
  api.setWin(before);api.setWin(null);api.raise();api.setWin(before)
 }
 await api.command('mode','pc');await api.command('mode','tv');assert.equal(helpers,0);
 playing=true;await api.command('mode','both');assert.equal(helpers,0);
 await api.command('mode','tv');await api.command('mode','pc');await api.command('mode','tv');
 playing=false;await api.command('mode','both');
 assert.equal(helpers,1);assert.deepEqual(audioCommands,['tv\n','local\n','tv\n','local\n']);
 // El motor puede dividir un cuadro en varias escrituras o entregar varios juntos.
 const {Readable,PassThrough}=require('node:stream');
 const input=Readable.from([[1],[2,3],[4,5,6,7,8,9,10,11,12,13],[14]].map(x=>Buffer.from(x)));
 const frames=[];
 for await(const frame of api.frameStream(input,4))frames.push(frame);
 assert.deepEqual(frames.map(f=>[...f]),[[1,2,3,4],[5,6,7,8],[9,10,11,12]]);
 const stalled=new PassThrough(),reader=api.frameStream(stalled,4).getReader();
 stalled.write(Buffer.from([1]));
 const pending=reader.read();
 await reader.cancel();assert((await pending).done);assert(stalled.destroyed);
 const failed=new PassThrough(),broken=api.frameStream(failed,4).getReader();
 const reading=broken.read();failed.destroy(Error('pipe failed'));
 await assert.rejects(reading,/pipe failed/);
 let calls=0;
 const fast=Readable.from((async function*(){while(true){calls++;yield Buffer.alloc(4)}})());
 const idle=api.frameStream(fast,4);
 await new Promise(resolve=>setImmediate(resolve));
 assert(calls>0&&calls<=2);await idle.cancel();assert(fast.destroyed);
 // Por tramos: ningún cuadro se pierde ni se repite, y al acabar el motor no hay más.
 const shared=api.frameStream(Readable.from([1,2,3,4,5].map(n=>Buffer.alloc(4,n))),4).getReader(),parts=[];
 for(let i=0;i<4;i++){const part=[];for await(const f of api.framePart(shared,2))part.push(f[0]);parts.push(part)}
 assert.deepEqual(parts,[[1,2],[3,4],[5],[]]);
 const cut=new PassThrough(),half=api.framePart(api.frameStream(cut,4).getReader(),2).getReader(),waiting=half.read();
 await half.cancel();assert((await waiting).done);assert(cut.destroyed);
 assert.equal(api.pickVirtual(),'825');
 for(const list of [[virtual,physical],[physical,monitor(22,'VDD by MTT',0)],[physical,virtual,monitor(25,'VDD by MTT',3840)],[physical,monitor(-1,'VDD by MTT',1920)],[physical,monitor(7,'Other',1920)]]){
  monitors=list;assert.equal(api.pickVirtual(),'');
 }
 monitors=[physical,virtual];api.auto();
 assert(!(await request({frame:{url:api.frame.url}})).video);
 assert(!(await request({videoRequested:false})).video);assert.equal(scans,0);
 const selected=await request();assert.equal(selected.video.display_id,'825');assert.equal(selected.audio,'loopback');assert.equal(questions,0);
 await assert.rejects(api.command('source','21'));
 // Resúmenes sin archivos, pantalla ni contadores del PC real.
 const lines=[];
 modules['node:fs'].appendFileSync=(_,line)=>lines.push(line);
 modules['node:os']={cpus:()=>[{times:{idle:1,user:1}}]};
 electron.app.getAppMetrics=()=>[];
 const stats=(rust,height,fps,lost)=>api.command('stats',JSON.stringify({rust,height,fps,lost,decodedFps:99}));
 await stats(true,1080,30,7);await stats(true,1080,50,5);
 await stats(false,1080,20);await stats(false,1080,24);
 await stats(false,720,15);await api.command('mode','both');await stats(false,720,17);
 await api.command('mode','tv');
 await stats(false,720,0);await api.command('mode','pc');
 await stats(false,720,25);await stats(false,720,25);api.stop();
 assert.equal(lines.length,4);
 assert.match(lines[0],/Rust · 1080p · fps 40 \(min 30\) · fps decodificados 0 \(min 0\).*perdidos -2 .*sonido both/);
 assert.match(lines[1],/estandar · 1080p · fps 22 .*red - · perdidos - /);
 assert.match(lines[2],/estandar · 720p · fps 16 .*sonido both/);
 assert.match(lines[3],/estandar · 720p · fps 25 .*sonido pc/);
 await api.command('source','21');
 assert(!(await request()).video);assert.equal(questions,1);assert.equal(scans,1);
 approval=1;assert.equal((await request()).video.display_id,'21');assert.equal(questions,2);
 api.stop();api.auto();interrupt=api.stop;
 assert(!(await request()).video);assert.equal(api.active(),'');
 interrupt=api.clearDisplay;api.auto();assert(!(await request()).video);
 interrupt=noop;api.auto();monitors=[physical,monitor(825,'Physical replacement',1920)];
 assert(!(await request()).video);
 await assert.rejects(api.command('source','999'));
 const info=JSON.parse(await api.command('info'));assert.equal(info.ip,'');assert(!info.url);
 console.log('PASS: display identity, primary, mirrors, multiple VDD, consent, interrupt, topology, adapter loss');
})().catch(e=>{console.error(e);process.exitCode=1});
