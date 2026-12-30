
const nativeApp=true;
const apiPath="/api";
if(location.pathname!=="/pc")history.replaceState(null,"","/pc");
const routes=[...document.querySelectorAll('.route')];
let mode='both',changing=false;
let ctx,delayNode,audioOut,sourceNode,dest;
const slider=document.getElementById('delay'),msBox=document.getElementById('ms');
try{slider.value=localStorage.getItem('tvDelayMs')??'0'}catch{}
let samples=[],baseline=null,correction=0,lastSample=0;
function resetSync(){samples=[];baseline=null;correction=0;lastSample=0}
function applyDelay(smooth=false){
 const base=Number(slider.value);
 // Con cero no se retrasa nada. Con un valor puesto, la corrección de red solo lo mantiene.
 const delay=mode==='both'&&base?Math.max(0,Math.min(600,base+correction)):0;
 if(delayNode)delayNode.delayTime.setTargetAtTime(delay/1000,ctx.currentTime,smooth?0.35:0.025);
}
function sampleNetwork(rtt,now){
 if(mode!=='both'||!Number(slider.value))return;
 if(!Number.isFinite(rtt)||rtt<0||rtt>1500){
  if(now-lastSample>8000){resetSync();applyDelay(true)}
  return;
 }
 if(lastSample&&now-lastSample>8000){resetSync();applyDelay(true)}
 lastSample=now;
 samples.push(rtt);if(samples.length>5)samples.shift();
 if(samples.length<3)return;
 const sorted=samples.slice().sort((a,b)=>a-b);
 const median=sorted[Math.floor((sorted.length-1)/2)];
 // A longer network trip reduces the extra audio delay needed on the receiver.
 baseline ??= median;
 const goal=Math.min(100,Math.max(-100,Math.round((baseline-median)/2)));
 if(goal===correction||(Math.abs(goal-correction)<2&&goal!==0))return;
 correction+=Math.max(-4,Math.min(4,goal-correction));
 applyDelay(true);
}
function adjust(){
 const ms=Number(slider.value);
 if(document.activeElement!==msBox)msBox.value=ms;slider.style.setProperty('--v',ms/6+'%');
 document.getElementById('sync').hidden=mode!=='both';
 document.getElementById('routeHint').textContent={pc:T('El sonido se queda en el ordenador. El receptor recibe solo la imagen.'),tv:T('El ordenador se silencia mientras el receptor reproduce el sonido.'),both:''}[mode];
 applyDelay();
 if(audioOut)audioOut.enabled=mode!=='pc';
 try{localStorage.setItem('tvDelayMs',String(ms))}catch{}
}
// El número se puede escribir. Al salir o con Intro se queda entre 0 y 600.
const typed=()=>Math.min(600,Number(msBox.value.replace(/\D/g,''))||0);
msBox.oninput=()=>{slider.value=typed();adjust()};
msBox.onblur=()=>{msBox.value=slider.value};
msBox.onfocus=()=>msBox.select();
msBox.onkeydown=e=>{const way={ArrowUp:10,ArrowDown:-10}[e.key];if(e.key==='Enter')msBox.blur();if(way){e.preventDefault();slider.value=Number(slider.value)+way;msBox.value=slider.value;adjust()}};
slider.oninput=adjust;
document.getElementById('minus').onclick=()=>{slider.value=Number(slider.value)-10;adjust()};
document.getElementById('plus').onclick=()=>{slider.value=Number(slider.value)+10;adjust()};
function paint(m){
 if(mode!==m)resetSync();mode=m;adjust();
 for(const btn of routes)btn.setAttribute('aria-pressed',String(btn.dataset.mode===m));
 if(stream)for(const track of stream.getAudioTracks())track.enabled=m!=='pc';
}
// Mantener la pista negociada, sin procesar ni conservar sonido en Solo PC.
async function syncAudio(){
 if(mode==='pc'){
  sourceNode.disconnect();delayNode?.disconnect();delayNode=null;
  await ctx.suspend()
 }else{
  if(!delayNode){
   delayNode=ctx.createDelay(1);
   sourceNode.connect(delayNode).connect(dest);applyDelay()
  }
  await ctx.resume()
 }
}
async function route(m){
 if(changing)return;
 changing=true;
 try{
 const r=await fetch(apiPath+'/mode',{method:'POST',body:m});
 if(!r.ok||await r.text()!==m)throw Error();
 paint(m);
 if(audioOut)await syncAudio();
 keep('audioMode',m);$('notice').textContent='';
 }catch(e){$('notice').textContent=T('No se pudo cambiar el audio. Vuelve a intentarlo.')}
 finally{changing=false}
}
routes.forEach(btn=>btn.onclick=()=>route(btn.dataset.mode));

const $=id=>document.getElementById(id);
let stream,pc,busy=false,version='',seq=0,lastVideo=null;
// Lo que ya se ve en la tarjeta o en la cabecera no se repite escrito: #msg solo lo dice a los lectores de pantalla.
const seen=new Set(['Listo para conectar','Introduce el PIN en la otra pantalla y confirma aquí.','Conectando…','En directo','Transmisión detenida']);
let reported='',liveSince=0;
function report(text){
 reported=text;if(text==='En directo')liveSince||=Date.now();
 $('msg').classList.toggle('hush',seen.has(text));$('msg').textContent=T(text);showLive();fetch(apiPath+'/pcstatus',{method:'POST',body:text}).catch(()=>{})
}
const clock=s=>(s>=3600?Math.floor(s/3600)+':'+String(Math.floor(s/60)%60).padStart(2,'0'):Math.floor(s/60))+':'+String(s%60).padStart(2,'0');
function showLive(){
 const pill=$('live');if(!pill)return;
 pill.hidden=reported!=='En directo';
 if(!pill.hidden)$('liveText').textContent=T('En directo')+' · '+clock(Math.floor((Date.now()-liveSince)/1000))
}
function size(){let [h,fps]=$('quality').value.split('-').map(Number);return {height:{ideal:h,max:h},width:{ideal:h*16/9,max:h*16/9},frameRate:{ideal:fps,max:fps}}}
$('quality').onchange=async()=>{show(await info());try{await stream?.getVideoTracks()[0].applyConstraints(size())}catch{report('No se pudo aplicar esa calidad en esta pantalla.')}syncEngine()};
// La captura estándar evita transportar vídeo sin comprimir por el panel.
let nativeSession=null,virtual1080=false,engineFails=0,engineRetry,engineJob=Promise.resolve();
try{$('nativeCapture').checked=localStorage.getItem('nativeEngine')==='on'}catch{}
// Dos tarjetas en vez de un interruptor. La casilla sigue guardando el valor.
function showMode(){const on=$('nativeCapture').checked;$('modeTurbo').setAttribute('aria-pressed',on);$('modeCalm').setAttribute('aria-pressed',!on);$('navSpeed').textContent=on?T('Modo Turbo'):T('Modo normal')}
showMode();
for(const [id,on] of [['modeCalm',false],['modeTurbo',true]])$(id).onclick=()=>{if($('nativeCapture').checked!==on)$('nativeCapture').click()};
$('nativeCapture').onchange=()=>{
 showMode();
 try{localStorage.setItem('nativeEngine',$('nativeCapture').checked?'on':'off')}catch{}
 engineFails=0;syncEngine()
};
const wantNative=()=>$('nativeCapture').checked&&virtual1080&&$('quality').value==='1080-60'&&!!window.MediaStreamTrackGenerator;
function note(text){$('hint').textContent=text&&T(text);$('hint').hidden=!text}
function endNative(){
 clearTimeout(engineRetry);
 const old=nativeSession;nativeSession=null;
 if(!old)return;
 old.abort.abort();old.track.stop();
 if(old.source.readyState==='live')old.source.enabled=true;
}
// Ajusta el motor a la calidad y a la preferencia sin cortar la sesion.
function syncEngine(){
 return engineJob=engineJob.then(async()=>{
  const c=pc,source=stream?.getVideoTracks()[0];
  if(!c?.remoteDescription||!c.video||!source)return;
  if(nativeSession&&!wantNative()){endNative();await call('nativeStop').catch(()=>{});await c.video.replaceTrack(source);note('')}
  else if(!nativeSession&&wantNative())pumpNative(c,c.video,source);
  else if(!wantNative()){clearTimeout(engineRetry);note('')}
 }).catch(()=>{})
}
async function pumpNative(c,sender,source){
 if(!wantNative()||nativeSession)return;
 clearTimeout(engineRetry);
 const track=new MediaStreamTrackGenerator({kind:'video'}),writer=track.writable.getWriter();
 const session={track,source,abort:new AbortController()};
 nativeSession=session;
 let timer;
 // El motor repite la imagen cada 0,5 s aunque nada cambie: el silencio es un fallo.
 const watch=ms=>{clearTimeout(timer);timer=setTimeout(()=>session.abort.abort(),ms)};
 watch(3500);
 try{
  const res=await fetch('/frames',{signal:session.abort.signal});
  if(!res.ok)throw Error('capture');
  const length=1920*1080*3/2;
  let reader=res.body.getReader();
  let buf=new Uint8Array(length),offset=0;
  while(nativeSession===session&&pc===c){
   const {done,value}=await reader.read();
   // Los cuadros llegan por tramos. Si el motor ha terminado, no hay siguiente.
   if(done){
    const next=await fetch('/frames/next',{signal:session.abort.signal});
    if(!next.ok)break;
    reader=next.body.getReader();continue
   }
   for(let i=0;i<value.length;){
    const n=Math.min(value.length-i,length-offset);
    buf.set(value.subarray(i,i+n),offset);i+=n;offset+=n;
    if(offset!==length)continue;
    offset=0;watch(2500);
    if(!session.ready){
     if(nativeSession!==session||pc!==c)return;
     track.contentHint='detail';await sender.replaceTrack(track);
     if(nativeSession!==session||pc!==c)return;
     source.enabled=false;session.ready=true;session.since=performance.now();note('');
    }
    const frame=new VideoFrame(buf,{format:'NV12',codedWidth:1920,codedHeight:1080,timestamp:Math.round(performance.now()*1000),colorSpace:{matrix:'bt709',primaries:'bt709',transfer:'bt709',fullRange:false}});
    try{await writer.write(frame)}finally{frame.close()}
   }
  }
 }catch{}finally{
  clearTimeout(timer);
  if(nativeSession===session){
   // Un aviso de permisos o un cambio de modo corta la captura. Se reintenta unas pocas veces.
   engineFails=session.ready&&performance.now()-session.since>30000?1:engineFails+1;
   endNative();await call('nativeStop').catch(()=>{});
   if(c===pc&&!nativeSession){
    try{await sender.replaceTrack(source);note('El modo Turbo no está disponible ahora. Sigues en modo normal.')}
    catch{stopAll();return}
    if(engineFails<4)engineRetry=setTimeout(syncEngine,8000*engineFails);
   }
  }
 }
}
function buttons(){$('go').hidden=!!stream;$('stop').hidden=!stream}
function noStats(){lastVideo=null;for(const id of ['nFps','nQuality','nNet'])$(id).textContent='–';$('stat').textContent=''}
function stopAll(){endNative();liveSince=0;engineFails=0;note('');noStats();fetch('/api/stop',{method:'POST'}).catch(()=>{});document.title="Browscreen";resetSync();applyDelay();audioOut?.stop();audioOut=null;delayNode=null;sourceNode=null;dest=null;ctx?.close();ctx=null;stream?.getTracks().forEach(t=>t.stop());stream=null;pc?.close();pc=null;version='';$('go').disabled=false;buttons();report('Transmisión detenida')}
$('stop').onclick=stopAll;
$('go').onclick=async()=>{
try{
if(stream)return; $('go').disabled=true;
// Sin altavoces ni otra salida, Windows no deja capturar sonido y fallaria todo. Se comparte solo la imagen.
const sound=(await navigator.mediaDevices.enumerateDevices()).some(d=>d.kind==='audiooutput');
$('notice').textContent=sound?'':T('Este PC no tiene ninguna salida de sonido. Se comparte solo la imagen.');
ctx=new AudioContext({latencyHint:"interactive"});ctx.resume();stream=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'monitor',frameRate:{ideal:60,max:60}},audio:sound&&{echoCancellation:false,noiseSuppression:false,autoGainControl:false},systemAudio:sound?'include':'exclude',selfBrowserSurface:'exclude'});
buttons();paint(mode);const v=stream.getVideoTracks()[0];v.onended=stopAll;
if(sound&&!stream.getAudioTracks().length){stopAll();report('Falta el audio. Vuelve a compartir y marca la casilla de audio del sistema.');return}
sourceNode=sound?ctx.createMediaStreamSource(stream):ctx.createGain();
dest=ctx.createMediaStreamDestination();
audioOut=dest.stream.getAudioTracks()[0];adjust();await syncAudio();
if(nativeApp){
 document.title=T('Compartiendo pantalla y sonido · Browscreen');
 console.log("AV "+v.readyState+" audio "+audioOut.readyState+" fuente "+stream.getAudioTracks()[0]?.readyState+" "+ctx.state+" "+v.getSettings().width+"x"+v.getSettings().height);
}
v.contentHint='detail';await v.applyConstraints(size()).catch(()=>{});
$('go').disabled=true;await call('start');report('Introduce el PIN en la otra pantalla y confirma aquí.');poll()
}catch(e){console.error(e.name+" "+e.message);stopAll();report('Captura cancelada o no disponible. Revisa la pantalla y el audio.')}
};
// Ofrece solo la direccion de la red elegida. Con una VPN activa, el resto no llega al receptor.
function ownNetwork(sdp,ip){
 const lines=sdp.split('\r\n'),isHost=l=>l.startsWith('a=candidate:'),own=l=>l.split(' ')[4]===ip;
 return lines.some(l=>isHost(l)&&own(l))?lines.filter(l=>!isHost(l)||own(l)).join('\r\n'):sdp
}
async function poll(id){
if(!stream||busy)return;busy=true;
try{
let path=apiPath;
if(id===undefined)id=await (await fetch(path+'/ready')).text();
if(id&&id!==version){
endNative();engineFails=0;note('');resetSync();applyDelay();pc?.close();noStats();liveSince=0;let c=pc=new RTCPeerConnection({iceServers:[]});version=id;c.nonce=crypto.randomUUID();
c.oniceconnectionstatechange=()=>{if(pc===c)report(({checking:'Conectando…',connected:'En directo',completed:'En directo',failed:'No se pudo conectar. Renueva el PIN.',disconnected:'Conexión interrumpida'})[c.iceConnectionState]||'Conectando…')};
for(const t of [...stream.getVideoTracks(),audioOut]){
const sender=c.addTrack(t,stream);
if(t.kind==='video'){
c.video=sender;
const tx=c.getTransceivers().find(x=>x.sender===sender);
const codecs=RTCRtpSender.getCapabilities('video').codecs;
if(tx.setCodecPreferences)try{tx.setCodecPreferences([...codecs.filter(x=>x.mimeType==='video/H264'),...codecs.filter(x=>x.mimeType!=='video/H264')])}catch(e){}
const p=sender.getParameters();p.degradationPreference='maintain-resolution';
if(p.encodings.length){p.encodings[0].maxBitrate=14000000;p.encodings[0].scaleResolutionDownBy=1;p.encodings[0].priority='high'}
await sender.setParameters(p).catch(()=>{});
}}
let offer=await c.createOffer();
offer.sdp=offer.sdp.replace(/(a=fmtp:\d+ [^\r\n]*profile-level-id=[^\r\n]*)/g,'$1;x-google-start-bitrate=6000;x-google-max-bitrate=14000');
await c.setLocalDescription(offer);
await new Promise(r=>{c.onicegatheringstatechange=()=>{if(c.iceGatheringState==='complete')r()};setTimeout(r,1400)});
if(c!==pc)return;
await fetch(path+'/offer',{method:'POST',body:JSON.stringify({id,nonce:c.nonce,desc:{type:'offer',sdp:ownNetwork(c.localDescription.sdp,(await info()).ip)}})});
}
if(pc?.signalingState==='have-local-offer'){
let a=await (await fetch(path+'/answer')).text();
if(a&&JSON.parse(a).id===version&&JSON.parse(a).nonce===pc.nonce){
 const current=pc;await current.setRemoteDescription(JSON.parse(a).desc);
 if(pc===current&&stream){
  syncEngine()
 }
}
}
if(pc){
 const current=pc,stats=await current.getStats();
 if(current!==pc)return;
 let s=[nativeSession?.ready?T('Modo Turbo'):T('Modo normal')],pair,fallback;
 const sample={rust:!!nativeSession?.ready};
 stats.forEach(x=>{
  if(x.type==='outbound-rtp'&&x.kind==='video'){
   if(x.frameWidth){$('nFps').textContent=Math.round(x.framesPerSecond||0);$('nQuality').textContent=x.frameHeight+'p'}
   if(x.frameWidth)Object.assign(sample,{height:x.frameHeight,fps:x.framesPerSecond||0,limit:x.qualityLimitationReason,encoder:x.encoderImplementation});
   if(x.frameWidth)s.push(x.frameWidth+' × '+x.frameHeight+' · '+(x.framesPerSecond||0)+' fps');
   const codec=stats.get(x.codecId)?.mimeType;
   if(codec)s.push(codec.split('/')[1]);
   if(lastVideo&&lastVideo.id===x.id&&x.timestamp>lastVideo.timestamp&&x.bytesSent>=lastVideo.bytesSent){
    const mbps=8*(x.bytesSent-lastVideo.bytesSent)/(x.timestamp-lastVideo.timestamp)/1000;
    sample.mbps=mbps;s.push(mbps.toFixed(1)+' Mb/s')
   }
   lastVideo=x
  }
  if(x.type==='remote-inbound-rtp'&&x.kind==='video')sample.lost=x.packetsLost;
  if(x.type==='transport'&&x.selectedCandidatePairId)pair=stats.get(x.selectedCandidatePairId);
  if(x.type==='candidate-pair'&&x.nominated&&x.state==='succeeded')fallback=x;
 });
 const rtt=1000*(pair||fallback)?.currentRoundTripTime;
 sampleNetwork(rtt,performance.now());
 if(Number.isFinite(rtt)){$('nNet').textContent=Math.round(rtt)+' ms'}
 if(Number.isFinite(rtt))s.push(T('{0} ms ida y vuelta',Math.round(rtt)));
 $('stat').textContent=s.join(' · ');
 if(Number.isFinite(rtt))sample.rtt=rtt;
 if(++seq%5===0&&sample.height)fetch(path+'/stats',{method:'POST',body:JSON.stringify(sample)}).catch(()=>{});
}
}catch(e){report(e.message)}finally{busy=false}}
async function call(k,body=''){
 const r=await fetch('/api/'+k,{method:'POST',body});const msg=await r.text();
 if(!r.ok)throw Error(msg);return msg
}
const portText=x=>x.port?(x.port===x.assigned?T('Puerto {0}. Si está ocupado, Browscreen elige otro y lo guarda.',x.port):T('Usas el {0}. El que tienes asignado es el {1}.',x.port,x.assigned)):T('Se asignará al conectarte a una red.');
let portShown='',portFail='';
// Cuenta. El proceso principal decide; aqui solo se muestra.
let proShown='',proAsk=false,pcAsk='',nameShown=null,wasSigned=false;
function showPro(l){
 const key=JSON.stringify([l,proAsk,pcAsk]);if(key===proShown)return;
 // Recien iniciada la sesion, con Ajustes abiertos, se carga la cuenta.
 const signed=l.signed&&!l.code;if(signed&&!wasSigned&&$('settings').open)setTimeout(loadAccount);wasSigned=signed;
 proShown=key;
 const a=!l.code&&l.account||null;
 $('proInfo').textContent=l.code?T('Confirma en el navegador que ves este código. Aquí se activará solo.')
  :a?T('Puedes elegir un enlace con tu nombre en Conexión.')
  :!l.ready?T('Todavía no se puede iniciar sesión. El resto de Browscreen funciona igual.')
  :l.end==='offline'?T('No se ha podido renovar. Conéctate a internet para recuperarlo.')
  :l.end==='removed'?T('Este PC ya no está en tu cuenta. Puedes volver a iniciar sesión.')
  :l.end==='expired'?T('El código ha caducado. Vuelve a iniciar sesión para pedir otro.')
  :l.signed?T('Has iniciado sesión. Conéctate a internet para gestionar tu cuenta.')
  :T('Es opcional. Solo hace falta para elegir un enlace con tu nombre.');
 $('navAccount').textContent=l.code?T('Esperando…'):l.signed?T('Sesión iniciada'):T('Sin iniciar sesión');
 $('proCode').textContent=l.code;$('proCode').hidden=!l.code;
 $('proGo').hidden=!l.ready||l.signed&&!l.code;$('proGo').textContent=l.code?T('Abrir el navegador'):T('Iniciar sesión');
 $('proCancel').hidden=!l.code;$('proRemove').hidden=!l.signed||!!l.code;$('proRemove').textContent=proAsk?T('Confirmar'):T('Cerrar sesión en este PC');
 $('accountRetry').hidden=!l.signed||!!l.code||!!a;
 $('who').hidden=$('accountMore').hidden=!a;if(!a){nameShown=null;return}
 $('whoMail').textContent=a.email;
 if(nameShown!==a.name&&document.activeElement!==$('accountName')){nameShown=a.name;$('accountName').value=a.name}
 $('pcsInfo').textContent=T('Tu cuenta sirve en {0} PC. Quita uno para dejar sitio a otro.',a.max);
 const focused=document.activeElement?.dataset?.pc;
 $('pcs').replaceChildren(...a.devices.map(d=>{
  const li=document.createElement('li'),icon=document.createElement('i'),name=document.createElement('strong');icon.append($('pcIcon').content.cloneNode(true));name.textContent=name.title=d.name;li.append(icon,name);
  if(d.own){const own=document.createElement('small');own.textContent=T('Este PC');li.append(own);li.className='own';return li}
  const b=document.createElement('button');b.dataset.pc=d.id;b.textContent=pcAsk===d.id?T('Confirmar'):T('Quitar');b.setAttribute('aria-label',b.textContent+': '+d.name);
  b.onclick=()=>{if(pcAsk!==d.id){pcAsk=d.id;showPro(JSON.parse(proShown)[0]);return}pcAsk='';change({remove:d.id})};
  li.append(b);return li
 }),...Array.from({length:Math.max(0,Math.min(6,a.max)-a.devices.length)},()=>{
  const li=document.createElement('li'),icon=document.createElement('i'),name=document.createElement('strong');li.className='free';icon.append($('pcIcon').content.cloneNode(true));name.textContent=T('Sitio libre');li.append(icon,name);return li
 }));
 // Al quitar un PC su botón desaparece: el foco pasa al siguiente sitio útil.
 if(focused)($('pcs').querySelector('[data-pc="'+CSS.escape(focused)+'"]')||$('pcs').querySelector('button')||$('proRemove')).focus()
}
const accountButtons=['proGo','proCancel','proRemove','accountRetry','accountWeb'];
async function setPro(action){
 const had=accountButtons.find(id=>$(id)===document.activeElement);
 for(const id of accountButtons)$(id).disabled=true;
 $('proMsg').textContent='';
 try{await call('license',action)}catch(e){$('proMsg').textContent=T(e.message)}
 finally{for(const id of accountButtons)$(id).disabled=false}
 show(await info());
 // Desactivar un botón le quita el foco. Se devuelve, o pasa a otro si ya no se ve.
 if(had&&[document.body,$('settings')].includes(document.activeElement))$([had,...accountButtons].find(id=>$(id).getClientRects().length)||had).focus()
}
// Al abrir Ajustes y al volver del navegador se piden los datos. Sin internet, la cuenta espera.
async function loadAccount(manual){
 const x=await info();if(!x.license.signed||x.license.code)return;
 $('accountRetry').disabled=true;
 try{await call('account');$('proMsg').textContent=''}catch(e){if(manual)$('proMsg').textContent=T(e.message)}
 finally{$('accountRetry').disabled=false}
 show(await info())
}
async function change(what){
 $('proMsg').textContent='';
 try{await call('account',JSON.stringify(what))}catch(e){$('proMsg').textContent=T(e.message)}
 show(await info())
}
$('proGo').onclick=()=>setPro('start');
$('proCancel').onclick=()=>setPro('cancel');
$('accountWeb').onclick=()=>setPro('profile');
$('accountRetry').onclick=()=>loadAccount(true);
$('nameForm').onsubmit=e=>{e.preventDefault();save('name','account',JSON.stringify({name:$('accountName').value}),x=>{$('proMsg').textContent=x})};
addEventListener('focus',()=>{if($('settings').open)loadAccount().catch(()=>{})});
new MutationObserver(()=>{if($('settings').open)loadAccount().catch(()=>{})}).observe($('settings'),{attributeFilter:['open']});
$('proRemove').onclick=()=>{if(!proAsk){proAsk=true;showPro(JSON.parse(proShown)[0]);return}proAsk=false;setPro('remove')};
function showPort(x){
 $('portInfo').textContent=portFail||portText(x);$('portInfo').classList.toggle('bad',!!portFail);
 for(const id of ['port','savePort','resetPort'])$(id).disabled=!!x.active;
 $('resetPort').hidden=x.port===x.assigned;
 const key=String(x.port||'');if(key!==portShown){portShown=key;$('port').value=key}
}
// Guardar pasa por carga y confirmacion. Los errores ocupan la descripcion del puerto.
const pause=ms=>new Promise(r=>setTimeout(r,ms));
let saving=false;
async function save(id,action,value,done){
 if(saving)return;
 saving=true;done('');$(id+'Msg').textContent='';
 const button=$({port:'savePort',link:'saveLink',name:'saveName'}[id]);button.dataset.state='busy';let failed='';
 try{
  try{await Promise.all([call(action,value),pause(550)]);if(id==='port')portShown='';else if(id==='link')linkShown=null;else nameShown=null;$(id+'Msg').textContent=T('Guardado')}
  catch(e){done(failed=T(e.message))}
  show(await info());
  if(!failed){button.dataset.state='done';await pause(1100)}
 }finally{delete button.dataset.state;saving=false}
}
const setPort=value=>save('port','port',value,x=>{portFail=x});
// Enlace personalizado. Con la web de este equipo no sirve en otra pantalla, así que no se enseña en la tarjeta.
let linkShown=null,linkFail='';
const localHost=l=>/^localhost(:|$)/.test(l.host);
function showLink(l){
 const own=l.rights.includes('link');
 $('linkInfo').textContent=linkFail||(!own?T('Un nombre fácil de escribir en vez de números. Inicia sesión en Cuenta para elegirlo.')
  :!l.link?T('Elige un nombre y escríbelo en la otra pantalla en vez de los números.')
  :localHost(l)?T('Guardado. Funcionará en otras pantallas cuando la web de Browscreen esté publicada.')
  :T('Ábrelo en la otra pantalla, con internet y en la misma red. Tu dirección normal sigue funcionando.'));
 $('linkInfo').classList.toggle('bad',!!linkFail);
 $('linkHost').textContent=(l.host||'browscreen.app')+'/';
 $('linkForm').hidden=!own;$('link').disabled=!own;$('saveLink').hidden=!own;$('removeLink').hidden=!own||!l.link;
 if(l.link!==linkShown){linkShown=l.link;$('link').value=l.link||''}
}
const setLink=value=>save('link','link',value,x=>{linkFail=x});
$('link').oninput=()=>{linkFail=''};
$('linkForm').onsubmit=e=>{e.preventDefault();const name=$('link').value.trim();if(name)setLink(name)};
$('removeLink').onclick=()=>setLink('');
$('port').oninput=()=>{portFail=''};
$('portForm').onsubmit=e=>{e.preventDefault();setPort($('port').value.trim())};
$('resetPort').onclick=()=>setPort('');
$('powered').onclick=()=>call('help','home').catch(e=>report(e.message));
// Lleva al mismo formulario de Ajustes, ya abierto.
$('footReport').onclick=async()=>{goSettings('Help');if($('review').hidden)await $('problem').onclick();else{$('problemText').focus({preventScroll:true});reveal($('review'))}};
$('turboHelp').onclick=()=>call('help','turbo').catch(e=>report(e.message));
$('helpLink').onclick=()=>call('help').catch(e=>report(e.message));
// Cerrar Ajustes deshace la confirmacion a medias.
$('settings').addEventListener('close',()=>{if(proAsk||pcAsk){proAsk=false;pcAsk='';showPro(JSON.parse(proShown)[0])}});
// Una sección a la vista. Se recuerda la última mientras la app está abierta.
function section(name){
 if(name!=='Help')leaveReport();
 for(const tab of $('setTabs').children){const on=tab.dataset.sec===name;tab.setAttribute('aria-selected',on);tab.tabIndex=on?0:-1;$('sec'+tab.dataset.sec).hidden=!on}
 $('setBody').scrollTop=0
}
function goSettings(name){if(name)section(name);if(!$('settings').open)$('settings').showModal();$('setBody').scrollTop=0;loadLanguages()}
// El informe se recoge solo si no se ha escrito nada. Con algo escrito se queda como está.
function leaveReport(){
 if($('review').hidden||$('sendReport').dataset.state||$('problemText').value.trim())return;
 $('review').hidden=true;$('tech').open=false;$('problem').setAttribute('aria-expanded','false');$('reportStatus').textContent=''
}
$('settings').addEventListener('close',()=>setTimeout(()=>{if(!$('settings').open)leaveReport()},320));
$('settings').addEventListener('pointerdown',e=>{if(!e.target.closest('#review,#problem,#reportStatus'))leaveReport()});
// Al abrir un desplegable de texto, se baja lo justo para que se vea entero.
for(const d of $('settings').querySelectorAll('details'))d.addEventListener('toggle',()=>{if(d.open)reveal(d)});
function reveal(e){setTimeout(()=>e.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}),300)}
section('Account');
$('navPrivacy').textContent=T('Sin micrófono');$('navHelp').textContent=T('Guía e informes');
// Privacidad: cada tarjeta cuenta algo más al pulsarla. Solo una abierta a la vez.
$('privacyTiles').onclick=e=>{const tile=e.target.closest('li');if(tile)for(const x of $('privacyTiles').children){const b=x.firstElementChild;b.setAttribute('aria-expanded',x===tile&&b.getAttribute('aria-expanded')!=='true')}};
$('setTabs').onclick=e=>{const tab=e.target.closest('[role=tab]');if(tab)section(tab.dataset.sec)};
$('setTabs').onkeydown=e=>{
 const list=[...$('setTabs').children],at=list.indexOf(document.activeElement),way={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[e.key];
 const to=e.key==='Home'?0:e.key==='End'?list.length-1:way?(at+way+list.length)%list.length:-1;
 if(at<0||to<0)return;e.preventDefault();section(list[to].dataset.sec);list[to].focus()
};
$('closeSettings').onclick=()=>$('settings').close();
// Pulsar fuera cierra la ventana. Seleccionar texto y soltar el ratón fuera, no.
function closeOutside(d,close){
 const out=e=>{const r=d.getBoundingClientRect();return e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)};
 let began=false;d.addEventListener('pointerdown',e=>{began=out(e)});d.addEventListener('click',e=>{if(began&&out(e))close();began=false})
}
closeOutside($('settings'),()=>$('settings').close());
const info=()=>fetch('/api/info',{method:'POST',body:$('qr').dataset.url||''}).then(r=>r.json());
// Idioma: la lista llega de la web al abrir Ajustes. Sin internet quedan el que se usa, español e inglés.
const langBox=$('language');let langBusy=false;
const ownName=tag=>{const s=new Intl.DisplayNames(tag,{type:'language'}).of(tag);return s[0].toLocaleUpperCase(tag)+s.slice(1)};
function fillLanguages(all){langBox.replaceChildren(...all.map(x=>{const o=new Option(x.name,x.tag,x.tag===lang,x.tag===lang);o.lang=x.tag;o.style.setProperty('--flag',flag(x.tag));return o}));langBox.style.setProperty('--now',flag(lang))}
fillLanguages(BUILTIN.some(x=>x.tag===lang)?BUILTIN:[{tag:lang,name:ownName(lang)},...BUILTIN]);
function langNote(text){$('languageNote').textContent=text&&T(text);$('languageNote').hidden=!text}
function loadLanguages(){languages().then(all=>{if(!langBusy)fillLanguages(all);langNote('')}).catch(e=>langNote(e.message))}
langBox.onchange=async()=>{
 langBusy=langBox.disabled=true;langNote('Descargando…');
 try{await useLang(langBox.value);location.reload()}
 catch(e){langBusy=langBox.disabled=false;langBox.value=lang;langNote(e.message)}
};
// Informe: se envia a Browscreen solo con Enviar. Mismo identificador hasta que llega, para no duplicarlo.
let reportId='',lastReport='';
$('problem').onclick=async()=>{
 const button=$('problem'),box=$('review'),field=$('details');
 $('reportStatus').textContent='';
 if(!box.hidden){box.hidden=true;button.setAttribute('aria-expanded','false');return}
 button.disabled=true;
 try{
  if(!reportId){
   field.value=await call('diagnostics');reportId=crypto.randomUUID();
   if(!$('problemMail').value)$('problemMail').value=(await info()).license.account?.email||''
  }
  box.hidden=false;button.setAttribute('aria-expanded','true');$('problemText').focus({preventScroll:true});reveal(box)
 }catch(e){$('reportStatus').textContent=T(e.message)}
 finally{button.disabled=false}
};
$('problemForm').oninput=()=>{
 $('reportStatus').textContent='';
 // Si se empieza otro borrador durante la confirmación, no cerrar el formulario.
 if(!reportId)reportId=crypto.randomUUID()
};
$('problemForm').onsubmit=async e=>{
 e.preventDefault();
 const button=$('sendReport'),text=$('problemText'),mail=$('problemMail');
 if(button.dataset.state)return;
 $('reportStatus').textContent='';
 if(!text.value.trim()){$('reportStatus').textContent=T('Escribe qué ha pasado.');text.focus();return}
 button.dataset.state='busy';
 try{
  const draft=()=>({text:text.value,mail:mail.value,details:$('details').value,lang});
  const payload=draft(),snapshot=JSON.stringify(payload);
  // Solo un reintento idéntico puede reutilizar el identificador anterior.
  if(lastReport&&lastReport!==snapshot)reportId=crypto.randomUUID();
  lastReport=snapshot;
  await call('report',JSON.stringify({id:reportId,...payload}));
  lastReport='';
  if(JSON.stringify(draft())!==snapshot){
   reportId=crypto.randomUUID();delete button.dataset.state;
   $('reportStatus').textContent=T('Se envió la versión anterior. Tienes cambios sin enviar.');
   return
  }
  button.dataset.state='done';reportId='';$('problemForm').reset();$('reportStatus').textContent=T('Enviado. Gracias por avisar.');
  setTimeout(()=>{
   delete button.dataset.state;const inside=$('review').contains(document.activeElement);
   if(reportId)return;
   $('review').hidden=true;$('tech').open=false;$('problem').setAttribute('aria-expanded','false');if(inside)$('problem').focus()
  },1200)
 }catch(x){delete button.dataset.state;$('reportStatus').textContent=T(x.message);if(x.message==='Revisa el correo.')mail.focus()}
};
$('copyReport').onclick=()=>{
 const copy=document.createElement('textarea');copy.value=[$('problemText').value.trim(),$('details').value].filter(Boolean).join('\n\n');
 $('review').append(copy);copy.select();const done=document.execCommand('copy');copy.remove();$('copyReport').focus();
 $('reportStatus').textContent=T(done?'Informe copiado.':'No se pudo copiar.')
};
$('newRelease').onclick=async()=>{
 if(!updateWeb){goSettings('Help');$('update').focus();return}
 $('newRelease').disabled=true;
 try{await call('update')}catch(e){goSettings('Help');$('updateStatus').textContent=T(e.message)}
 finally{$('newRelease').disabled=false}
};
$('update').onclick=async()=>{
 $('update').disabled=true;$('updateStatus').textContent=T('Comprobando…');
 try{$('updateStatus').textContent=T(await call('update'))}
 catch(e){$('updateStatus').textContent=T(e.message)}
 finally{$('update').disabled=false}
};
// La tarjeta de la derecha enseña solo lo que toca: idle, wait (código y PIN), ask (solicitud) u on (conectada).
let pairKey='',updateWeb=false;
function where(x,d){
 const p=x.devices.find(v=>v.primary);
 if(!d?.virtual)return d?T('Allí se ve lo mismo que en {0}.',d.label):'';
 if(!p||p===d)return T('Lleva allí las ventanas que quieras.');
 return d.x>=p.x+p.width?T('Lleva tus ventanas a la derecha para verlas allí.'):d.x+d.width<=p.x?T('Lleva tus ventanas a la izquierda para verlas allí.')
  :d.y+d.height<=p.y?T('Lleva tus ventanas hacia arriba para verlas allí.'):d.y>=p.y+p.height?T('Lleva tus ventanas hacia abajo para verlas allí.'):T('Lleva allí las ventanas que quieras.')
}
// Permiso del cortafuegos: se enseña solo mientras falta y no hay ninguna pantalla conectada.
let wallFail='';
function showWall(x){
 const box=$('wall'),bad=['missing','blocked','strict'].includes(x.wall);
 box.hidden=!bad||!x.url||!!x.pending;if(!bad)wallFail='';
 if(box.hidden)return;
 const title=T(x.wall==='missing'?'Falta un permiso de Windows':'Windows bloquea la conexión');
 const text=wallFail||(x.wall==='strict'?T('Tu cortafuegos rechaza todas las conexiones de esta red.'):x.wall==='blocked'?T('La otra pantalla no podrá abrir la dirección hasta que lo permitas.'):T('Sin él, la otra pantalla no podrá abrir la dirección.'));
 if($('wallTitle').textContent!==title)$('wallTitle').textContent=title;
 if($('wallText').textContent!==text)$('wallText').textContent=text;
 $('wallGo').textContent=x.wall==='strict'?T('Abrir el cortafuegos'):T('Permitir en Windows')
}
$('wallGo').onclick=async()=>{
 $('wallGo').disabled=true;wallFail='';
 try{await call('firewall')}catch(e){wallFail=T(e.message)}
 finally{$('wallGo').disabled=false}
 show(await info())
};
// Chromecast: sustituye al código y al PIN mientras se elige.
let casting=false,castBusy=false;
function showCast(x,face){
 if(face!=='wait')casting=false;
 $('castOpen').hidden=!x.castReady||face!=='wait'||casting;$('castBox').hidden=!casting;
 $('pair').classList.toggle('casting',casting)
}
async function searchCast(){
 if(castBusy)return;castBusy=true;
 $('castList').replaceChildren();$('castMsg').textContent=T('Buscando en tu red…');
 try{
  const list=JSON.parse(await call('castFind'));
  $('castMsg').textContent=list.length?'':T('No se ha encontrado ninguno. Comprueba que está encendido y en la misma red.');
  const again=document.createElement('button');again.className='link';again.textContent=T('Buscar otra vez');again.onclick=searchCast;
  $('castList').replaceChildren(...list.map(d=>{
   const b=document.createElement('button'),name=document.createElement('b'),model=document.createElement('small');
   name.textContent=d.name;model.textContent=d.model===d.name?'':d.model;b.append(name,model);b.onclick=()=>sendCast(d);return b
  }),...list.length?[]:[again]);
  if(casting)$('castList').querySelector('button')?.focus()
 }catch(e){$('castMsg').textContent=T(e.message)}finally{castBusy=false}
}
async function sendCast(d){
 for(const b of $('castList').children)b.disabled=true;
 $('castMsg').textContent=T('Abriendo en {0}…',d.name);
 try{await call('cast',d.id)}catch(e){$('castMsg').textContent=T(e.message)}
 finally{for(const b of $('castList').children)b.disabled=false}
 show(await info())
}
$('castOpen').onclick=async()=>{casting=true;$('castList').replaceChildren();show(await info());searchCast()};
$('castClose').onclick=async()=>{casting=false;await call('cast').catch(()=>{});show(await info());$('castOpen').focus()};
function showPair(x,d){
 const face=x.pending?'ask':x.owner?'on':x.enabled&&x.url?'wait':'idle',live=reported==='En directo',box=$('pair');
 if(box.dataset.face!==face){box.dataset.face=face;if(!matchMedia('(prefers-reduced-motion: reduce)').matches)box.animate?.([{opacity:.45},{opacity:1}],{duration:220,easing:'ease-out'})}
 box.dataset.mood=face==='on'?live?'happy':'look':face==='ask'?'look':'sleep';
 showCast(x,face);showWall(x);
 $('approval').hidden=!x.pending;$('approval').dataset.request=x.pending||'';$('asker').textContent=x.pending?x.owner:'';
 $('revoke').hidden=face!=='on';
 const off=!x.url,[title,text]=face==='wait'?casting?[T('Enviar a un Chromecast'),'']:[T('Conecta tu pantalla'),x.portChanged?T('Usa la dirección nueva'):T('Escanea o abre en el navegador')]
  :face==='on'?live?[T('Tu pantalla está conectada'),where(x,d)]:[reported==='Conexión interrumpida'||reported.startsWith('No se pudo conectar')?T('Conexión interrumpida'):T('Conectando…'),T('La pantalla ya tiene permiso.')]
  :off?[x.portError?T('Puerto no disponible'):T('No hay red local disponible'),T(x.portError||'Conéctate al wifi o Ethernet y pulsa Actualizar.')]
  :x.portChanged?[T('Usa la dirección nueva'),T('Dirección nueva. Ábrela en la pantalla y vuelve a escanear el QR de Deck si lo usas.')]
  :d?[T('Pulsa Compartir'),T('Aquí saldrán el código y el PIN para conectar tu pantalla.')]:[T('Elige una pantalla'),T('Después pulsa Compartir y aquí saldrán el código y el PIN.')];
 const link=x.license.link&&x.url&&!localHost(x.license)?x.license.host+'/'+x.license.link:'';
 const key=JSON.stringify([title,text,x.url,link]);
 if(key!==pairKey){pairKey=key;$('pairTitle').textContent=title;$('pairText').textContent=text;$('address').textContent=x.url||'';$('linkAddress').textContent=link;$('linkAddress').hidden=!link;$('address').hidden=off;$('addressLabel').hidden=off||!!x.portChanged}
 const pin=face==='wait'?x.pin:'';
 if($('pin').textContent!==pin)$('pin').replaceChildren(...[...pin].map(n=>{const b=document.createElement('b');b.textContent=n;return b}));
 $('help').textContent=pin?T('PIN válido {0}',clock(x.expires)):'';
 $('pinTime').firstElementChild.style.transform='scaleX('+Math.min(1,(x.expires||0)/300)+')';
 if(x.qr!==undefined&&$('qr').dataset.url!==(x.url||'')){$('qr').innerHTML=x.qr;$('qr').dataset.url=x.url||''}
}
function show(x){
 const selected=x.devices.find(d=>d.id===x.chosen);
 virtual1080=!!selected?.virtual&&(selected.size||selected).width===1920&&(selected.size||selected).height===1080;
 $('engineState').textContent=!pc?'':nativeSession?.ready?T('En uso en esta sesión.'):$('nativeCapture').checked&&!wantNative()?T('Para usarlo, elige Pantalla nueva y 1080p · 60 fps.'):T('Esta sesión va en modo normal.');
 langBox.disabled=langBusy||!!x.active;
 const place=x.nets.find(n=>n.ip===x.ip);$('navNet').textContent=place?place.name:T('Sin red');$('netAddress').textContent=x.url?(x.license.link&&!localHost(x.license)?x.license.host+'/'+x.license.link:x.url.replace('http://','')):T('Sin red');
$('languageHint').hidden=!x.active;
 $('updates').hidden=!x.updateEnabled||!!x.active;
 updateWeb=!!x.updateWeb;
 const notice=$('newRelease');
 notice.hidden=$('updates').hidden||!x.available;
 if(!notice.hidden&&notice.dataset.version!==x.available){
  notice.dataset.version=x.available;notice.textContent=T('Browscreen {0} disponible',x.available)+(updateWeb?' · '+T('Descargar'):'')
 }
 showPro(x.license);showPort(x);showLink(x.license);
 for(const t of $('tiles').children){t.setAttribute('aria-pressed',String(t.dataset.id===x.chosen));t.disabled=!!x.active}
 if(x.pending&&$('settings').open)$('settings').close();
 showPair(x,selected);showLive();
 for(const k of ['displayList','net','driver','refresh'])$(k).disabled=!!x.active;
 // Las pantallas y redes nuevas salen solas. El botón queda para cuando falta algo.
 $('refresh').hidden=!!x.active||!!x.url&&x.devices.some(d=>d.virtual);
 if(!x.active&&listed&&listed!==inventory(x)&&!listing)loadDevices().catch(e=>report(e.message));
 if(!$('displayList').value||!x.ip)$('go').disabled=true;
 else if(!stream&&!ctx)$('go').disabled=false;
}
let listed='',listing=false;
const inventory=x=>JSON.stringify([x.devices.map(d=>[d.id,d.label,d.virtual,(d.size||d).width,(d.size||d).height]),x.nets.map(n=>[n.ip,n.name])]);
async function loadDevices(){
 if(listing)return;listing=true;
 try{await readDevices()}finally{listing=false}
}
async function readDevices(){
 let x=await info();
 if(!x.active&&!x.nets.some(n=>n.ip===x.ip)&&x.nets.length){await call('network',x.nets[0].ip).catch(()=>{});x=await info()}
 $('displayList').replaceChildren(new Option(T('Selecciona una pantalla'),''));
 for(const d of x.devices)$('displayList').add(new Option((d.virtual?T('Extender · '):T('Duplicar · '))+d.label+'  ('+(d.size||d).width+' × '+(d.size||d).height+')',d.id));
 $('displayList').value=x.chosen;
 $('tiles').replaceChildren(...x.devices.slice().sort((a,b)=>b.virtual-a.virtual).map(d=>{
  const tile=document.createElement('button'),shape=document.createElement('i'),name=document.createElement('b'),detail=document.createElement('span');
  tile.className='tile'+(d.virtual?' virtual':'');tile.dataset.id=d.id;
  name.textContent=d.virtual?T('Pantalla nueva'):d.label;detail.textContent=(d.virtual?T('Extender'):T('Duplicar'))+' · '+(d.size||d).width+'\u00a0×\u00a0'+(d.size||d).height;
  tile.append(shape,name,detail);
  tile.onclick=async()=>{try{await call('source',d.id);keep('screenUse',d.virtual?'extend':'mirror')}catch(e){report(e.message)}$('displayList').value=d.id;show(await info())};
  return tile}));
 listed=inventory(x);dispatchEvent(new Event('tiles'));
 $('net').replaceChildren(...x.nets.map(n=>new Option(n.name+' · '+n.ip,n.ip)));$('net').value=x.ip;
 $('driver').hidden=x.devices.some(d=>d.virtual);
 $('hint').textContent=$('driver').hidden?T('Solo se comparte el monitor elegido y el audio del sistema.'):T('Instala el monitor para extender o elige una pantalla para duplicar.');
 paint(x.mode);show(x);
}
// Al abrir se recupera lo elegido la ultima vez. Compartir siempre lo decide el usuario.
async function prepare(){
 const x=await info(),sound=read('audioMode','both');
 if(!x.active){
  if(sound!==x.mode&&['pc','tv'].includes(sound))await call('mode',sound).catch(()=>{});
  if(read('screenUse')==='mirror'){const d=mainScreen(x);if(d)await call('source',d.id).catch(()=>{})}
 }
 await loadDevices()
}
const mainScreen=x=>x.devices.find(d=>d.primary&&!d.virtual)||x.devices.find(d=>!d.virtual);
$('displayList').onchange=async e=>{if(e.target.value)await call('source',e.target.value);show(await info())};
$('net').onchange=async e=>{try{await call('network',e.target.value)}catch(e){report(e.message)}await loadDevices()};
$('driver').onclick=()=>call('driver').catch(e=>report(e.message));
$('display').onclick=()=>call('display').catch(e=>report(e.message));
$('refresh').onclick=loadDevices;
for(const action of ['allow','deny'])$(action).onclick=async()=>{
 const request=$('approval').dataset.request;
 if(!request)return;
 try{await call(action,request)}catch(e){report(e.message)}
 show(await info())
};
$('revoke').onclick=async()=>{await call('revoke');show(await info())};
prepare().catch(e=>report(e.message));
setInterval(async()=>{const x=await info();show(x);await poll(x.sessionId)},1000);

// Con el panel en segundo plano, la mascota se queda quieta para no redibujar la ventana.
const still=on=>document.documentElement.classList.toggle('still',on);
addEventListener('focus',()=>still(false));addEventListener('blur',()=>still(true));still(!document.hasFocus());

const showTitle=()=>{$('titlebar').textContent=document.title};
new MutationObserver(showTitle).observe(document.querySelector('title'),{childList:true});showTitle();

// Ayuda flotante de los títulos con data-tip. Vive dentro del cajón abierto porque lo de fuera queda inerte.
const tips={
 source:()=>T('«Pantalla nueva» amplía tu escritorio con otro monitor. Las demás repiten lo que se ve en ese monitor.'),
 quality:()=>T('Tamaño y fluidez de la imagen. Si va a tirones, baja a 720p o a 30 fps.'),
 sound:()=>T('Elige si el sonido del PC se oye aquí, en la otra pantalla o en las dos.'),
 delay:()=>T('Atrasa el sonido del receptor para que vaya a la vez que el del PC. Súbelo si el receptor suena antes. Si tu red cambia, Browscreen mantiene lo que has puesto.'),
 address:()=>T('Es la dirección que abres en el navegador de la otra pantalla. No cambia, así que puedes guardarla en favoritos.'),
 pin:()=>T('Demuestra que quien se conecta ve esta pantalla. Al caducar sale otro nuevo.'),
 fps:()=>T('Imágenes enviadas por segundo. Con la pantalla quieta es normal que baje.'),
 ping:()=>T('Lo que tarda un dato en ir a la otra pantalla y volver. Cuanto menos, mejor. Con cable o wifi de 5 GHz suele bajar.'),
 pro:()=>T('Es opcional. Con ella eliges un enlace con tu nombre y gestionas en qué PC la usas.'),
 net:()=>T('La conexión por la que se envía la imagen. Las dos pantallas tienen que estar en la misma.'),
 port:()=>T('El número final de la dirección. Si está ocupado, Browscreen lo cambia automáticamente.'),
 link:()=>T('Lleva a la dirección de este PC dentro de tu red. La imagen no pasa por internet y el PIN se pide igual.'),
 rust:()=>T('Imagen más fluida a cambio de más trabajo para el PC. Funciona con Pantalla nueva a 1080p · 60 fps.'),
 scene:()=>T('Guarda cómo se ve la otra pantalla cuando no la usas. Puedes tener una para cada momento.'),
 desktop:()=>T('Activado, la otra pantalla enseña siempre el escritorio. Apagado, muestra un fondo cuando no hay ventanas.'),
 deck:()=>T('El móvil solo recibe el nombre, el icono y el color de cada botón. Lo que hace se queda en este PC.'),
 hour:()=>T('Cada día, a esa hora, se pone esta escena. Browscreen tiene que estar abierto.'),
 rest:()=>T('Segundos sin usar la otra pantalla antes de que aparezca el fondo.')
};
{
 const tip=$('tip');let timer,owner=null;
 const hide=()=>{clearTimeout(timer);if(!owner)return;owner.removeAttribute('aria-describedby');owner=null;tip.hidePopover()};
 const open=el=>{
  clearTimeout(timer);if(owner===el||!el.isConnected||el.matches(':open'))return;hide();
  const home=el.closest('dialog')||document.body;if(tip.parentNode!==home)home.append(tip);
  owner=el;el.setAttribute('aria-describedby','tipText');$('tipText').textContent=tips[el.dataset.tip]();tip.showPopover();
  const r=el.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight,below=r.bottom+8+h<=innerHeight-8;
  tip.style.left=Math.max(12,Math.min(r.left-14,innerWidth-w-12))+'px';tip.style.top=(below?r.bottom+8:Math.max(36,r.top-8-h))+'px'
 };
 const target=e=>e.target.closest?.('[data-tip]');
 document.addEventListener('pointerover',e=>{
  if(tip.contains(e.target)){clearTimeout(timer);return}
  const el=target(e);clearTimeout(timer);
  if(el)timer=setTimeout(()=>{if(el.matches(':hover'))open(el)},owner?80:350);else if(owner)timer=setTimeout(hide,220)
 });
 document.documentElement.addEventListener('pointerleave',hide);
 document.addEventListener('pointerdown',e=>{if(!tip.contains(e.target))hide()});
 document.addEventListener('focusin',e=>{const el=target(e);if(el&&document.documentElement.classList.contains('keys'))open(el);else if(!tip.contains(e.target))hide()});
 document.addEventListener('scroll',()=>{if(owner)hide()},true);addEventListener('resize',hide);addEventListener('close',hide,true);
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&owner){e.preventDefault();e.stopPropagation();hide()}
  else if(e.key==='Enter'&&e.target.matches?.('[data-tip][tabindex]')){e.preventDefault();$('tipLink').click()}
  else if(e.target.matches?.('select[data-tip]')&&e.key!=='Tab')hide()
 },true);
 $('tipLink').onclick=()=>{const topic=owner?.dataset.tip==='rust'?'turbo':'';hide();call('help',topic).catch(e=>report(e.message))}
}
