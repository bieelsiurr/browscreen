// Comportamiento del receptor con servidor real y WebRTC simulado. Casos en serie, cada uno con su servidor. Uso: node receiver-ui.cjs [texto del caso]
const path=require('path'),assert=require('assert/strict');
process.env.PLAYWRIGHT_BROWSERS_PATH=path.join(__dirname,'engines');
const pw=require('playwright'),{launch}=require('../../windows/app/server');
const fake=()=>{
 window.RTCSessionDescription=function(d){return d};
 window.RTCPeerConnection=class{
  constructor(){window.peer=this;this.iceConnectionState='new';this.iceGatheringState='new'}
  async setRemoteDescription(){const k=document.createElement('canvas');k.width=1280;k.height=720;const g=k.getContext('2d');let n=0;
   setInterval(()=>{const a=g.createLinearGradient(0,0,1280,720);a.addColorStop(0,'#174d63');a.addColorStop(1,'#7a5ba6');g.fillStyle=a;g.fillRect(0,0,1280,720);g.fillStyle='#fff';g.fillRect(100+n++%900,300,160,90)},40);
   if(!window.noVideo)this.ontrack({streams:[k.captureStream(25)],receiver:{}})}
  async createAnswer(){return {type:'answer',sdp:'v=0'}}async setLocalDescription(d){this.localDescription=d}close(){}
  ice(s){this.iceConnectionState=s;if(this.oniceconnectionstatechange)this.oniceconnectionstatechange()}
 }};
(async()=>{
 const browser=await pw.chromium.launch({headless:true}),fails=[];
 async function run(name,fn,opt={}){
  if(process.argv[2]&&!name.includes(process.argv[2]))return;
  const hub=await launch('127.0.0.1',{port:0});if(!opt.off)hub.start();
  const context=await browser.newContext(Object.assign({viewport:{width:1920,height:1080}},opt.context)),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.addInitScript(fake);await page.goto(hub.url);await page.waitForSelector('#pad button');
   const h={hub,page,shot:async n=>{await page.waitForTimeout(400);await page.screenshot({path:path.join(__dirname,'ui-'+n+'.png')})},
    title:t=>page.waitForFunction(t=>!document.getElementById('state').hidden&&document.getElementById('headline').textContent===t,t,{timeout:14000}),
    pin:()=>page.keyboard.type(hub.info().pin),
    async live(){await h.pin();await h.title('¡Solicitud enviada!');hub.decide(hub.info().pending,true);
     for(let i=0;i<60&&!hub.get('ready');i++)await page.waitForTimeout(50);
     hub.offer(JSON.stringify({id:hub.get('ready'),nonce:'n',desc:{type:'offer',sdp:'v=0'}}));
     await page.waitForFunction(()=>document.getElementById('link').hidden,null,{timeout:9000});
     for(let i=0;i<60&&!hub.get('answer');i++)await page.waitForTimeout(50);assert(hub.get('answer'));await page.evaluate(()=>peer.ice('connected'))}};
   await fn(h);assert.deepEqual(errors,[]);console.log('PASS',name)
  }catch(e){fails.push(name);console.log('FAIL',name,e.message.slice(0,500))}
  finally{await context.close();hub.close()}
 }
 for(const lang of ['es','en']){
  const hub=await launch('127.0.0.1',{port:0,lang:()=>lang});
  try{
   for(const enabled of [true,false]){
    const page=await browser.newPage({javaScriptEnabled:enabled});
    await page.addInitScript(()=>{window.RTCPeerConnection=undefined});
    await page.goto(hub.url);
    if(enabled){
     assert.equal(await page.textContent('#headline'),lang==='es'?'Navegador no compatible':'Browser not supported');
     assert.match(await page.innerText('#error'),/WebRTC/);
     assert.equal(await page.isVisible('#entry'),false);
     assert.equal(await page.isVisible('#bootError'),false);
    }else assert.equal(await page.isVisible('#bootError'),true);
    await page.close();
   }
   console.log('PASS sin WebRTC y sin JavaScript',lang);
  }finally{hub.close()}
 }
 const inline=page=>page.waitForSelector('#lead.bad');
 for(const test of [
  ()=>run('sexto digito envia solo; OK de mas no cancela; flecha y OK cancelan',async({hub,page,pin,title,shot})=>{
   const old=hub.info().pin;await pin();await title('¡Solicitud enviada!');await shot('espera');
   await page.keyboard.press('Enter');await page.waitForTimeout(1200);assert(hub.info().pending);
   await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');
   await page.waitForSelector('#entry:not([hidden])');await page.waitForTimeout(300);assert(!hub.info().owner);assert.notEqual(hub.info().pin,old);
   await pin();await title('¡Solicitud enviada!');
  }),
  ()=>run('la tecla elegida va sin borde y se apaga a los dos segundos',async({page})=>{
   const look=()=>page.evaluate(()=>{const s=getComputedStyle(document.activeElement);return [s.backgroundColor,s.boxShadow,s.outlineStyle,s.borderTopWidth]});
   const on=['rgb(162, 232, 200)','none','none','0px'],off=['rgb(37, 41, 43)','none','none','0px'];
   await page.keyboard.press('ArrowRight');await page.waitForTimeout(300);assert.deepEqual(await look(),on);
   await page.waitForTimeout(2200);assert.deepEqual(await look(),off);
   await page.keyboard.press('ArrowRight');await page.waitForTimeout(300);assert.deepEqual(await look(),on);assert.equal(await page.evaluate(()=>document.activeElement.textContent),'3');
  }),
  ()=>run('PIN malo avisa en el teclado y deja reintentar',async({hub,page,pin,title,shot})=>{
   await page.keyboard.type(hub.info().pin==='111111'?'222222':'111111');await page.keyboard.press('Enter');await inline(page);
   await page.keyboard.press('Enter');assert.equal(await page.inputValue('#link input'),'');await shot('pin-malo');
   await page.keyboard.type('12');assert.equal(await page.locator('#lead.bad').count(),0);await shot('dos-digitos');
   await page.keyboard.press('Backspace');await page.keyboard.press('Backspace');await pin();await title('¡Solicitud enviada!');
  }),
  ()=>run('emisor sin compartir',async({page})=>{await page.keyboard.type('123456');await inline(page);assert.match(await page.textContent('#lead'),/Pulsa Compartir/)},{off:true}),
  ()=>run('emisor apagado',async({hub,page,title})=>{await page.route('**/tv/pair',r=>r.abort());await page.keyboard.type('123456');await title('Sin respuesta del emisor')}),
  ()=>run('directo: barra, flechas, Atras y desconexion',async({hub,page,live,title,shot})=>{
   await live();
   // Canal Android con muestras inventadas. Ningún acceso al sonido del equipo.
   assert.deepEqual(await page.evaluate(()=>{
    const times=[],samples=[];
    window.AudioContext=class{
     constructor(){this.currentTime=1;this.state='running'}
     createBuffer(){const data=new Float32Array(480);samples.push(data);return {getChannelData:()=>data}}
     createBufferSource(){return {connect(){},start(t){times.push(t)}}}
     close(){return Promise.resolve()}
    };
    const channel={label:'browscreen-pcm-48'};
    peer.ondatachannel({channel});
    channel.onmessage({data:new ArrayBuffer(4)});
    const frame=new Int16Array(480);frame[0]=-16384;
    for(let i=0;i<100;i++)channel.onmessage({data:frame.buffer});
    const result=[samples[0][0],times.length>1&&times.length<16,Math.round((times[1]-times[0])*1000)];
    channel.onclose();return result.concat(pcm===null&&audioContext===null)
   }),[-0.5,true,10,true]);
   await page.keyboard.press('ArrowRight');await shot('directo');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'full');
   await page.keyboard.press('ArrowRight');assert.equal(await page.evaluate(()=>document.activeElement.id),'leave');
   await page.keyboard.press('Backspace');assert(await page.isHidden('#controls'));
   await page.keyboard.press('ArrowLeft');await page.waitForTimeout(4600);assert(await page.isHidden('#controls'));
   await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');await page.keyboard.press('Enter');
   await title('Desconectado');await page.waitForTimeout(200);assert(!hub.info().owner);await shot('desconectado');
  }),
  ()=>run('corte breve se recupera; corte largo libera el emisor',async({hub,page,live,title,shot})=>{
   await live();await page.evaluate(()=>peer.ice('disconnected'));assert(await page.isVisible('#weak'));await shot('corte');
   await page.waitForTimeout(3000);await page.evaluate(()=>peer.ice('connected'));assert(await page.isHidden('#weak'));
   await page.waitForTimeout(6000);assert(hub.info().owner);assert(await page.isHidden('#link'));
   await page.evaluate(()=>peer.ice('disconnected'));await title('Conexión perdida');await page.waitForTimeout(200);assert(!hub.info().owner);await shot('perdida');
  }),
  ()=>run('fallo de red puntual en el estado no corta; revocar si',async({hub,page,live,title})=>{
   await live();await page.route('**/tv/status',r=>r.abort());await page.waitForTimeout(4500);assert(await page.isHidden('#link'));
   await page.unroute('**/tv/status');await page.waitForTimeout(2500);assert(hub.info().owner);hub.renew();await title('Transmisión finalizada');
  }),
  ()=>run('sin video tras aceptar pasa a directo',async({page,live})=>{await page.evaluate(()=>{window.noVideo=true});await live()}),
  ()=>run('movil: cabe todo y sin tecla marcada',async({page,pin,title,shot,hub})=>{
   for(const [width,height] of [[320,568],[568,320],[360,640],[844,390],[390,844],[768,1024],[1280,720],[960,540]]){
    await page.setViewportSize({width,height});await page.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[width,height]);await page.waitForTimeout(250);
    const bad=await page.evaluate(()=>{const r=x=>x.getBoundingClientRect(),all=[...document.querySelectorAll('#entry h1,#lead,#dots i,#pad button,#powered')].filter(x=>x.offsetParent);
     const out=all.filter(x=>r(x).top<0||r(x).left<0||r(x).bottom>innerHeight+1||r(x).right>innerWidth+1).map(x=>x.id||x.tagName);
     if(r(document.getElementById('powered')).top<r(document.getElementById('pad')).bottom)out.push('pie encima');if(document.querySelector('#link img'))out.push('logo');return out});
    assert.deepEqual(bad,[],width+'x'+height);
    if(width===390)await shot('movil');if(width===568)await shot('bajo');
   }
   await page.setViewportSize({width:390,height:844});
   for(const d of hub.info().pin)await page.tap('#pad button[aria-label="'+d+'"]');
   await title('¡Solicitud enviada!');await shot('movil-espera');
  },{context:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}}),
  ()=>run('la solicitud caduca',async({title,pin,page})=>{await pin();await title('¡Solicitud enviada!');await page.waitForFunction(()=>document.getElementById('headline').textContent==='Nadie ha respondido',null,{timeout:36000})}),
 ])await test();
 await browser.close();console.log(fails.length?'FALLOS '+fails.length:'TODO PASS');process.exit(fails.length?1:0)
})();
