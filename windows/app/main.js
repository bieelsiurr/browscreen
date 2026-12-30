'use strict';
const {app,safeStorage,crashReporter,powerMonitor,screen,BrowserWindow,session,desktopCapturer,dialog,protocol,shell}=require('electron');
const {spawn,execFile}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const {adapters,launch}=require('./server');
const pixels=require('./pixels'),idle=require('./idle');
const cast=require('./cast'),castId=require('./cast.json').appId;
// Nombre interno heredado. Cambiarlo borraria los perfiles guardados, que dependen del origen.
const origin='thirdbeta://local',home=origin+'/pc',dir=__dirname;
const smoke=process.argv.includes('--smoke-test');
const networks=()=>smoke?[{name:'Loopback',ip:'127.0.0.1'}]:adapters();
app.setName('Browscreen');
// Mover la carpeta completa conserva Local State, licencia, perfiles y puerto.
// Si hay archivos bloqueados, usar la carpeta anterior y reintentar al próximo inicio.
function dataFolder(){
 if(smoke)return path.join(app.getPath('temp'),'BrowscreenSmoke-'+require('node:crypto').randomUUID());
 const base=app.getPath('appData'),now=path.join(base,'Browscreen');
 if(!fs.existsSync(now)){
  for(const name of ['BrowscreenBeta','ThirdScreenBeta']){
   const before=path.join(base,name);
   if(!fs.existsSync(before))continue;
   try{fs.renameSync(before,now)}catch{return fs.existsSync(now)?now:before}
   break
  }
 }
 return now
}
app.setPath('userData',dataFolder());
app.setPath('sessionData',app.getPath('userData'));
app.setAppUserModelId('Browscreen');
// Diagnostico local: solo sucesos, sin red, PIN ni contenido. Los volcados no se envian a ningun sitio.
const logFile=path.join(app.getPath('userData'),'registro.txt');
// Reconstruye solo campos conocidos. Nunca copia mensajes, rutas ni trazas libres.
function diagnostics(lines,version,system){
 const result=['Browscreen '+version+' · Windows '+system];
 const events=[];
 for(const line of lines.split(/\r?\n/)){
  const match=/^(\d{4}-\d\d-\d\dT\d\d:\d\d):\d\d\.\d{3}Z (\d+\.\d+\.\d+) (.+)$/.exec(line);
  if(!match)continue;
  const [,time,build,text]=match;
  const fields=text.split(' · ');
  let event='';
  if(/^(cortafuegos (ok|missing|blocked|strict) (private|public|domain)|chromecast (conectado|responde|missing|refused|timeout|lost|ended)|inicio|compartir|salida|ventana cerrada por el usuario( mientras compartía)?)$/.test(text))event=text;
  else if(/^(error principal|panel |proceso )/.test(text))event=text.split(' ')[0];
  else if(/^medida \d{1,4} s$/.test(fields[0])){
   event=fields.filter(x=>/^(medida \d{1,4} s|Rust|estandar|\d{1,4}p|fps( decodificados)? (\d{1,3} \(min \d{1,3}\)|-)|\d{1,4}\.\d Mb\/s|red \d{1,5} ms \(max \d{1,5}\)|perdidos \d{1,6}|limite (cpu|bandwidth|other|-)|sonido (both|pc|tv)|CPU (app|PC) \d{1,3} %|memoria \d{1,6} MB)$/.test(x)).join(' · ');
  }
  if(event)events.push(time+'Z '+build+' '+event);
 }
 return result.concat(events.slice(-60)).join('\n')
}
// El panel también puede mostrar errores externos, rutas y mensajes de Windows.
const knownStatuses=new Set(['Listo para conectar','Introduce el PIN en la otra pantalla y confirma aquí.','Conectando…','En directo','Transmisión detenida','Pantallas modificadas. Elige la pantalla y pulsa Compartir.','Pantalla desconectada. Vuelve a vincular con el PIN.','Transmisión detenida al bloquear o suspender el PC. Pulsa Compartir para reiniciar.','Se ha perdido la red. Pulsa Actualizar para elegir otra conexión.']);
function statusForLog(text){return knownStatuses.has(text)?text:'otro aviso'}
function log(text){
 if(smoke)return;
 try{
  if(fs.existsSync(logFile)&&fs.statSync(logFile).size>200000)fs.renameSync(logFile,logFile+'.old');
  fs.appendFileSync(logFile,new Date().toISOString()+' '+app.getVersion()+' '+String(text).replace(/\b\d{1,3}(\.\d{1,3}){3}\b/g,'[ip]').replaceAll(app.getPath('home'),'~')+'\n')
 }catch{}
}
if(!smoke)crashReporter.start({uploadToServer:false});
process.on('uncaughtExceptionMonitor',e=>log('error principal '+(e instanceof TypeError?'TypeError':'Error')));
app.on('child-process-gone',(e,d)=>log('proceso '+d.type+' '+d.reason+' '+d.exitCode));
protocol.registerSchemesAsPrivileged([{scheme:'thirdbeta',privileges:{standard:true,secure:true,supportFetchAPI:true}}]);
let win,hub,chosen='',active='',mode='both',audio,busy=false,ip='',manual=false,closing=false;
// Hasta que se cargue la cuenta, como si no hubiera ninguna.
let license={info:()=>({ready:false,signed:false,account:null,host:'',link:'',rights:[],code:'',end:''}),tick(){}};
// Se conserva el puerto por usuario mientras siga disponible.
const settingsFile=path.join(app.getPath('userData'),'settings.json');
const returning=!smoke&&fs.existsSync(path.join(app.getPath('userData'),'Local Storage'));
const commonPorts=new Set([7000,7001,7070,7071,7077,7680,7777,7860,8000,8001,8008,8009,8010,8060,8080,8081,8086,8088,8090,8096,8123,8200,8333,8384,8443,8500,8765,8787,8880,8888,8983,9000,9001,9042,9090,9091,9092,9100,9200,9222,9229,9300,9418,9443]);
// Puertos que los navegadores bloquean.
const blockedPorts=new Set([1719,1720,1723,2049,3659,4045,4190,5060,5061,6000,6566,6665,6666,6667,6668,6669,6679,6697,10080]);
const validPort=n=>Number.isInteger(n)&&n>=1024&&n<=65535&&!blockedPorts.has(n);
let settings={},portError='',portChanged=false,opening=false;
// La interfaz decide el idioma y lo comunica al cargar. Los errores van en español y los traduce ella.
let lang='es';
let languages={pack:()=>null,list(){throw Error('Hay más idiomas con conexión a internet.')},use(){throw Error('No se pudo descargar el idioma. Revisa la conexión a internet.')}};
const words=()=>languages.pack(lang)?.texts||{};
const t=(es,en,...a)=>(lang==='es'?es:words()[es]||en).replace(/\{(\d)\}/g,(m,i)=>a[i]??m);
// La web, los informes y el Chromecast solo están en español y en inglés.
const baseLang=()=>/^(es|ca|gl|eu)$/.test(lang)?'es':'en';
const packJson=()=>JSON.stringify(languages.pack(lang)).replace(/</g,'\\u003c');
function loadSettings(){
 try{
  const x=JSON.parse(fs.readFileSync(settingsFile,'utf8'));
  settings={...(validPort(x.assigned)&&{assigned:x.assigned}),...(validPort(x.custom)&&{custom:x.custom})}
 }catch{settings={}}
 if(!settings.assigned&&returning)settings.assigned=6767;
}
function saveSettings(next){
 fs.mkdirSync(path.dirname(settingsFile),{recursive:true});
 fs.writeFileSync(settingsFile+'.tmp',JSON.stringify(next));fs.renameSync(settingsFile+'.tmp',settingsFile);
 settings=next
}
function currentPort(){return settings.custom||settings.assigned}
function randomPort(){let n;do n=require('node:crypto').randomInt(7000,9900);while(commonPorts.has(n));return n}
const channel=require('./channel.json'),updates=require('./updates');
// Con canal firmado la app descarga y verifica. Sin él, solo avisa y abre la página de descarga.
const signedChannel=!!(channel.feed&&channel.publicKey),updateEnabled=!smoke,webOrigin=new URL(require('./license.json').url).origin;
const notices=!updateEnabled?null:signedChannel?updates.notices(channel):updates.notices(webOrigin,updates.latest);
function pollUpdates(){
 if(updateEnabled&&!updating&&!active&&!busy&&!closing)notices.refresh().catch(()=>{});
}
let updating=false;
async function checkUpdates(){
 if(!updateEnabled||updating||active||busy)throw Error('Actualizaciones no disponibles en este momento.');
 updating=true;
 try{
  const release=await notices.refresh(true);
  if(!release)return 'Ya tienes la última versión.';
  if(active||busy||closing)return 'Vuelve a intentarlo después de compartir.';
  if(!signedChannel){await shell.openExternal(webOrigin+'/'+baseLang()+'/descargar');return 'Se ha abierto la descarga en el navegador.'}
  const answer=await dialog.showMessageBox(win,{type:'question',message:t('¿Descargar Browscreen {0}?','Download Browscreen {0}?',release.version),detail:t('Se guardará en Descargas. El instalador cerrará esta versión.','It will be saved in Downloads. The installer will close this version.'),buttons:[t('Cancelar','Cancel'),t('Descargar','Download')],cancelId:0,defaultId:0});
  if(answer.response!==1)return 'Descarga cancelada.';
  const file=await updates.download(release,app.getPath('downloads'));
  shell.showItemInFolder(file);
  return 'Descarga verificada. Abre el instalador para actualizar.';
 }catch(e){if(!signedChannel)throw Error('No se pudo comprobar. Revisa la conexión a internet.');throw Error(e.code==='EEXIST'?'El archivo ya existe en Descargas.':'No se pudo verificar o descargar la actualización.')}
 finally{updating=false}
}
const actions=new Set(['deck','diagnostics','report','lang','langs','license','account','link','profile','nativeStop','update','allow','deny','mode','start','stop','ready','answer','stats','pcstatus','offer','info','source','network','driver','revoke','display','port','help','firewall','castFind','cast']);
// Una linea por minuto en el registro local mientras hay una pantalla conectada. Solo cifras.
let samples=[],sampled=0,busyCpu=null;
function pcLoad(){
 const sum=require('node:os').cpus().reduce((a,c)=>{const t=Object.values(c.times).reduce((x,y)=>x+y);return {idle:a.idle+c.times.idle,all:a.all+t}},{idle:0,all:0}),before=busyCpu;
 busyCpu=sum;return before&&sum.all>before.all?Math.round(100*(1-(sum.idle-before.idle)/(sum.all-before.all))):null
}
function summary(list,seconds,load){
 const values=k=>list.map(x=>x[k]).filter(Number.isFinite),pick=k=>values(k).sort((a,b)=>a-b);
 const mid=a=>(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2;
 const fps=pick('fps'),decoded=pick('decodedFps'),rate=pick('mbps'),rtt=pick('rtt'),lost=values('lost'),last=list[list.length-1];
 const frames=a=>a.length?Math.round(mid(a))+' (min '+Math.round(a[0])+')':'-';
 // El contador de pérdidas es acumulativo. Mantener el orden de las muestras.
 const delta=lost.length>=2?lost.at(-1)-lost[0]:'-';
 const word=v=>String(v||'-').replace(/[^\w .()-]/g,'').slice(0,40);
 return ['medida '+seconds+' s',last.rust?'Rust':'estandar',(last.height|0)+'p',
  'fps '+frames(fps),'fps decodificados '+frames(decoded),(rate.length?mid(rate).toFixed(1):'-')+' Mb/s',
  'red '+(rtt.length?Math.round(mid(rtt))+' ms (max '+Math.round(rtt.at(-1))+')':'-'),
  'perdidos '+delta,'limite '+word([...new Set(list.map(x=>x.limit).filter(x=>x&&x!=='none'))].join(' ')),
  'codificador '+word(last.encoder),'sonido '+mode,...load].join(' · ')
}
function flushSamples(){
 const list=samples;samples=[];
 if(list.length<2)return '';
 const m=app.getAppMetrics(),pc=pcLoad();
 const text=summary(list,Math.round((Date.now()-sampled)/1000),['CPU app '+Math.round(m.reduce((n,x)=>n+x.cpu.percentCPUUsage,0))+' %','CPU PC '+(pc??'-')+' %','memoria '+Math.round(m.reduce((n,x)=>n+x.memory.workingSetSize,0)/1024)+' MB']);
 log(text);return text
}
function sample(body){
 const x=JSON.parse(body);
 if(!active||!x||typeof x!=='object'||!Number.isFinite(x.height))return;
 const prev=samples.at(-1);
 if(prev&&(prev.rust!==x.rust||prev.height!==x.height))flushSamples();
 // La primera lectura puede corresponder al tramo anterior en el receptor.
 x.decodedFps=samples.length?hub?.decodedFps():undefined;
 if(!samples.length){sampled=Date.now();pcLoad();app.getAppMetrics()}
 samples.push(x);
 if(Date.now()-sampled>=60000)flushSamples()
}
function displays(){
 const all=screen.getAllDisplays(),primary=screen.getPrimaryDisplay();
 return all.map((d,i)=>({id:String(d.id),label:d.label||t('Pantalla {0}','Display {0}',i+1),primary:d.id===primary.id,virtual:d.label==='VDD by MTT'&&d.id!==primary.id&&d.id!==-1&&!all.some(x=>x.id!==d.id&&x.bounds.x===d.bounds.x&&x.bounds.y===d.bounds.y),x:d.bounds.x,y:d.bounds.y,width:d.bounds.width,height:d.bounds.height,size:pixels(d)}))
}
function pickVirtual(){const v=displays().filter(d=>d.virtual);return v.length===1?v[0].id:''}
// Tras el primer silencio se conserva el auxiliar para restaurar salidas desconectadas.
let audioStarted=false;
function audioMode(){
 if(smoke)return;
 const remote=mode==='tv'&&hub?.audible();
 if(remote&&!audioStarted&&!closing){
  audioStarted=true;
  audio=spawn(path.join(process.resourcesPath,'Audio.exe'),[],{windowsHide:true,stdio:['pipe','pipe','ignore']});
  const warn=()=>{if(win&&!win.isDestroyed())win.webContents.executeJavaScript("document.getElementById('notice').textContent=T('No se pudo controlar el volumen local.')").catch(()=>{})};
  audio.on('exit',()=>{audio=null;if(!closing)warn()});audio.on('error',warn);audio.stdin.on('error',warn);audio.stdout.on('data',warn)
 }
 if(audio?.stdin.writable&&!audio.stdin.writableNeedDrain)audio.stdin.write(remote?'tv\n':'local\n')
}
// Alguien espera una respuesta aquí. La ventana sube por encima de las demás sin quitar el teclado a lo que uses, y parpadea en la barra de tareas.
function raise(){
 if(smoke||closing||!win||win.isDestroyed()||win.isFocused())return;
 win.showInactive();win.setAlwaysOnTop(true);win.setAlwaysOnTop(false);win.flashFrame(true)
}
// Botones del móvil. deck.js comprueba quién pulsa; aquí solo llega un botón creado en este PC.
let deck=null,typer=null,obs=null;
const hubOptions={lost,asked:raise,lang:()=>lang,pack:packJson,deck:m=>deck?deck.handle(m):[404,'']};
// «17 120» pulsa y suelta. «+10000 17 120» deja pulsado como mucho esos milisegundos y «-17 120» suelta.
function pressKeys(keys){
 return new Promise((done,fail)=>{
  if(!typer){
   const child=spawn(path.join(process.resourcesPath,'Keys.exe'),[],{windowsHide:true,stdio:['pipe','pipe','ignore']}),waiting=[];
   typer={child,waiting};
   let text='';
   const end=()=>{if(typer?.child===child)typer=null;for(const w of waiting.splice(0))w.fail(Error('teclas'))};
   child.on('error',end);child.on('exit',end);child.stdin.on('error',end);
   child.stdout.on('data',x=>{text+=x;const lines=text.split(/\r?\n/);text=lines.pop();for(const l of lines){const w=waiting.shift();l==='ok'?w?.done():w?.fail(Error('teclas'))}})
  }
  typer.waiting.push({done,fail});typer.child.stdin.write((Array.isArray(keys)?keys.join(' '):keys)+'\n')
 })
}
async function confirmOBS(action,on){
 if(closing||!win||win.isDestroyed())return false;
 const message=action==='record'
  ?on?t('¿Detener la grabación de OBS?','Stop recording in OBS?'):t('¿Iniciar la grabación de OBS?','Start recording in OBS?')
  :on?t('¿Detener el directo de OBS?','Stop streaming in OBS?'):t('¿Iniciar un directo en OBS?','Start streaming in OBS?');
 raise();
 // Pasados los 30 segundos la respuesta ya no vale: se cierra sola para no bloquear la siguiente.
 const answer=await dialog.showMessageBox(win,{type:'question',message,buttons:[t('Cancelar','Cancel'),t('Permitir','Allow')],defaultId:0,cancelId:0,signal:AbortSignal.timeout(30000)});
 return !closing&&answer.response===1
}
async function runButton(b,stillAllowed){
 if(b.kind==='obs')return obs.run(b,stillAllowed);
 if(smoke)return;
 if(b.kind==='media')return pressKeys([require('./deck').media[b.media]]);
 if(b.kind==='keys'&&b.keys.length)return pressKeys(b.keys);
 if(b.kind==='web'&&b.url)return shell.openExternal(b.url);
 if(b.kind==='app'&&b.path){if(await shell.openPath(b.path))throw Error('programa');return}
 if(b.kind==='scene'&&win&&!win.isDestroyed()&&await win.webContents.executeJavaScript('!!window.deckScene&&window.deckScene('+JSON.stringify(b.scene)+')'))return;
 throw Error('sin acción')
}
// Devuelve cómo soltarlo. Windows no repite solo una tecla enviada, así que el volumen se repite aquí.
async function holdButton(b,ms){
 if(smoke)return ()=>{};
 if(b.kind==='keys'&&b.keys.length){const keys=b.keys.join(' ');await pressKeys('+'+ms+' '+keys);return ()=>pressKeys('-'+keys)}
 if(b.kind!=='media')throw Error('sin acción');
 const code=[require('./deck').media[b.media]];let on=true;
 await pressKeys(code);
 (async()=>{await new Promise(r=>setTimeout(r,300));while(on){await pressKeys(code);await new Promise(r=>setTimeout(r,60))}})().catch(()=>{});
 return ()=>{on=false}
}
async function deckCommand(body){
 const x=JSON.parse(body);
 if(!deck)throw Error('No disponible.');
 if(x.do==='obsConnect'||x.do==='obsClose'){
  if(x.do==='obsClose')obs?.close();
  else{
   if(smoke)throw Error('No disponible.');
   obs??=require('./obs').create({allowed:()=>!closing,confirm:confirmOBS});
   try{await obs.connect(x.password,x.port)}catch{throw Error('No se pudo conectar con OBS. Revisa el puerto y la contraseña.')}
  }
  x.do='get';
 }
 if(x.do==='pick'){
  const r=await dialog.showOpenDialog(win,{title:t('Elige un programa','Choose a program'),properties:['openFile','dontAddToRecent','noResolveAliases'],filters:[{name:t('Programas y accesos directos','Programs and shortcuts'),extensions:['exe','lnk','url']}]});
  if(r.canceled||!r.filePaths[0])return '{}';
  deck.trust(r.filePaths[0]);
  return JSON.stringify({path:r.filePaths[0],name:path.parse(r.filePaths[0]).name.slice(0,24)})
 }
 if(x.do==='pair'&&!hub)throw Error('Red no disponible.');
 const r=await deck.command(x);
 if(x.do!=='pair')return JSON.stringify({...r,obs:obs?.info()||null,wall:wall.state==='missing'||wall.state==='blocked'||wall.state==='strict',online:!!hub});
 const link=hub.url+'/botones#'+r.key,qr=require('./qrcode')(0,'M');qr.addData(link);qr.make();
 return JSON.stringify({link,qr:qr.createSvgTag(3,10)})
}
let captureEpoch=0;
// Main process only. The overlay never takes focus or receives clicks.
let restConfig=null,rest=null,face=null;
// La letra va dentro de pc.html. Se saca de ahí para no llevarla dos veces.
function fontFace(){return face??=/@font-face\{[^}]*\}/.exec(fs.readFileSync(path.join(dir,'pc.html'),'utf8'))?.[0]||''}
function closeRest(){
 const old=rest;rest=null;
 if(!old)return;
 clearInterval(old.interval);old.helper.kill();
 if(!old.window.isDestroyed())old.window.destroy()
}
function configureRest(body){
 const p=idle.clean(JSON.parse(body));
 restConfig=p;closeRest();startRest();
}
async function paintRest(overlay,p,wanted=()=>true){
 await overlay.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent('<!doctype html><meta charset="utf-8"><style>body{margin:0;height:100vh;background:'+p.color+'}</style><main></main>'));
 if(!wanted())return;
 const labels={locale:lang==='es'?'es-ES':lang==='en'?'en-GB':lang,session:t('Tiempo de sesión','Session time'),now:t('¡Ya!','Now!'),drift:true};
 await overlay.webContents.insertCSS(fontFace());
 await overlay.webContents.executeJavaScript('('+idle.draw.toString()+')(document.querySelector("main"),'+JSON.stringify(p)+','+JSON.stringify(labels)+');0')
}
function startRest(){
 const p=restConfig;
 if(smoke||rest||!p||p.desktop||!active||active!==pickVirtual()||!hub?.get('ready'))return;
 const d=screen.getAllDisplays().find(x=>String(x.id)===active);
 if(!d)return;
 const box=d.bounds,physical=screen.dipToScreenRect(null,box);
 const overlay=new BrowserWindow({...box,frame:false,show:false,focusable:false,skipTaskbar:true,resizable:false,hasShadow:false,backgroundColor:p.color,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});
 overlay.setIgnoreMouseEvents(true);
 const handle=overlay.getNativeWindowHandle().readBigUInt64LE().toString();
 const helper=spawn(path.join(process.resourcesPath,'Desktop.exe'),[physical.x,physical.y,physical.width,physical.height,handle].map(String),{windowsHide:true,stdio:['pipe','pipe','ignore']});
 const current=rest={window:overlay,helper,interval:null};
 let moved=Date.now(),last=screen.getCursorScreenPoint(),empty=false,ready=false,checked=0,turn=0;
 const fail=()=>{if(rest===current){closeRest();win?.webContents.executeJavaScript("document.getElementById('notice').textContent=T('No se pudo iniciar el fondo de reposo.')").catch(()=>{})}};
 helper.on('error',fail);helper.on('exit',fail);helper.stdin.on('error',fail);
 helper.stdout.on('data',data=>{empty=data.toString().trim()==='empty';checked=Date.now()});
 paintRest(overlay,p,()=>rest===current).then(()=>{
  ready=true
 }).catch(fail);
 current.interval=setInterval(()=>{
  if(rest!==current)return;
  if(!active||active!==pickVirtual()||!hub?.get('ready')||overlay.isDestroyed()){closeRest();return}
  // Con el fondo a la vista hay que apartarlo enseguida. Oculto, basta con mirar cada medio segundo.
  if(!overlay.isVisible()&&turn++%3)return;
  const now=Date.now(),pt=screen.getCursorScreenPoint();
  if((pt.x!==last.x||pt.y!==last.y)&&screen.getDisplayNearestPoint(pt).id===d.id)moved=now;
  last=pt;
  if(!empty)moved=now;
  if(!helper.stdin.writableNeedDrain)helper.stdin.write('check\n');
  const show=ready&&empty&&now-checked<1000&&now-moved>=p.delay*1000;
  if(show&&!overlay.isVisible()){
   overlay.setBounds(box);
   if(screen.getDisplayMatching(overlay.getBounds()).id===d.id)overlay.showInactive()
  }else if(!show&&overlay.isVisible())overlay.hide()
 },160);
}
let engine=null,frames=null;
function stopEngine(){
 const old=engine;engine=null;frames=null;
 if(old){old.stdout.destroy();old.kill()}
}
// La tubería divide cada cuadro NV12 en decenas de bloques. Entregar a
// Electron solo cuadros completos y esperar al lector antes de pedir más.
function frameStream(input,size=1920*1080*3/2){
 const chunks=input[Symbol.asyncIterator]();
 let chunk,offset=0;
 return new ReadableStream({
  async pull(controller){
   const frame=new Uint8Array(size);
   let filled=0;
   while(filled<size){
    if(!chunk||offset===chunk.length){
     const next=await chunks.next();
     if(next.done){controller.close();return}
     chunk=next.value;offset=0
    }
    const n=Math.min(size-filled,chunk.length-offset);
    frame.set(chunk.subarray(offset,offset+n),filled);
    offset+=n;filled+=n
   }
   controller.enqueue(frame)
  },
  cancel(){input.destroy()}
 },{highWaterMark:1})
}
// Electron entrega cada vez mas despacio una respuesta de muchos gigabytes: de 60 a 30 fps en 25 minutos.
// Cada respuesta lleva unos diez segundos de cuadros y el panel pide la siguiente sin parar el motor.
function framePart(reader,left=600){
 return new ReadableStream({
  async pull(controller){
   const {done,value}=await reader.read();
   if(!done)controller.enqueue(value);
   if(done||!--left)controller.close();
   if(done&&frames===reader)frames=null
  },
  cancel(){return reader.cancel()}
 },{highWaterMark:1})
}
function nextFrames(){
 if(!engine||!frames)return new Response('',{status:403});
 return new Response(framePart(frames),{headers:{'Content-Type':'application/octet-stream','Cache-Control':'no-store'}})
}
function nativeFrames(){
 if(smoke||!active||active!==pickVirtual()||!hub?.get('ready')||engine)return new Response('',{status:403});
 const child=spawn(path.join(process.resourcesPath,'browscreen-engine.exe'),['--vdd-nv12'],{stdio:['ignore','pipe','ignore'],windowsHide:true});
 engine=child;
 child.on('error',()=>child.stdout.destroy());
 child.on('exit',()=>{if(engine===child)engine=frames=null});
 frames=frameStream(child.stdout).getReader();
 return nextFrames()
}
function stop(){flushSamples();closeRest();stopEngine();captureEpoch++;active='';endCast();hub?.stop();audioMode()}
// Cortafuegos. Network.exe solo lee, salvo cuando el usuario pulsa Permitir y Windows lo confirma.
let wall={state:'',network:''},wallJob=null,wallAt=0;
const networkTool=(action,done)=>execFile(path.join(process.resourcesPath,'Network.exe'),[action,ip],{windowsHide:true,timeout:action==='check'?15000:180000},done);
function checkWall(){
 if(smoke||!ip)return Promise.resolve();
 return wallJob||=new Promise(done=>networkTool('check',(e,out)=>{
  const [,state,network]=/^(ok|missing|blocked|strict) (private|public|domain)\s*$/.exec(e?'':out)||[];
  if(state!==wall.state&&state)log('cortafuegos '+state+' '+network);
  wall={state:state||'',network:network||''};wallAt=Date.now();wallJob=null;done()
 }))
}
async function openWall(){
 if(wall.state==='strict'){await shell.openExternal('windowsdefender://network/');return}
 const open=wall.network==='public';
 const ans=await dialog.showMessageBox(win,{type:'question',message:t('¿Permitir que otras pantallas de tu red abran Browscreen?','Allow other screens on your network to open Browscreen?'),detail:(open?t('Windows trata esta red como pública. Permítelo solo si es la de tu casa o confías en ella.','Windows treats this network as public. Allow it only if it is your home network or you trust it.')+'\n\n':'')+t('Windows te pedirá confirmación. El permiso es solo para Browscreen y tu red local.','Windows will ask you to confirm. The permission is only for Browscreen and your local network.'),buttons:[t('Cancelar','Cancel'),t('Permitir','Allow')],cancelId:0,defaultId:1});
 if(ans.response!==1)return;
 const code=await new Promise(done=>networkTool('allow',e=>done(e?e.code:0)));
 await checkWall();
 if(code===1)throw Error('Permiso cancelado. No se ha cambiado nada.');
 if(code!==0||wall.state!=='ok')throw Error('No se pudo dar el permiso. Puede que lo gestione un antivirus o tu empresa.')
}
// Chromecast. Una sola pantalla a la vez, como con el PIN.
let caster=null,castJob=0,castName='',castFound=[];
function endCast(){castJob++;castName='';cast.connect.cancel?.();const old=caster;caster=null;old?.close()}
async function findCast(){
 if(!castId)throw Error('No disponible.');
 try{castFound=await cast.find(ip)}catch{throw Error('No se pudo buscar en esta red.')}
 return JSON.stringify(castFound.map(({id,name,model})=>({id,name,model})))
}
async function startCast(id){
 const device=castFound.find(d=>d.id===id);
 if(!castId||!device||castName)throw Error('Vuelve a buscar el Chromecast.');
 if(!active||!hub.info().enabled)throw Error('Pulsa Compartir antes de elegir el Chromecast.');
 if(hub.info().owner)throw Error('Ya hay una pantalla conectada.');
 endCast();const job=castJob;castName=device.name;
 let mine;
 try{
  mine=await cast.connect(device,castId,{
   message(m){
    if(job!==castJob)return;
    if(m.type==='answer'&&hub.answered({id:m.id,nonce:m.nonce,desc:{type:'answer',sdp:m.sdp}}))log('chromecast responde');
    if(m.type==='status')hub.status(m);
    if(m.type==='leave')hub.leave()
   },
   closed(why){if(job!==castJob)return;log('chromecast '+why);caster=null;castName='';hub?.leave()}
  })
 }catch(e){
  if(job!==castJob)return;
  castName='';log('chromecast '+e.message);
  throw Error(e.message==='missing'?'Este Chromecast todavía no puede abrir Browscreen.':'No se pudo abrir en el Chromecast. Comprueba que está encendido y en la misma red.')
 }
 if(job!==castJob){mine.close();return}
 caster=mine;
 if(!hub.adopt(device.name)){endCast();throw Error('Ya hay una pantalla conectada.')}
 log('chromecast conectado')
}
// Recarga el panel si falla. Tras tres fallos en un minuto se avisa y se cierra.
let crashes=[];
function recover(why){
 log('panel '+why);
 if(closing||!win||win.isDestroyed())return;
 stop();
 crashes=crashes.filter(t=>Date.now()-t<60000);crashes.push(Date.now());
 if(crashes.length>3){dialog.showErrorBox('Browscreen',t('La ventana falla de forma repetida y se va a cerrar. El motivo queda en {0}','The window keeps failing and will close. The reason is saved in {0}',logFile));app.quit();return}
 win.loadURL(home).then(()=>win.webContents.executeJavaScript("report('La app se ha recuperado de un error. Pulsa Compartir para seguir.')")).catch(e=>log('recuperar panel'))
}
function pauseForPrivacy(){
 if(!active&&!busy&&!hub?.info().enabled)return;
 stop();
 if(win&&!win.isDestroyed())win.webContents.executeJavaScript("stopAll();report('Transmisión detenida al bloquear o suspender el PC. Pulsa Compartir para reiniciar.')").catch(e=>recover('al pausar'))
}
function clearDisplay(){
 stop();chosen='';manual=false;
 if(win&&!win.isDestroyed())win.webContents.executeJavaScript("stopAll();report('Pantallas modificadas. Elige la pantalla y pulsa Compartir.');loadDevices()").catch(e=>recover('al cambiar pantallas'))
}
async function capture(req,done){
 if(smoke||updating||!win||win.isDestroyed()||req.frame!==win.webContents.mainFrame||req.frame.url!==home||!req.videoRequested||busy||opening||!hub){done({});return}
 busy=true;
 try{
  const epoch=captureEpoch,id=chosen,display=displays().find(d=>d.id===id);
  if(!display||(!display.virtual&&!manual))throw Error();
  if(!display.virtual){
   const answer=await dialog.showMessageBox(win,{type:'question',title:t('Duplicar pantalla','Mirror screen'),message:t('¿Compartir {0} y todo el audio del sistema?','Share {0} and all system audio?',display.label),detail:t('Se verá todo lo que aparezca en este monitor, incluidas las notificaciones.','Everything on this monitor will be visible, including notifications.'),buttons:[t('Cancelar','Cancel'),t('Compartir','Share')],defaultId:0,cancelId:0});
   if(answer.response!==1)throw Error()
  }
  const sources=await desktopCapturer.getSources({types:['screen'],thumbnailSize:{width:0,height:0}});
  const found=sources.filter(s=>s.display_id===id);
  if(epoch!==captureEpoch||found.length!==1||chosen!==id||!displays().some(d=>d.id===id&&d.virtual===display.virtual))throw Error();
  active=id;log('compartir');done({video:found[0],...(req.audioRequested&&{audio:'loopback'})});
 }catch{done({})}finally{busy=false}
}
function lost(){
 endCast();
 flushSamples();
 closeRest();
 stopEngine();
 audioMode();
 if(win&&!win.isDestroyed())win.webContents.executeJavaScript("endNative();if(pc){pc.close();pc=null;version=''};document.getElementById('stat').textContent='';if(stream)report('Pantalla desconectada. Vuelve a vincular con el PIN.')").catch(()=>{})
}
// El puerto nunca corta una transmision: se cambia al detenerla.
async function applyPort(){
 const port=currentPort();
 if(smoke||active||busy||!hub||!ip||!port||hub.port===port)return;
 try{await listen(ip,port)}catch(e){portError='';log('puerto '+(e.code==='EADDRINUSE'?'ocupado':'no disponible'))}
}
async function setNetwork(addr){
 if(active)throw Error('Detén la captura antes de cambiar de red.');
 if(!networks().some(n=>n.ip===addr))throw Error('Red no disponible.');
 if(smoke){const next=await launch(addr,{...hubOptions,port:0});hub?.close();hub=next;ip=addr;return}
 if(hub&&ip===addr&&hub.port===currentPort())return;
 await listen(addr,currentPort());
}
async function listen(addr,port,manualSettings){
 if(opening||active||busy)throw Error('Detén la transmisión antes de cambiar el puerto.');
 opening=true;
 try{
  // Reservar el puerto con el propio servidor, sin soltarlo entre comprobación y uso.
  const tried=new Set();
  for(let i=0;i<31;i++){
   let n=i===0&&port||randomPort();
   while(tried.has(n)||(n!==port&&(commonPorts.has(n)||n===settings.assigned||n===settings.custom)))n=n===9899?7000:n+1;
   tried.add(n);
   let next;
   try{next=await launch(addr,{...hubOptions,port:n})}catch(e){
    if(!['EADDRINUSE','EACCES'].includes(e.code))throw e;
    if(manualSettings)throw Error('El puerto '+port+' está ocupado. Se mantiene el anterior.');
    if(i<30)continue;
    portError='No hay un puerto disponible. Pulsa Actualizar para volver a intentarlo.';
    throw Object.assign(Error(portError),{port:n})
   }
   const moved=!!port&&port!==next.port;
   const field=port&&port===settings.custom?'custom':'assigned';
   try{
    if(manualSettings)saveSettings(manualSettings);
    else if(!port||moved||!fs.existsSync(settingsFile))saveSettings({...settings,[field]:next.port});
   }catch{
    next.close();
    portError='No se pudo guardar el puerto. Pulsa Actualizar para volver a intentarlo.';
    throw Object.assign(Error(portError),{port:n})
   }
   if(hub){
    deck?.stop();
    deck?.command({do:'cancel'}).catch(()=>{});
   }
   endCast();hub?.close();hub=next;ip=addr;portError='';portChanged=moved;
   checkWall();return
  }
 }finally{opening=false}
}
async function changePort(body){
 if(active||busy||opening)throw Error('Detén la transmisión antes de cambiar el puerto.');
 const custom=body===''?undefined:Number(body);
 if(custom!==undefined&&(!/^\d+$/.test(body)||!validPort(custom)))throw Error('Usa un número entre 1024 y 65535 que el navegador permita.');
 const port=custom||settings.assigned;
 const next={...settings};if(custom&&custom!==settings.assigned)next.custom=custom;else delete next.custom;
 if(!smoke&&ip&&port&&hub?.port!==port)await listen(ip,port,next);
 else if(!smoke)saveSettings(next);
 return String(port||'')
}
let lastStatus='';
async function command(k,body){
 if(k==='langs')return JSON.stringify(await languages.list());
 if(k==='lang'){if(!['es','en'].includes(body))await languages.use(body);lang=body;return packJson()}
 if(k==='pcstatus'){if(body!==lastStatus){lastStatus=body;log('estado '+statusForLog(body))}return 'ok'}
 if(k==='stats'){sample(body);return 'ok'}
 if(k==='profile'){configureRest(body);return 'ok'}
 if(k==='nativeStop'){stopEngine();return 'ok'}
 if(k==='diagnostics'){
  let lines='';
  try{lines=await fs.promises.readFile(logFile,'utf8')}catch(e){
   if(e.code!=='ENOENT')throw Error('No se pudo leer el registro.')
  }
  return diagnostics(lines,app.getVersion(),require('node:os').release())
 }
 if(k==='report'){
  const {id,text,mail,details}=JSON.parse(body);
  await license.report({id,text,mail,details,lang:baseLang(),version:app.getVersion()});return 'ok'
 }
 if(k==='deck')return deckCommand(body);
 if(k==='update')return checkUpdates();
 if(k==='port')return changePort(body);
 if(k==='account'){
  let change={};
  if(body){const x=JSON.parse(body);if(typeof x.name==='string')change={name:x.name};else if(typeof x.remove==='string')change={remove:x.remove};else throw Error('Acción no válida.')}
  await license.account(change);return 'ok'
 }
 if(k==='link'){
  await license.setLink(body);return 'ok'
 }
 const nets=k==='info'?networks():null;
 if(nets&&hub&&!nets.some(n=>n.ip===ip)){
  stop();hub.close();hub=null;ip='';
  if(win&&!win.isDestroyed())win.webContents.executeJavaScript("stopAll();report('Se ha perdido la red. Pulsa Actualizar para elegir otra conexión.');loadDevices()").catch(e=>recover('al perder la red'))
 }
 if(k==='info')return JSON.stringify({wall:hub?.info().owner?'':wall.state,castReady:!!castId,castName,updateEnabled,updateWeb:!signedChannel,available:notices?.version()||'',license:license.info(),portError,portChanged,port:hub?.port||currentPort(),assigned:settings.assigned,...(hub?.info()||{}),ip,chosen,active,mode,devices:displays(),nets,sessionId:hub?.get('ready')||'',qr:hub&&body===hub.url?undefined:hub?.svg||''});
 if(k==='firewall'){if(!smoke)await openWall();return 'ok'}
 if(k==='castFind')return findCast();
 if(k==='cast'){if(body)await startCast(body);else endCast();return 'ok'}
 if(k==='mode'){if(['both','tv','pc'].includes(body)){if(body!==mode)flushSamples();mode=body;audioMode()}return mode}
 if(k==='stop'){stop();applyPort();return 'ok'}
 if(k==='license'){
  if(smoke)throw Error('No disponible.');
  if(body==='start'){await shell.openExternal(await license.begin(baseLang()));return 'ok'}
  if(body==='cancel'){license.cancel();return 'ok'}
  if(body==='remove'){await license.remove();return 'ok'}
  if(body==='profile'){await shell.openExternal(license.page(baseLang()));return 'ok'}
  throw Error('Acción no válida.')
 }
 if(k==='source'){if(active||!displays().some(d=>d.id===body))throw Error('Pantalla no disponible');chosen=body;manual=true;return body}
 if(k==='network'){if(busy)throw Error('Captura en curso.');await setNetwork(body);return 'ok'}
 if(k==='driver'&&!smoke&&!active){
  const ans=await dialog.showMessageBox(win,{message:t('¿Abrir el instalador de Virtual Display Driver?','Open the Virtual Display Driver installer?'),detail:t('Necesita permisos de administrador. No hace falta para duplicar una pantalla.','It needs administrator permission. It is not needed to mirror a screen.'),buttons:[t('Cancelar','Cancel'),t('Continuar','Continue')],cancelId:0,defaultId:0});
  if(ans.response===1){const err=await shell.openPath(path.join(process.resourcesPath,'MonitorSetup.exe'));if(err)throw Error('No se abrió el instalador del monitor virtual. Acepta el permiso de administrador para añadirlo.')}return 'ok'
 }
 if(k==='help'){if(!smoke)await shell.openExternal('https://browscreen.app'+(body==='home'?'':body==='turbo'?'/help#modo-turbo':'/help'));return 'ok'}
 if(k==='display'&&!smoke){await shell.openExternal('ms-settings:display');return 'ok'}
 if(!hub){if(k==='start')throw Error('Red no disponible.');return ''}
 if(k==='start'){if(!active)throw Error('No hay captura.');hub.start();checkWall();return 'ok'}
 if(k==='allow'||k==='deny'){
  if(!hub.decide(body,k==='allow'))throw Error('La solicitud ha caducado.');
  return 'ok'
 }
 if(k==='revoke'){hub.renew();lost();return 'ok'}
 if(k==='offer'&&active){hub.offer(body);if(caster&&hub.get('offer')){const o=JSON.parse(body);caster.send({type:'offer',id:o.id,nonce:o.nonce,sdp:o.desc.sdp,lang:baseLang()})}startRest()}
 if(k==='ready'||k==='answer')return hub.get(k);
 return ''
}
async function start(){
 const nets=networks();
 if(!smoke){
  languages=require('./languages').create({url:webOrigin,file:path.join(app.getPath('userData'),'idioma.json'),version:app.getVersion(),log});
  license=require('./license').create({config:require('./license.json'),file:path.join(app.getPath('userData'),'licencia.bin'),vault:safeStorage,name:require('node:os').hostname(),address:()=>hub&&ip?ip+':'+hub.port:'',log});
  license.load();
  setInterval(()=>license.tick(),1000).unref()
 }
 deck=require('./deck').create({file:path.join(app.getPath('userData'),'botones.bin'),vault:smoke?null:safeStorage,run:runButton,obsStatus:b=>obs?.status(b)??null,hold:holdButton,t,lang:()=>lang,log});
 await deck.load();
 if(smoke)await setNetwork('127.0.0.1');
 else{loadSettings();for(const n of nets){try{await setNetwork(n.ip);break}catch(e){if(e.port)break}}}
 chosen=pickVirtual();
 if(!smoke){
  setInterval(audioMode,1000).unref();
  // El aviso de Windows puede contestarse en cualquier momento. Solo se vuelve a mirar mientras falta el permiso.
  setInterval(()=>{if(wall.state&&wall.state!=='ok'&&Date.now()-wallAt>10000&&win?.isVisible()&&!hub?.info().owner)checkWall()},5000).unref()
 }
 const ses=session.defaultSession;
 ses.setDisplayMediaRequestHandler(capture,{useSystemPicker:false});
 ses.setPermissionRequestHandler((wc,p,cb)=>cb(p==='display-capture'&&wc===win?.webContents&&wc.getURL()===home));
 // 'media' solo permite que WebRTC vea todos los adaptadores; sin el, usa el de la VPN. El microfono pasa por la peticion de arriba, que lo deniega.
 ses.setPermissionCheckHandler((wc,p)=>(p==='display-capture'||p==='media')&&wc===win?.webContents);
 ses.protocol.handle('thirdbeta',async req=>{
  const u=new URL(req.url);
  if(u.host!=='local')return new Response('',{status:403});
  if(req.url===home&&req.method==='GET'){
   const html=fs.readFileSync(path.join(dir,'pc.html'),'utf8').replace('__PACK__',()=>JSON.stringify(languages.current?.()??null).replace(/</g,'\\u003c'));
   return new Response(html,{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'"}})
  }
  if(req.url===origin+'/frames'&&req.method==='GET')return nativeFrames();
  if(req.url===origin+'/frames/next'&&req.method==='GET')return nextFrames();
  const k=u.pathname.slice(5);
  if(!u.pathname.startsWith('/api/')||!actions.has(k)||(!['info','mode','ready','answer'].includes(k)&&req.method!=='POST'))return new Response('',{status:403});
  try{return new Response(await command(k,req.method==='POST'?await req.text():''))}
  catch(e){return new Response(e.message,{status:400})}
 });
 // Con 1366 x 768 al 150 % solo quedan unos 480 px de alto. El panel se desplaza si no cabe.
 const area=screen.getPrimaryDisplay().workAreaSize;
 win=new BrowserWindow({icon:path.join(dir,"icon.ico"),width:Math.min(1280,area.width),height:Math.min(780,area.height),titleBarStyle:'hidden',titleBarOverlay:{color:'#00000000',symbolColor:'#f5f6f6',height:32},minWidth:450,minHeight:400,show:!smoke,autoHideMenuBar:true,backgroundColor:'#101213',title:'Browscreen',webPreferences:{backgroundThrottling:false,contextIsolation:true,nodeIntegration:false,sandbox:true}});
 win.setMenu(null);win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>{if(e.url!==win.webContents.getURL())e.preventDefault()});
 win.webContents.on('render-process-gone',(e,d)=>{if(smoke)return app.exit(4);if(d.reason!=='clean-exit')setTimeout(()=>recover(d.reason+' '+d.exitCode),300)});
 log('inicio');win.on('focus',()=>win.flashFrame(false));win.on('close',()=>log('ventana cerrada por el usuario'+(active?' mientras compartía':'')));
 for(const event of ['display-added','display-removed'])screen.on(event,clearDisplay);
 // Mover u ocultar la barra de tareas solo cambia el area util: no hace falta cortar.
 screen.on('display-metrics-changed',(e,d,changed)=>{if(changed.some(x=>x!=='workArea'))clearDisplay()});
 for(const event of ['lock-screen','suspend'])powerMonitor.on(event,pauseForPrivacy);
 await win.loadURL(home);
 if(smoke){
  await new Promise(r=>setTimeout(r,1400));
  const ok=ip==="127.0.0.1"&&await win.webContents.executeJavaScript("document.querySelectorAll('.route').length===3 && document.querySelectorAll('.tile').length>0 && !!document.querySelector('#qr svg') && !stream");
  hub.close();app.exit(ok?0:3);return
 }
 win.show();
 if(updateEnabled){setTimeout(pollUpdates,2000);setInterval(pollUpdates,60000)}
}
if(!smoke&&!app.requestSingleInstanceLock()){app.quit()}else{
 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.show();win.focus()}});
 app.on('window-all-closed',()=>app.quit());
 app.on('before-quit',()=>{if(closing)return;closing=true;log('salida');stop();obs?.close();deck?.stop();hub?.close();audio?.stdin.end();typer?.child.stdin.end()});
 app.whenReady().then(start).catch(e=>{if(!smoke)dialog.showErrorBox('Browscreen',e.message);app.exit(2)})
}

