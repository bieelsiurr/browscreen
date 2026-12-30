'use strict';
// Página de botones del móvil en Chromium, WebKit y Firefox: vincular, pulsar, páginas, idioma, corte y accesibilidad. No envía teclas.
const path=require('node:path'),assert=require('node:assert/strict');
process.env.PLAYWRIGHT_BROWSERS_PATH=path.join(__dirname,'engines');
const pw=require('playwright'),src=path.resolve(__dirname,'../../windows/app');
const {launch}=require(src+'/server'),{create}=require(src+'/deck'),axe=path.resolve(__dirname,'../../web/node_modules/axe-core/axe.min.js');
const wait=async(f,why)=>{for(let i=0;i<60;i++){if(await f())return;await new Promise(r=>setTimeout(r,100))}throw Error(why)};
(async()=>{
 const names=['chromium','webkit','firefox'];
 // Un navegador cada vez para limitar la carga del equipo.
 for(const name of names){
  const browser=await pw[name].launch();let lang='es',ran=[],fail=false,held=[];
  let obs=null;const deck=create({obsStatus:()=>obs,lang:()=>lang,run:async b=>{if(fail)throw Error('x');ran.push(b.id)},hold:async b=>{held.push('+'+b.id);return ()=>held.push('-'+b.id)}});
  let hub=await launch('127.0.0.1',{port:0,lang:()=>lang,deck:m=>deck.handle(m)});const port=hub.port;
  try{
   const page=await browser.newPage({viewport:{width:390,height:760},...(name!=='firefox'&&{hasTouch:true})}),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(hub.url+'/botones');await wait(async()=>/Escanea/.test(await page.innerText('#title')),'sin código');
   const {key}=await deck.command({do:'pair'});await page.goto('about:blank');await page.goto(hub.url+'/botones#'+key);
   await wait(async()=>/Permítelo/.test(await page.innerText('#title')),'solicitud');assert(!page.url().includes(key),'la clave no queda en la dirección');
   let x=await deck.command({do:'get'});x=await deck.command({do:'answer',id:x.asking.id,allow:true});
   await page.locator('.sheet.here button').first().waitFor();assert.equal(await page.locator('.sheet.here button').count(),6);
   await page.locator('.sheet.here button').first().click();await wait(()=>ran.length===1,'pulsar');assert.equal(ran[0],x.pages[0].list[0].id);
   // Dos toques seguidos llegan los dos y en orden
   await page.evaluate(()=>{const b=document.querySelectorAll('.sheet.here button');b[1].click();b[2].click()});await wait(()=>ran.length===3,'dos toques');assert.deepEqual(ran.slice(1),[x.pages[0].list[1].id,x.pages[0].list[2].id]);
   fail=true;await page.locator('.sheet.here button').first().click();await page.locator('.sheet.here button.bad').waitFor();fail=false;
   if(name==='chromium')await page.screenshot({path:path.join(__dirname,'ui-botones-movil.png')});
   const original=x.pages[0],studio={...original.list[0],kind:'obs',action:'scene',target:'Private scene'};
   await deck.command({do:'save',pages:[{...original,list:[studio,...original.list.slice(1)]}]});
   const first=page.locator('.sheet.here button').first();
   await wait(async()=>await first.getAttribute('aria-disabled')==='true','OBS sin conexión');
   obs=true;await wait(async()=>await first.getAttribute('aria-pressed')==='true','OBS activo');
   obs=false;await wait(async()=>await first.getAttribute('aria-pressed')==='false','OBS inactivo');
   assert(!await page.evaluate(()=>JSON.stringify(data).includes('Private scene')));
   // Segunda página, con un nombre que parece HTML
   await deck.command({do:'save',pages:[x.pages[0],{cols:1,rows:2,list:[{...x.pages[0].list[0],id:'c'.repeat(12),name:'<img src=x>'},null]}]});
   await page.locator('#tabs button').nth(1).waitFor();
   // Mantener: baja al tocar, sube al soltar y se corta sola a su tiempo
   const at=async i=>{const b=await page.locator('.sheet.here button').nth(i).boundingBox();return [b.x+b.width/2,b.y+b.height/2]},up=x.pages[0].list[5].id,mouse=page.mouse;
   await mouse.move(...await at(5));await mouse.down();await wait(()=>held.length===1,'mantener');await page.waitForTimeout(1500);assert.deepEqual(held,['+'+up]);if(name==='chromium')await page.screenshot({path:path.join(__dirname,'ui-botones-mantener.png')});
   await mouse.up();await wait(()=>held.length===2,'soltar');assert.equal(held[1],'-'+up);const before=ran.length;await page.waitForTimeout(300);assert.equal(ran.length,before,'soltar no pulsa otra vez');
   await deck.command({do:'save',pages:[{cols:3,rows:2,list:x.pages[0].list.map(b=>b.id===up?{...b,hold:1}:b).reverse()},{cols:1,rows:2,list:[{...x.pages[0].list[0],id:'c'.repeat(12),name:'<img src=x>'},null]}]});
   await wait(()=>page.evaluate(id=>document.querySelector('.sheet.here').firstChild.id==='b'+id&&getComputedStyle(document.querySelector('.sheet.here')).gridTemplateColumns.split(' ').length===3,up),'cuadrícula y orden nuevos');await page.waitForTimeout(400);
   await mouse.move(...await at(0));await mouse.down();await wait(()=>held.length===4,'tope de tiempo');assert.equal(await page.locator('.on').count(),0);await mouse.up();
   // Deslizar cambia de página y no pulsa. Con el teclado, un botón de mantener pulsa una vez
   await page.waitForTimeout(400);const quiet=ran.length;const [sx,sy]=await at(3);
   const slide=async(x,y,dx,dy)=>{await mouse.move(x,y);await mouse.down();await mouse.move(x+dx/2,y+dy/2,{steps:4});await mouse.move(x+dx,y+dy,{steps:4});await mouse.up()};
   await slide(sx+150,sy,-220,0);await wait(async()=>await page.locator('.sheet.here button').count()===1,'deslizar');await page.waitForTimeout(450);
   await slide(150,300,200,0);await wait(async()=>await page.locator('.sheet.here button').count()===6,'volver');await page.waitForTimeout(450);assert.equal(ran.length,quiet,'deslizar no pulsa');
   await page.locator('.sheet.here button').first().press('Enter');await wait(()=>ran.length===quiet+1,'teclado');
   // Pantalla completa: esconde el pie y se sale deslizando o con la pestaña de arriba
   await page.click('#full');await wait(()=>page.isVisible('#exit'),'pantalla completa');assert(!await page.isVisible('#foot'));await page.waitForTimeout(500);if(name==='chromium')await page.screenshot({path:path.join(__dirname,'ui-botones-completa.png')});
   const [fx,fy]=await at(3);await slide(fx,fy,0,50);await page.waitForTimeout(400);assert(await page.isVisible('#exit'),'poco recorrido no sale');await slide(fx,fy,0,180);await wait(()=>page.isVisible('#foot'),'salir deslizando');
   await page.waitForTimeout(450);await page.click('#full');await wait(()=>page.isVisible('#exit'),'otra vez');await page.click('#exit');await wait(()=>page.isVisible('#foot'),'salir con la pestaña');assert.equal(await page.evaluate(()=>location.hash),'');assert.equal(ran.length,quiet+1);
   await page.locator('#tabs button').nth(1).click();await wait(async()=>await page.locator('.sheet.here button').innerText()==='<img src=x>','segunda página');assert.equal(await page.locator('#grid img').count(),0);
   await page.setViewportSize({width:760,height:390});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight),'cabe tumbado');
   await page.locator('#tabs button').first().click();
   await page.waitForTimeout(450);if(name==='chromium'){await page.screenshot({path:path.join(__dirname,'ui-botones-tumbado.png')});await deck.command({do:'save',pages:[{cols:6,rows:6,list:Array.from({length:36},(_,i)=>({...x.pages[0].list[i%6],id:String(i).padStart(12,'0')}))}]});await page.setViewportSize({width:390,height:760});await wait(async()=>await page.locator('.sheet.here button').count()===36,'36');await page.waitForTimeout(500);await page.screenshot({path:path.join(__dirname,'ui-botones-36.png')});await deck.command({do:'save',pages:x.pages});const p2=await browser.newPage({bypassCSP:true,viewport:{width:390,height:760}});await p2.goto(hub.url+'/botones');await p2.addScriptTag({path:axe});const v=await p2.evaluate(async()=>(await axe.run(document)).violations.map(v=>v.id));assert.deepEqual(v,[]);await p2.close()}
   lang='en';await wait(async()=>await page.getAttribute('html','lang')==='en','idioma');await page.locator('.sheet.here button').first().waitFor();
   // El PC se cierra y vuelve en el mismo puerto
   hub.close();await page.locator('#lost').waitFor({timeout:12000});assert.equal(await page.innerText('#lost'),'No connection to the PC');
   hub=await launch('127.0.0.1',{port,lang:()=>lang,deck:m=>deck.handle(m)});await page.locator('#lost').waitFor({state:'hidden',timeout:9000});
   await deck.command({do:'forget'});await wait(async()=>/Scan/.test(await page.innerText('#title')),'quitado');
   assert.deepEqual(errors,[]);console.log('PASS botones en '+name)
  }finally{hub.close();await browser.close()}
 }
})().catch(e=>{console.error('FAIL',e);process.exitCode=1});
