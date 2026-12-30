// Uso: node e2e.cjs [bloqueo]. Emulador real -> receptor real en Chromium. Requisitos: emulador arrancado y APK instalada (ver README.md).
// La señalización entra por adb; el video sale del emulador hacia este PC por su NAT.
const {execFileSync,spawn}=require('child_process'),http=require('http'),path=require('path'),assert=require('assert/strict');
const BT=path.join(__dirname,'../browser-test');process.env.PLAYWRIGHT_BROWSERS_PATH=path.join(BT,'engines');
const pw=require(path.join(BT,'node_modules/playwright')),ADB=path.join(__dirname,'sdk/platform-tools/adb.exe'),PKG='app.browscreen.android.prototype';
const adb=(...a)=>execFileSync(ADB,a,{encoding:'utf8',maxBuffer:1e8}),sh=(...a)=>adb('shell',...a),wait=ms=>new Promise(r=>setTimeout(r,ms));
const dump=()=>{for(let i=0;i<4;i++){try{sh('uiautomator','dump','/sdcard/u.xml');return adb('exec-out','cat','/sdcard/u.xml')}catch(e){}}throw Error('uiautomator')};
const nodes=x=>[...x.matchAll(/<node [^>]*?text="([^"]*)"[^>]*?content-desc="([^"]*)"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/g)].map(m=>({text:m[1],desc:m[2],x:(+m[3]+ +m[5])/2|0,y:(+m[4]+ +m[6])/2|0}));
async function find(re,ms=15000){const end=Date.now()+ms;let all;do{all=nodes(dump());const n=all.find(n=>re.test(n.text)||n.desc&&re.test(n.desc));if(n)return n;await wait(300)}while(Date.now()<end);throw Error('no aparece '+re+' en '+all.map(n=>n.text).filter(Boolean).join(' | '))}
const tap=async(re,ms)=>{const n=await find(re,ms);sh('input','tap',n.x,n.y);await wait(500);return n};
const png=(name)=>require('fs').writeFileSync(path.join(__dirname,'e2e-'+name+'.png'),execFileSync(ADB,['exec-out','screencap','-p'],{maxBuffer:1e8}));
let browser,proxy;
(async()=>{
 const step=t=>console.log('PASS',t);
 const AUDIO='android.permission.RECORD_AUDIO';
 try{sh('pm','revoke',PKG,AUDIO);sh('pm','clear-permission-flags',PKG,AUDIO,'user-set','user-fixed')}catch(e){}
 sh('cmd','statusbar','collapse');sh('input','keyevent','BACK');sh('input','keyevent','HOME');sh('am','force-stop',PKG);sh('pm','grant',PKG,'android.permission.POST_NOTIFICATIONS');sh('settings','put','system','accelerometer_rotation','0');sh('settings','put','system','user_rotation','0');adb('logcat','-c');
 // Primero en ingles y despues en espanol, que es el idioma del resto de la prueba.
 for(const [l,re] of [['en-US',/^Share screen$/],['es-ES',/^Compartir pantalla$/]]){sh('cmd','locale','set-app-locales',PKG,'--locales',l);sh('am','force-stop',PKG);sh('am','start','-n',PKG+'/app.browscreen.android.MainActivity');await find(re);if(l==='en-US'){assert(!/Tu móvil|Abre una/.test(dump()));png('ingles')}}step('idioma del movil');
 if(process.argv[2]!=='bloqueo'){
 png('inicio');
 // Sonido: al negar el permiso se puede seguir compartiendo, y se vuelve a ofrecer.
 await tap(/^Sonido interno/);await tap(/^Compartir pantalla$/);await tap(/^(don.t allow|no permitir)$/i);
 await tap(/^(cancel|cancelar)$/i);await find(/No se ha compartido nada/);step('sin permiso de audio sigue ofreciendo compartir');
 await tap(/^Sonido interno/);await tap(/^Compartir pantalla$/);await tap(/^(while using the app|mientras se usa la aplicaci.n|only this time|solo esta vez)$/i);await wait(1200);
 // El dialogo del sistema ofrece una app o la pantalla entera.
 const all=nodes(dump());const pick=all.find(n=>/one app|una app/i.test(n.text));if(pick){sh('input','tap',pick.x,pick.y);await wait(700);await tap(/entire screen|pantalla completa|toda la pantalla/i)}
 png('permiso');await tap(/^(share screen|start|start now|share|compartir pantalla|iniciar|empezar)$/i);
 const url=(await find(/^\d+\.\d+\.\d+\.\d+:\d+$/)).text,pin=(await find(/^\d{6}$/)).text;png('pin');step('permiso, direccion y PIN');
 const [ip,port]=url.split(':');
 // El servidor solo escucha en la IP de la wifi del emulador: cada peticion entra por nc dentro del propio emulador.
 proxy=http.createServer(async(q,s)=>{
  const body=[];for await(const x of q)body.push(x);const data=Buffer.concat(body),h={...q.headers,host:url,'content-length':data.length};if(h.origin)h.origin='http://'+url;
  const nc=spawn(ADB,['shell','-T','nc '+ip+' '+port+' | base64 -w 0']),out=[];nc.on('error',()=>s.destroy());nc.stdin.on('error',()=>{});nc.stdout.on('data',x=>out.push(x));
  nc.on('close',()=>{const all=Buffer.from(Buffer.concat(out).toString(),'base64');if(all.length)s.socket.write(all);s.socket.end()});
  nc.stdin.write(q.method+' '+q.url+' HTTP/1.1\r\n'+Object.entries(h).map(([k,v])=>k+': '+v+'\r\n').join('')+'\r\n');nc.stdin.write(data)
 }).listen(0,'127.0.0.1');
 await new Promise(r=>proxy.on('listening',r));
 browser=await pw.chromium.launch({headless:true,args:['--disable-features=WebRtcHideLocalIpsWithMdns']});
 const page=await browser.newPage({viewport:{width:1280,height:720}});page.on('pageerror',e=>console.log('pagina',e.message));
 await page.goto('http://127.0.0.1:'+proxy.address().port);await page.keyboard.type(pin);
 await page.waitForFunction(()=>document.getElementById('headline').textContent==='¡Solicitud enviada!',null,{timeout:8000});await find(/^Aceptar$/);png('solicitud');await tap(/^Aceptar$/);
 await page.waitForFunction(()=>v.videoWidth>0&&v.currentTime>.5&&form.hidden,null,{timeout:20000}).catch(async e=>{console.log(await page.evaluate(()=>[headline.textContent,err.textContent,c&&c.iceConnectionState,v.videoWidth,c&&c.remoteDescription&&c.remoteDescription.sdp.split('\r\n').filter(l=>/candidate/.test(l)).length]));throw e});step('imagen en el receptor');
 await find(/^En directo$/);png('directo');
 // Tono inventado de 600 Hz en otra app del emulador. Arrancado con -no-audio, no suena en este PC.
 const heard=ms=>page.evaluate(async ms=>{let n=0,peak=0,cross=0,last=0;const old=pcm.onmessage;pcm.onmessage=e=>{for(const x of new Int16Array(e.data)){peak=Math.max(peak,Math.abs(x));if(last<0&&x>0)cross++;if(x)last=x}n++;old(e)};await new Promise(r=>setTimeout(r,ms));pcm.onmessage=old;return {paquetes:Math.round(n*1000/ms),pico:peak,hz:Math.round(cross*100/n),suena:Date.now()-lastAudio<500}},ms);
 await page.waitForFunction(()=>pcm&&lastAudio>0,null,{timeout:8000});step('canal de sonido abierto');
 adb('install','-r',require('./tono.cjs')());sh('am','start','-n','app.browscreen.tono/.Tono');await wait(1500);
 {const x=await heard(2000);console.log(JSON.stringify(x));assert(x.paquetes>70&&x.pico>1000&&x.suena&&Math.abs(x.hz-600)<40);step('el sonido de otra app llega al receptor')}
 sh('am','force-stop','app.browscreen.tono');await wait(1500);assert((await heard(1000)).pico<50);sh('am','start','-n',PKG+'/app.browscreen.android.MainActivity');await wait(1000);
 const stats=()=>page.evaluate(async()=>{const s=[...(await c.getStats()).values()],d=s.find(x=>x.type==='inbound-rtp'&&x.kind==='video'),k=s.find(x=>x.id===d.codecId);return {t:performance.now(),f:d.framesDecoded,w:v.videoWidth,h:v.videoHeight,codec:k&&k.mimeType,lost:d.packetsLost}});
 // Imagen no negra
 const light=()=>page.evaluate(()=>{const k=document.createElement('canvas');k.width=32;k.height=32;const g=k.getContext('2d');g.drawImage(v,0,0,32,32);return Math.max(...g.getImageData(0,0,32,32).data.filter((x,i)=>i%4!==3))});
 assert(await light()>60);
 const a=await stats();await wait(3000);const b=await stats();assert(b.f>a.f,'pantalla quieta sin cuadros');step('pantalla quieta sigue viva '+((b.f-a.f)/3).toFixed(1)+' cuadros/s');
 sh('input','keyevent','HOME');await wait(500);const m=await stats();for(let i=0;i<6;i++){sh('input','swipe','540','1700','540','500','250');sh('input','swipe','540','500','540','1700','250')}const n=await stats();
 console.log(JSON.stringify({w:n.w,h:n.h,codec:n.codec,fps:+((n.f-m.f)*1000/(n.t-m.t)).toFixed(1),perdidos:n.lost}));assert(n.h>n.w);await page.screenshot({path:path.join(__dirname,'e2e-receptor.png')});step('movimiento fuera de la app');
 sh('am','start','-a','android.settings.SETTINGS');sh('settings','put','system','user_rotation','1');
 await page.waitForFunction(()=>v.videoWidth>v.videoHeight,null,{timeout:12000});await wait(500);assert(await light()>60);await page.screenshot({path:path.join(__dirname,'e2e-giro.png')});step('giro sin cortar '+JSON.stringify(await stats()));
 sh('settings','put','system','user_rotation','0');await page.waitForFunction(()=>v.videoWidth<v.videoHeight,null,{timeout:12000});step('vuelta a vertical');
 // Salida del receptor y nueva vinculacion aceptada desde el aviso, con otra app delante
 await page.evaluate(()=>document.getElementById('leave').click());await page.waitForFunction(()=>headline.textContent==='Desconectado');
 sh('am','start','-n',PKG+'/app.browscreen.android.MainActivity');const next=(await find(/^\d{6}$/)).text;assert.notEqual(next,pin);sh('input','keyevent','HOME');await wait(800);
 await page.keyboard.press('Enter');await wait(500);await page.keyboard.type(next);await page.waitForFunction(()=>headline.textContent==='¡Solicitud enviada!');await wait(900);png('aviso');sh('cmd','statusbar','expand-notifications');await wait(700);
 // Android pliega el aviso si hay otro encima: se despliega como lo haria una persona.
 {const all=nodes(dump()),title=all.find(n=>n.text==='Una pantalla quiere conectarse');if(title&&!all.some(n=>/^aceptar$/i.test(n.text))){console.log('aviso plegado');sh('input','tap',990,title.y+28);await wait(700)}}
 await tap(/^(Aceptar|ACEPTAR)$/,8000);
 await page.waitForFunction(()=>v.videoWidth>0&&v.currentTime>.5&&form.hidden,null,{timeout:20000});await page.waitForFunction(()=>pcm&&lastAudio>0,null,{timeout:8000});step('segunda vinculacion desde el aviso, con sonido');
 // Detener desde el movil
 sh('cmd','statusbar','collapse');await wait(500);
 sh('am','start','-n',PKG+'/app.browscreen.android.MainActivity');await tap(/^Detener$/);await find(/^Compartir pantalla$/);
 await page.waitForFunction(()=>!form.hidden&&!state.hidden,null,{timeout:14000});assert.equal(await page.evaluate(()=>headline.textContent),'Transmisión finalizada');step('detener avisa al receptor');
 }
 // Bloqueo con PIN de pantalla
 sh('locksettings','set-pin','1234');
 await tap(/^Compartir pantalla$/);await wait(1500);await tap(/one app|una app/i);await wait(900);await tap(/entire screen|toda la pantalla/i);await wait(900);await tap(/^(share screen|start|start now|share|compartir pantalla|iniciar|empezar)$/i);await find(/^\d{6}$/);
 sh('input','keyevent','SLEEP');await wait(2500);sh('input','keyevent','WAKEUP');await wait(600);sh('wm','dismiss-keyguard');await wait(900);sh('input','text','1234');sh('input','keyevent','ENTER');await wait(1200);sh('locksettings','clear','--old','1234');sh('am','start','-n',PKG+'/app.browscreen.android.MainActivity');
 const after=await find(/^(Detener|Compartir pantalla)$/);assert.equal(after.text,'Compartir pantalla');await find(/Android ha detenido la captura/);png('bloqueo');step('bloquear corta y la app lo explica');
 // Perder la wifi termina la sesión y lo explica. adb no pasa por esa red.
 await tap(/^Compartir pantalla$/);await wait(1500);await tap(/one app|una app/i);await wait(900);await tap(/entire screen|toda la pantalla/i);await wait(900);await tap(/^(share screen|start|start now|share|compartir pantalla|iniciar|empezar)$/i);await find(/^\d{6}$/);sh('svc','wifi','disable');
 try{await find(/Se ha perdido la wifi/,30000);await find(/^Compartir pantalla$/)}finally{sh('svc','wifi','enable')}step('perder la wifi termina y lo explica');
 const crash=adb('logcat','-d','-b','crash');assert(!crash.includes(PKG),crash.slice(0,1500));step('sin cierres inesperados');console.log('TODO PASS')
})().catch(e=>{console.error('FAIL',e.stack);try{png('fallo');console.log(adb('logcat','-d','-s','Browscreen','AndroidRuntime').slice(-2500))}catch(x){}process.exitCode=1}).finally(async()=>{if(browser)await browser.close();if(proxy){proxy.close();proxy.closeAllConnections()}});
