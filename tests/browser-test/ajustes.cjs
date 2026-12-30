'use strict';
// Ajustes por secciones: capturas, teclado, dos tamaños y que nada se salga. API simulada, sin red. Uso: node ajustes.cjs
const path=require('node:path'),assert=require('node:assert/strict');
process.env.PLAYWRIGHT_BROWSERS_PATH=path.join(__dirname,'engines');
const {chromium}=require('playwright'),panel=path.resolve(__dirname,'../../windows/app/pc.html');
const names=['Account','Speed','Net','Privacy','Help'];
(async()=>{
 const browser=await chromium.launch();
 try{
  for(const [width,height] of [[1280,780],[900,620],[450,400]]){
   const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
   const state={nets:[{ip:'192.0.2.10',name:'Wi-Fi'}],devices:[],chosen:'',active:'',ip:'192.0.2.10',port:7123,assigned:7123,url:'http://192.0.2.10:7123',pin:'123456',mode:'both',updateEnabled:true,license:{ready:true,rights:[],link:'',code:'',host:'browscreen.app'}};
   await page.route('**/*',r=>{const u=new URL(r.request().url());return u.pathname==='/'?r.fulfill({path:panel,contentType:'text/html; charset=utf-8'}):r.fulfill({body:u.pathname==='/api/info'?JSON.stringify(state):''})});
   await page.addInitScript(()=>{localStorage.lang='es';localStorage.welcomeV2='done'});await page.goto('https://panel.invalid/');await page.waitForFunction(()=>netAddress.textContent==='192.0.2.10:7123');
   await page.click('#openSettings');
   const check=async tag=>{
    await page.waitForTimeout(350);
    const bad=await page.evaluate(()=>{const b=document.getElementById('setBody'),box=b.getBoundingClientRect();return [document.querySelectorAll('#setBody>section:not([hidden])').length!==1&&'secciones',b.scrollWidth>b.clientWidth&&'desborda',...[...b.querySelectorAll('button,input,select,p,strong,h3,h4')].filter(e=>e.offsetParent&&!e.closest('.hush')&&(r=>r.right>box.right+1||r.left<box.left-1)(e.getBoundingClientRect())).map(e=>e.id||e.textContent.slice(0,30))].filter(Boolean)});
    assert.deepEqual(bad,[],tag+' '+width);await page.screenshot({path:path.join(__dirname,'ui-ajustes-'+tag+'-'+width+'.png')})
   };
   for(const n of names){await page.click('#tab'+n);await check(n)}
   // Privacidad: cada tarjeta se abre con el ratón o el teclado, solo una a la vez, y no se selecciona el texto
   await page.click('#tabPrivacy');const open=()=>page.evaluate(()=>[...document.querySelectorAll('#privacyTiles [aria-expanded=true]')].map(x=>x.getAttribute('aria-controls')).join());
   assert.equal(await open(),'');assert(!await page.isVisible('#ask0'));await page.click('#privacyTiles li:nth-child(1) strong');assert.equal(await open(),'ask0');assert(await page.isVisible('#ask0'));
   await page.focus('#privacyTiles li:nth-child(3) button');await page.keyboard.press('Enter');assert.equal(await open(),'ask2');await check('Privacidad-abierta');
   assert.deepEqual(await page.evaluate(()=>['li','.more'].map(x=>getComputedStyle(document.querySelector('#privacyTiles '+x)).userSelect)),['none','none']);await page.click('#ask2');assert.equal(await open(),'');
   await page.click('#tabHelp');await page.click('#problem');await page.waitForFunction(()=>!review.hidden);await page.fill('#problemText','Se corta el sonido');await check('Campos');
   assert.deepEqual(await page.evaluate(()=>{const s=getComputedStyle(problemMail);return [s.backgroundColor,s.borderRadius,s.outlineWidth]}),['rgb(14, 19, 18)','12px','1px']);await page.click('#problem');
   // Con el teclado, las flechas cambian de sección y dan la vuelta
   await page.focus('#tabHelp');await page.keyboard.press('ArrowDown');assert.equal(await page.evaluate(()=>document.activeElement.id),'tabAccount');assert(await page.isVisible('#secAccount'));
   await page.keyboard.press('End');assert(await page.isVisible('#secHelp'));
   // Se recuerda la última al volver a abrir
   await page.click('#closeSettings');await page.click('#openSettings');assert(await page.isVisible('#secHelp'));
   await page.click('#tabSpeed');await page.click('#modeTurbo');assert.deepEqual(await page.evaluate(()=>[localStorage.nativeEngine,modeTurbo.getAttribute('aria-pressed'),modeCalm.getAttribute('aria-pressed'),navSpeed.textContent]),['on','true','false','Modo Turbo']);
   await page.click('#modeTurbo');assert.equal(await page.evaluate(()=>localStorage.nativeEngine),'on','pulsar la elegida no la quita');
   Object.assign(state.license,{signed:true,rights:['link'],link:'ana',account:{email:'ana@ejemplo.test',name:'Ana',max:3,devices:[{id:'a',name:'PC de Ana',own:true},{id:'b',name:'Portátil'}]}});
   await page.waitForFunction(()=>!accountMore.hidden);await page.click('#tabAccount');await check('Cuenta-dentro');await page.click('#tabNet');await check('Conexion-enlace');assert.equal(await page.textContent('#netAddress'),'browscreen.app/ana');
   assert.deepEqual(errors,[]);await page.close();console.log('PASS ajustes '+width+' x '+height)
  }
 }finally{await browser.close()}
})().catch(e=>{console.error('FAIL',e);process.exitCode=1});
