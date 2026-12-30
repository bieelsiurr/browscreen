'use strict';
// Con las animaciones puestas: ventanas del mismo tamaño, cierre sin saltos, desplegables suaves, informe, idiomas y retardo. API simulada. Uso: node fluido.cjs
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
process.env.PLAYWRIGHT_BROWSERS_PATH=path.join(__dirname,'engines');
const {chromium}=require('playwright'),panel=path.resolve(__dirname,'../../windows/app/pc.html');
const langs=fs.readFileSync(path.resolve(__dirname,'../../web/public/idiomas/lista.json'),'utf8');
(async()=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage({viewport:{width:1280,height:780}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const screens=[{id:'1',label:'VDD',virtual:true,width:1920,height:1080},{id:'2',label:'Monitor',primary:true,width:1920,height:1080}];
  const state={nets:[{ip:'192.0.2.10',name:'Wi-Fi'}],devices:screens.slice(1),chosen:'2',active:'',ip:'192.0.2.10',port:7123,assigned:7123,url:'http://192.0.2.10:7123',pin:'123456',mode:'both',
   license:{ready:true,signed:true,rights:['link'],link:'ana',code:'',host:'browscreen.app',account:{email:'ana@ejemplo.test',name:'Ana',max:3,devices:[{id:'a',name:'PC de Ana',own:true}]}}};
  await page.route('**/*',r=>{const p=new URL(r.request().url()).pathname;return p==='/'?r.fulfill({path:panel,contentType:'text/html; charset=utf-8'}):r.fulfill({body:p==='/api/info'?JSON.stringify(state):p==='/api/langs'?langs:p==='/api/diagnostics'?'Browscreen':p==='/api/deck'?JSON.stringify({pages:[{cols:2,rows:3,list:[]}],online:true}):''})});
  await page.addInitScript(()=>{localStorage.lang='es';localStorage.welcomeV2='done'});await page.goto('https://panel.invalid/');await page.waitForFunction(()=>tiles.children.length===1);
  const shot=n=>page.screenshot({path:path.join(__dirname,'ui-fluido-'+n+'.png')}),wait=ms=>page.waitForTimeout(ms);
  // Una pantalla nueva sale sola y Actualizar se retira
  assert(await page.isVisible('#refresh'));state.devices=screens;await page.waitForFunction(()=>tiles.children.length===2&&refresh.hidden);
  // Retardo: se escribe, se ajusta a 0-600 y no hay nada automático a la vista
  assert.equal(await page.locator('#auto').count(),0);await page.fill('#ms','135');assert.equal(await page.inputValue('#delay'),'135');await page.press('#ms','ArrowUp');assert.equal(await page.inputValue('#ms'),'145');
  await page.fill('#ms','999');await page.press('#ms','Enter');assert.deepEqual([await page.inputValue('#ms'),await page.evaluate(()=>localStorage.tvDelayMs)],['600','600']);await page.fill('#ms','120');await page.press('#ms','Enter');await wait(350);await shot('panel');
  // El aviso del cortafuegos crece hasta verse entero y se retira solo
  state.wall='missing';await page.waitForFunction(()=>!wall.hidden);await wait(400);assert(await page.evaluate(()=>wall.offsetHeight>80&&getComputedStyle(wall).opacity==='1'));await shot('permiso');state.wall='ok';await page.waitForFunction(()=>wall.hidden&&getComputedStyle(wall).display==='none');
  // Solo se selecciona lo que sirve copiar
  assert.deepEqual(await page.evaluate(()=>['#sourceTitle','#settings h3','#address','#netAddress','#ms'].map(x=>getComputedStyle(document.querySelector(x)).userSelect)),['none','none','all','all','text']);
  // Las tres ventanas miden lo mismo
  const size=async id=>{await wait(450);const b=await page.locator(id).boundingBox();return [b.width,b.height].map(Math.round).join('x')},sizes=[];
  await page.click('#openDeck');sizes.push(await size('dialog[open]'));await shot('botones');await page.keyboard.press('Escape');await wait(450);
  await page.click('#openCustom');sizes.push(await size('dialog[open]'));await shot('personalizar');await page.keyboard.press('Escape');await wait(450);
  await page.click('#openSettings');sizes.push(await size('#settings'));await shot('cuenta');
  assert.equal(new Set(sizes).size,1,sizes.join(' '));
  // Idiomas con bandera y lista corta que se desplaza
  await page.waitForFunction(()=>language.options.length===14);await page.click('#language');await wait(350);await shot('idiomas');
  assert.deepEqual(await page.evaluate(()=>[...language.options].filter(o=>!getComputedStyle(o,'::before').backgroundImage.includes('svg')).map(o=>o.value)),[]);assert(await page.evaluate(()=>getComputedStyle(language,'::picker(select)').maxHeight==='226px'));await page.keyboard.press('Escape');
  // Privacidad: cuatro tarjetas iguales, también al pulsar una
  const same=()=>page.evaluate(()=>new Set([...privacyTiles.children].map(x=>{const r=x.getBoundingClientRect();return Math.round(r.width)+'x'+Math.round(r.height)})).size);
  if(!await page.isVisible('#settings'))await page.click('#openSettings');await page.click('#tabPrivacy');await wait(300);assert.equal(await same(),1);await shot('privacidad');await page.click('#privacyTiles li:nth-child(4)');await wait(350);assert.equal(await same(),1);await shot('privacidad-abierta');
  // Detalles e informe crecen poco a poco al abrir y al cerrar
  const grow=(click,id)=>page.evaluate(([click,id])=>new Promise(done=>{const e=document.getElementById(id),seen=[],t=performance.now();document.querySelector(click).click();(function f(){seen.push(Math.round(e.getBoundingClientRect().height));performance.now()-t<650?requestAnimationFrame(f):done(new Set(seen).size)})()}),[click,id]);
  for(const x of ['abrir','cerrar'])assert(await grow('#privacyMore summary','privacyMore')>5,'detalles '+x);await page.click('#privacyMore summary');await wait(900);await shot('detalles');
  await page.click('#tabHelp');for(const x of ['abrir','cerrar'])assert(await grow('#problem','review')>5,'informe '+x);
  // Se recoge al salir sin escribir y se conserva con algo escrito
  const opened=()=>page.evaluate(()=>!review.hidden);
  await page.click('#problem');await wait(700);assert(await opened());await shot('informe');await page.click('#secHelp h3');assert(!await opened());await page.click('#problem');await wait(400);await page.click('#tabNet');await page.click('#tabHelp');assert(!await opened());
  await page.click('#problem');await page.waitForFunction(()=>!review.hidden);await page.fill('#problemText','Algo');await page.click('#tabNet');await page.click('#tabHelp');assert(await opened());await page.fill('#problemText','');
  // Al cerrar, Ajustes se desvanece sin recolocar nada por dentro
  const widths=await page.evaluate(()=>new Promise(done=>{const seen=[],t=performance.now();closeSettings.click();(function f(){if(setBody.offsetWidth)seen.push(setBody.offsetWidth+'x'+setBody.offsetHeight);performance.now()-t<600?requestAnimationFrame(f):done([...new Set(seen)])})()}));
  assert.equal(widths.length,1,'salta al cerrar: '+widths);await wait(400);assert(!await opened());
  assert.deepEqual(errors,[]);console.log('PASS fluido, ventanas de '+sizes[0])
 }finally{await browser.close()}
})().catch(e=>{console.error('FAIL',e);process.exitCode=1});
