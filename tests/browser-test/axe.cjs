'use strict';
// Auditoría de accesibilidad con axe-core, el de web/node_modules. Panel con API simulada y receptor con servidor propio. Sin red ni datos del usuario.
const path=require('node:path');
process.env.PLAYWRIGHT_BROWSERS_PATH=path.join(__dirname,'engines');
const {chromium}=require('playwright'),{launch}=require('../../windows/app/server');
const panel=path.resolve(__dirname,'../../windows/app/pc.html'),axe=path.resolve(__dirname,'../../web/node_modules/axe-core/axe.min.js');
let bad=0;
// axe no mide texto sobre degradados. Se oculta el texto, se fotografía el fondo y se toma su peor píxel. Mínimo 4,5, o 3 si es grande.
async function gradient(page,list){
 if(!list.length)return [];
 const hide=await page.addStyleTag({content:'*{color:transparent!important;-webkit-text-fill-color:transparent!important}svg,img{visibility:hidden!important}h1 *{background:none!important}'});
 await page.waitForTimeout(400);
 const shot=(await page.screenshot({animations:'disabled'})).toString('base64');await hide.evaluate(x=>x.remove());await page.waitForTimeout(400);
 return page.evaluate(async([list,shot])=>{
  const img=new Image();img.src='data:image/png;base64,'+shot;await img.decode();
  const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);
  const lum=a=>{const [r,g,b]=a.map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b},out=[];
  for(const q of list){
   const el=document.querySelector(q);if(!el||!el.innerText?.trim()||el.closest('[aria-hidden=true]')||el.disabled)continue;
   const box=document.createRange();box.selectNodeContents(el);const b=box.getBoundingClientRect(),x=Math.max(0,Math.round(b.left)),y=Math.max(0,Math.round(b.top)),w=Math.min(img.width-x,Math.round(b.width)),h=Math.min(img.height-y,Math.round(b.height));
   if(w<1||h<1)continue;
   const css=getComputedStyle(el),m=css.color.match(/[\d.]+/g).map(Number),d=g.getImageData(x,y,w,h).data;let alpha=m[3]??1,low=99;
   for(let e=el;e;e=e.parentElement)alpha*=+getComputedStyle(e).opacity;
   for(let i=0;i<d.length;i+=4){const back=[d[i],d[i+1],d[i+2]],L=lum(back),T=lum(back.map((v,n)=>m[n]*alpha+v*(1-alpha)));low=Math.min(low,(Math.max(L,T)+.05)/(Math.min(L,T)+.05))}
   const size=parseFloat(css.fontSize),need=size>=24||size>=18.66&&+css.fontWeight>=700?3:4.5;
   if(low<need)out.push('contraste sobre degradado '+low.toFixed(2)+' de '+need+' · '+q)
  }
  return out
 },[list,shot])
}
async function audit(page,name){
 await page.waitForTimeout(500);
 if(!await page.evaluate(()=>!!window.axe))await page.addScriptTag({path:axe});
 const r=await page.evaluate(async()=>{
  const x=await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']});
  // El vídeo del receptor ocupa toda la pantalla y no lleva texto: no necesita una región.
  x.violations=x.violations.filter(v=>!(v.id==='region'&&v.nodes.every(n=>n.target.join()==='#v')));
  return {blurry:x.incomplete.filter(v=>v.id==='color-contrast').flatMap(v=>v.nodes.map(n=>n.target.at(-1))),items:x.violations.map(v=>v.id+' · '+v.impact+' · '+v.nodes.map(n=>n.target.join(' ')+(v.id==='color-contrast'?' '+(n.any[0]?.data?.contrastRatio||''):'')).slice(0,8).join(' | ')),wide:document.documentElement.scrollWidth-innerWidth}
 });
 r.items.push(...await gradient(page,r.blurry));
 // Todo control tiene que poder alcanzarse, aunque sea con desplazamiento.
 r.items.push(...await page.evaluate(()=>{const s=document.scrollingElement,free=s.scrollHeight>innerHeight+1&&getComputedStyle(document.body).overflowY!=='hidden';return [...document.querySelectorAll('button,a,input,select')].filter(e=>e.offsetParent&&!e.closest('[aria-hidden=true],[inert]')).filter(e=>{const b=e.getBoundingClientRect();let a=e.parentElement;while(a&&!(/auto|scroll/.test(getComputedStyle(a).overflowY)&&a.scrollHeight>a.clientHeight+1))a=a.parentElement;return b.right>innerWidth+1||b.left<-1||(b.bottom>innerHeight+1||b.top<-1)&&!a&&!free}).map(e=>'control inalcanzable · '+(e.id||e.textContent.slice(0,30)))}));
 if(r.wide>0)r.items.push('desborde horizontal de '+r.wide+' px');
 bad+=r.items.length;console.log((r.items.length?'FAIL ':'PASS ')+name);for(const i of r.items)console.log('  '+i)
}
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const lang of ['es','en']){
   // 450 × 400 es la ventana mínima. Equivale a ver el panel muy ampliado.
   for(const [width,height] of [[1280,780],[450,400]]){
    const page=await browser.newPage({reducedMotion:'reduce',viewport:{width,height},bypassCSP:true}),errors=[],at=' '+lang+' '+width;
    page.on('pageerror',e=>errors.push(e.message));
    const state={nets:[{ip:'192.0.2.10',name:'Wi-Fi'}],devices:[],chosen:'',active:'',ip:'192.0.2.10',port:7123,url:'http://192.0.2.10:7123',pin:'123456',mode:'both',updateEnabled:true,available:'9.0.0',license:{ready:true,rights:[],link:'',code:''}};
    await page.route('**/*',route=>{const u=new URL(route.request().url());if(u.pathname==='/api/deck'){const d=state.deck||(state.deck=require('../../windows/app/deck').create({}));return d.command(JSON.parse(route.request().postData())).then(x=>route.fulfill({body:JSON.stringify({...x,online:true})}))}return u.pathname==='/'?route.fulfill({path:panel,contentType:'text/html; charset=utf-8'}):route.fulfill({body:u.pathname==='/api/info'?JSON.stringify({...state,deck:undefined}):''})});
    await page.addInitScript(lang=>{if(!localStorage.lang)localStorage.lang=lang;if(!sessionStorage.first)localStorage.welcomeV2='done'},lang);
    await page.goto('https://panel.invalid/');await page.locator('#newRelease').waitFor();
    await audit(page,'panel'+at);
    await page.click('#openSettings');for(const n of ['Account','Speed','Net','Privacy','Help']){await page.click('#tab'+n);await audit(page,'ajustes '+n+at)}await page.click('#problem');await audit(page,'informe'+at);
    state.license={...state.license,signed:true,rights:['link'],account:{email:'persona.con.un.correo.largo@ejemplo.test',name:'Ana',max:3,devices:[{id:'1',name:'PC de Ana',own:true},{id:'2',name:'Portátil con un nombre bastante largo',own:false}]}};
    await page.click('#problem');await page.click('#tabAccount');await page.waitForFunction(()=>!document.getElementById('accountMore').hidden);await audit(page,'cuenta'+at);
    if(process.argv.includes('--shots'))await page.screenshot({path:path.join(__dirname,'ui-cuenta-'+lang+'-'+width+'.png')});
    await page.click('#closeSettings');await page.locator('#settings').waitFor({state:'hidden'});
    if(process.argv.includes('--shots'))await page.screenshot({path:path.join(__dirname,'ui-axe-'+lang+'-'+width+'.png')});
    const custom=page.getByRole('button',{name:lang==='es'?'Personalizar':'Customise'});
    if(await custom.count()){await custom.first().click();await audit(page,'personalizar'+at)}else{bad++;console.log('FAIL no encuentro Personalizar'+at)}
    await page.keyboard.press('Escape');await page.locator('#customize').waitFor({state:'detached'});await page.click('#openDeck');await page.locator('#deck .dGrid button').first().waitFor();await audit(page,'botones'+at);
    if(errors.length){bad++;console.log('FAIL errores'+at,errors)}
    await page.close()
   }
   const hub=await launch('127.0.0.1',{port:0,lang:()=>lang});hub.start();
   try{for(const [width,height] of [[1920,1080],[360,640]]){const page=await browser.newPage({viewport:{width,height},bypassCSP:true,locale:lang});await page.goto(hub.url);await page.waitForSelector('#pad button');await audit(page,'receptor '+lang+' '+width);await page.close()}}finally{hub.close()}
  }
 }finally{await browser.close()}
 console.log(bad?bad+' avisos':'TODO PASS');if(bad)process.exitCode=1
})().catch(e=>{console.error(e);process.exitCode=1});
