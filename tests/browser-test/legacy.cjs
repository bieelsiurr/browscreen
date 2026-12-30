// Mide centrado y teclado del receptor en un motor Chromium concreto. Uso: node legacy.cjs <chrome.exe> <etiqueta>
const {spawn}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const {launch}=require('../../windows/app/server');
const [exe,label]=process.argv.slice(2),wait=ms=>new Promise(r=>setTimeout(r,ms));
const fails=[],check=(ok,msg)=>{console.log(label,ok?'PASS':'FAIL',msg);if(!ok)fails.push(msg)};

(async()=>{
 const hub=await launch('127.0.0.1',{port:0});hub.start();
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ts-legacy-'));
 const chrome=spawn(exe,['--headless','--disable-gpu','--no-first-run','--hide-scrollbars','--remote-debugging-port=0','--window-size=1920,1080','--user-data-dir='+dir,'about:blank'],{stdio:'ignore'});
 const deadline=setTimeout(()=>{console.error(label,'TIMEOUT');chrome.kill();hub.close();process.exit(2)},100000).unref();
 let ws;
 try{
  let port;for(let i=0;i<100&&!port;i++){await wait(100);try{port=fs.readFileSync(path.join(dir,'DevToolsActivePort'),'utf8').split('\n')[0]}catch{}}
  // El puerto puede abrirse antes de que exista la pestaña
  let target,tries=0;for(;tries<100&&!target;tries++){if(tries)await wait(100);target=(await(await fetch('http://127.0.0.1:'+port+'/json')).json()).find(t=>t.type==='page')}
  if(!target)throw Error('sin pestaña');if(tries>1)console.log(label,'pestaña tras',tries,'consultas');
  ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
  let n=0;const jobs={};
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.method==='Runtime.exceptionThrown')check(false,'excepcion JS: '+JSON.stringify(m.params.exceptionDetails).slice(0,300));if(jobs[m.id])jobs[m.id](m)};
  const cdp=(method,params={})=>new Promise(r=>{jobs[++n]=r;ws.send(JSON.stringify({id:n,method,params}))});
  const js=async x=>(await cdp('Runtime.evaluate',{expression:x,returnByValue:true})).result.result.value;
  await cdp('Runtime.enable');await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
  await cdp('Page.navigate',{url:hub.url});await wait(900);
  console.log(label,await js('navigator.userAgent.match(/Chrome.[0-9.]+/)[0]'));
  const meter=await cdp('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
   let count=0,time=0,id='v';
   const read=decoderMeter({getStats:async()=>[{type:'inbound-rtp',mediaType:'video',id:id,framesDecoded:count,timestamp:time+=2000}]});
   const first=await read();count=100;const moving=await read(),still=await read();
   count=1;const reset=await read();id='other';const switched=await read();
   let calls=0;
   const stuck=decoderMeter({getStats:()=>{calls++;return new Promise(()=>{})}});
   return first===undefined&&moving===50&&still===0&&reset===undefined&&switched===undefined&&
    await decoderMeter({})()===undefined&&await decoderMeter({getStats:()=>{throw Error()}})()===undefined&&
    await stuck()===undefined&&await stuck()===undefined&&calls===1
  })()`});
  check(meter.result.result.value===true,'fps decodificados, reinicio y navegador sin estadisticas');
  const key=async(code,k='')=>{await cdp('Input.dispatchKeyEvent',{type:'rawKeyDown',windowsVirtualKeyCode:code,key:k});await cdp('Input.dispatchKeyEvent',{type:'keyUp',windowsVirtualKeyCode:code,key:k});await wait(40)};
  const value=()=>js("document.querySelector('#link input').value");
  const until=async t=>{for(let i=0;i<60;i++){if((await js("document.getElementById('headline').textContent"))===t)return;await wait(100)}throw Error('no aparece '+t+'; se ve: '+await js("document.getElementById('headline').textContent+' / '+document.getElementById('error').textContent+' / '+document.querySelector('#link input').value.length"))};
  const centered=async(id,name)=>{await wait(450);
   const r=await js(`(()=>{const a=document.getElementById('${id}').getBoundingClientRect();return [a.left+a.width/2,a.top+a.height/2,a.width,a.height].map(Math.round)})()`);
   check(Math.abs(r[0]-960)<=3&&Math.abs(r[1]-540)<=3,name+' centro '+r[0]+','+r[1]+' (esperado 960,540)');
   if(!process.argv.includes('--shots'))return;
   const s=await cdp('Page.captureScreenshot');fs.writeFileSync(path.join(__dirname,label+'-'+name+'.png'),Buffer.from(s.result.data,'base64'))};
  await centered('entry','teclado');
  const box=await js("(()=>{const a=document.querySelector('#pad button').getBoundingClientRect();return [a.width,a.height].map(Math.round)})()");
  check(box[0]===150&&box[1]===150,'tecla '+box.join('x'));
  const off=await js("Math.max(...Array.from(document.querySelectorAll('#pad svg')).map(s=>{const a=s.getBoundingClientRect(),b=s.parentNode.getBoundingClientRect();return Math.max(Math.abs(a.left+a.width/2-b.left-b.width/2),Math.abs(a.top+a.height/2-b.top-b.height/2))}))");
  check(off<=2,'iconos centrados en su tecla, desvio '+off);
  const hint=()=>js("!document.getElementById('focusHint').hidden");
  await js('document.hasFocus=()=>false');await wait(600);check(await hint(),'aviso visible sin foco');
  await centered('entry','sinfoco');
  await js('document.hasFocus=()=>true');await wait(600);check(!await hint(),'aviso oculto con foco');
  await key(39);await key(40);await key(13);check(await value()==='5','flechas y OK -> '+await value());
  await key(8);await key(48,'0');check(await value()==='0','digito 0 -> '+await value());await key(461);check(await value()==='','boton Atras borra');
  await cdp('Input.dispatchKeyEvent',{type:'keyUp',windowsVirtualKeyCode:55,key:'7'});await wait(60);check(await value()==='7','mando que solo envia keyup -> '+await value());await key(8);check(await value()==='','sin pulsaciones dobles');
  const connect=async()=>{for(const d of hub.info().pin)await key(48+Number(d),d);await key(13);await until('¡Solicitud enviada!')};
  await connect();await centered('state','enviada');hub.decide(hub.info().pending,false);
  await until('¡Rechazada!');await centered('state','rechazada');await key(13);await wait(200);
  await connect();hub.decide(hub.info().pending,true);await until('¡Aceptado!');await centered('state','aceptada');
 }catch(e){check(false,e.stack)}finally{clearTimeout(deadline);if(ws)ws.close();chrome.kill();hub.close();await wait(300);try{fs.rmSync(dir,{recursive:true,force:true,maxRetries:5})}catch{}}
 console.log(label,fails.length?'FALLOS '+fails.length:'TODO PASS');process.exit(fails.length?1:0);
})();
