'use strict';
// Cada idioma descargado, en el panel, la bienvenida, Ajustes, Botones y el receptor: nada se sale ni se corta. Sin red.
// Uso: node idiomas-ui.cjs [de ja]   con --shots guarda capturas ui-idioma-*.png
const fs=require('node:fs'),path=require('node:path');
process.env.PLAYWRIGHT_BROWSERS_PATH=path.join(__dirname,'engines');
const {chromium}=require('playwright'),{launch}=require('../../windows/app/server');
const root=path.resolve(__dirname,'../..'),html=fs.readFileSync(path.join(root,'windows/app/pc.html'),'utf8'),dir=path.join(root,'web/public/idiomas');
const list=JSON.parse(fs.readFileSync(path.join(dir,'lista.json'),'utf8')),want=process.argv.slice(2).filter(x=>!x.startsWith('--')),shots=process.argv.includes('--shots');
let bad=0;
// Texto cortado dentro de su botón, fuera de la ventana o de su cuadro.
const look=page=>page.evaluate(()=>{const wide=document.documentElement.scrollWidth>innerWidth+1?['desborde horizontal']:[];
 return wide.concat([...document.querySelectorAll('button,label,h1,h2,h3,h4,p,strong,summary,.plan,.pick')].filter(e=>e.offsetParent&&!e.closest('[aria-hidden=true],[inert],.hush')).filter(e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>2&&(r.right>innerWidth+1||r.left<-1||c.textOverflow!=='ellipsis'&&(e.scrollWidth>e.clientWidth+1||e.matches('.pick')&&[...e.children].some(k=>k.getBoundingClientRect().height&&(k.getBoundingClientRect().top<r.top-1||k.getBoundingClientRect().bottom>r.bottom+1)))&&c.display!=='inline')}).map(e=>(e.id||e.className||e.tagName)+': '+e.innerText.slice(0,40)))});
(async()=>{
 const browser=await chromium.launch();
 const one=async({tag})=>{
  const text=fs.readFileSync(path.join(dir,tag+'.json'),'utf8'),pack=JSON.stringify({lang:tag,version:'0',texts:JSON.parse(text)});
  const context=await browser.newContext({reducedMotion:'reduce'}),out=[];
  const check=async(page,name)=>{await page.waitForTimeout(250);const x=await look(page);if(x.length){bad++;out.push('FAIL '+tag+' '+name+'  '+x.slice(0,6).join(' | '))}if(shots)await page.screenshot({path:path.join(__dirname,'ui-idioma-'+tag+'-'+name.replace(/ /g,'-')+'.png')})};
  for(const [width,height] of [[1280,780],[900,620],[450,540]]){
   const page=await context.newPage();await page.setViewportSize({width,height});page.on('pageerror',e=>{bad++;out.push('FAIL '+tag+' '+e.message)});
   const state={nets:[{ip:'192.0.2.10',name:'Wi-Fi'}],devices:[{id:'1',label:'VDD',virtual:true,x:0,y:0,width:1920,height:1080},{id:'2',label:'Monitor',primary:true,x:1920,y:0,width:1920,height:1080}],chosen:'1',active:'',ip:'192.0.2.10',port:7123,assigned:7123,portChanged:true,url:'http://192.0.2.10:7123',pin:'123456',mode:'both',updateEnabled:true,available:'9.0.0',license:{ready:true,rights:[],link:'',code:'',host:'browscreen.app'}};
   let obs=null;
   const deck=require('../../windows/app/deck').create({});
   const studio=async x=>{
    if(x.do==='obsConnect'){obs={scenes:['A','B'],sources:['Mic']};x={do:'get'}}
    if(x.do==='obsClose'){obs=null;x={do:'get'}}
    return {...await deck.command(x),obs}
   };
   await page.route('**/*',r=>{const u=new URL(r.request().url()).pathname;if(u==='/api/deck')return studio(JSON.parse(r.request().postData())).then(x=>r.fulfill({body:JSON.stringify({...x,online:true})}));
    return r.fulfill(u==='/'?{body:html.replace('__PACK__',()=>pack.replace(/</g,'\\u003c')),contentType:'text/html; charset=utf-8'}:{body:u==='/api/info'?JSON.stringify(state):u==='/api/langs'?JSON.stringify(list):u==='/api/lang'?pack:''})});
   await page.addInitScript(t=>{localStorage.lang=t;localStorage.removeItem('welcomeV2')},tag);await page.goto('https://panel.invalid/');await page.locator('#welcome[open]').waitFor();
   for(let i=0;i<4;i++){await check(page,'bienvenida '+i+' '+width);if(i<3){await page.click('#nextStep');await page.locator('.wPage.p'+(i+1)).waitFor()}}
   await page.click('#nextStep');await page.locator('#welcome').waitFor({state:'detached'});await page.locator('#newRelease').waitFor();await check(page,'panel '+width);
   await page.click('#openSettings');for(const n of ['Account','Speed','Net','Privacy','Help']){await page.click('#tab'+n);await check(page,'ajustes '+n+' '+width)}
   await page.click('#closeSettings');await page.click('#openDeck');await page.locator('#deck .dGrid button').first().waitFor();await check(page,'botones '+width);
   await page.click('[data-kind="obs"]');await page.locator('#obsConnect').waitFor();
   await check(page,'obs '+width);await page.click('#obsConnect');
   await page.locator('#deck select').filter({has:page.locator('option[value="B"]')}).selectOption('B');
   await page.waitForFunction(()=>document.getElementById('deckName').value==='B');
   await check(page,'obs conectado '+width);await page.close()
  }
  const hub=await launch('127.0.0.1',{port:0,lang:()=>tag,pack:()=>pack});hub.start();
  try{for(const [width,height] of [[1920,1080],[360,640]]){const page=await context.newPage();await page.setViewportSize({width,height});await page.goto(hub.url);await page.waitForSelector('#pad button');await check(page,'receptor '+width);await page.close()}}finally{hub.close()}
  await context.close();console.log(out.length?out.join('\n'):'PASS '+tag)
 };
 // Un solo contexto activo para limitar la carga del equipo.
 try{for(const x of list)if(!want.length||want.includes(x.tag))await one(x)}finally{await browser.close()}
 if(bad)process.exitCode=1
})().catch(e=>{console.error(e);process.exitCode=1});
