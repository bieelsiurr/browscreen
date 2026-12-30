'use strict';
// Panel real con API simulada. Sin red, dispositivos ni portapapeles del usuario.
const path=require('node:path'),assert=require('node:assert/strict');
process.env.PLAYWRIGHT_BROWSERS_PATH=path.join(__dirname,'engines');
const {chromium}=require('playwright');
const panel=path.resolve(__dirname,'../../windows/app/pc.html');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const lang of ['es','en']){
   const page=await browser.newPage({forcedColors:'active',reducedMotion:'reduce',viewport:{width:720,height:600}});
   const errors=[],calls=[],sent=[],reports=[];let reportDown=false;
   page.on('pageerror',e=>errors.push(e.message));
   const state={nets:[],devices:[],chosen:'',active:'',ip:'',mode:'both',updateEnabled:true,available:'9.0.0',license:{ready:false,rights:[],link:'',code:''}};
   let holdReport;
   await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/')return route.fulfill({path:panel,contentType:'text/html; charset=utf-8'});
    calls.push(url.pathname);sent.push([url.pathname.slice(5),route.request().postData()||'']);
    if(url.pathname==='/api/account'){const gone=JSON.parse(route.request().postData()||'{}').remove,a=state.license.account;if(gone&&a)a.devices=a.devices.filter(d=>d.id!==gone)}
    if(url.pathname==='/api/report'&&holdReport)await holdReport;
    if(url.pathname==='/api/report'){reports.push(JSON.parse(route.request().postData()));if(reportDown)return route.fulfill({status:409,body:'No se pudo enviar. Revisa la conexión a internet. Tu texto sigue aquí.'})}
    return route.fulfill({body:url.pathname==='/api/info'?JSON.stringify(state):url.pathname==='/api/diagnostics'?'Browscreen TEST':''});
   });
   await page.addInitScript(lang=>{localStorage.lang=lang;localStorage.welcomeV2='done'},lang);
   await page.goto('https://panel.invalid/');
   await page.locator('#newRelease').waitFor();
   const key=k=>page.keyboard.press(k);
   async function tabTo(id){
    for(let i=0;i<60;i++){
     if(await page.evaluate(()=>document.activeElement.id)===id)return;
     await key('Tab');
    }
    throw Error('Tab: '+id+' '+errors.join(' '));
   }
   await tabTo('newRelease');await key('Enter');
   await page.locator('#update:focus').waitFor({timeout:3000});
   assert.ok(!calls.includes('/api/update'));
   // Sin canal firmado, el botón abre la descarga directamente.
   await key('Escape');state.updateWeb=true;state.available='9.0.1';await page.waitForFunction(()=>/9\.0\.1 .*· (Descargar|Download)$/.test(document.getElementById('newRelease').textContent));
   await page.click('#newRelease');await page.waitForTimeout(150);assert.ok(calls.includes('/api/update'));assert.equal(await page.evaluate(()=>document.getElementById('settings').open),false);
   state.updateWeb=false;state.available='9.0.0';await page.waitForFunction(()=>/9\.0\.0/.test(document.getElementById('newRelease').textContent));
   await page.focus('#newRelease');await key('Enter');await page.locator('#update:focus').waitFor({timeout:3000});
   await tabTo('problem');await key('Enter');
   await page.locator('#problemText:focus').waitFor({timeout:3000});
   assert.match(await page.inputValue('#details'),/TEST/);
   // Vacío no sale. Con texto, se envía una vez, y lo escrito desaparece solo si ha llegado.
   await tabTo('sendReport');await key('Enter');await page.locator('#problemText:focus').waitFor({timeout:3000});
   assert.ok(!calls.includes('/api/report'));
   await page.keyboard.type('Test');await tabTo('sendReport');reportDown=true;await key('Enter');
   await page.waitForFunction(()=>document.getElementById('reportStatus').textContent.length>10);
   assert.equal(await page.inputValue('#problemText'),'Test');reportDown=false;
   await tabTo('sendReport');await key('Enter');await page.locator('#problem:focus').waitFor({timeout:4000});
   assert.equal(reports.length,2);assert.equal(reports[0].id,reports[1].id);assert.equal(reports[1].text,'Test');assert.equal(reports[1].lang,lang);assert.match(reports[1].details,/TEST/);
   assert.equal(await page.textContent('#reportStatus'),lang==='en'?'Sent. Thanks for letting us know.':'Enviado. Gracias por avisar.');
   await key('Enter');await page.locator('#problemText:focus').waitFor({timeout:3000});assert.equal(await page.inputValue('#problemText'),'');
   // Una respuesta tardía solo confirma el texto que salió.
   let release;
   holdReport=new Promise(resolve=>{release=resolve});
   await page.keyboard.type('Original');await tabTo('sendReport');await key('Enter');
   await page.locator('#sendReport[data-state=busy]').waitFor({timeout:3000});
   await page.fill('#problemText','Edited');release();
   await page.locator('#sendReport:not([data-state])').waitFor({timeout:3000});
   assert.equal(await page.inputValue('#problemText'),'Edited');
   assert.match(await page.textContent('#reportStatus'),lang==='en'?/unsent/:/sin enviar/);
   reportDown=true;await tabTo('sendReport');await key('Enter');
   await page.waitForFunction(()=>document.getElementById('reportStatus').textContent.length>10);
   assert.notEqual(reports[2].id,reports[3].id);
   await page.fill('#problemMail','new@example.test');reportDown=false;
   await tabTo('sendReport');await key('Enter');await page.locator('#problem:focus').waitFor({timeout:4000});
   assert.notEqual(reports[3].id,reports[4].id);assert.equal(reports[4].mail,'new@example.test');
   await key('Enter');await page.locator('#problemText:focus').waitFor({timeout:3000});
   assert.equal(await page.inputValue('#problemMail'),'');
   await tabTo('copyReport');await key('Escape');
   await page.locator('#settings').waitFor({state:'hidden',timeout:3000});
   await tabTo('openSettings');await key('Enter');await tabTo('closeSettings');await key('Enter');
   await page.locator('#settings').waitFor({state:'hidden',timeout:3000});
   // Lo de cada día y la cuenta, solo con teclado y con el foco siempre a la vista.
   Object.assign(state,{devices:[{id:'1',label:'Pantalla 1',virtual:true,width:1920,height:1080},{id:'2',label:'Pantalla 2',virtual:false,width:1920,height:1080}],chosen:'1',nets:[{ip:'192.0.2.10',name:'Wi-Fi'}],ip:'192.0.2.10',port:7123,url:'http://192.0.2.10:7123',pin:'123456',
    license:{...state.license,ready:true,signed:true,rights:['link'],account:{email:'ana@ejemplo.test',name:'Ana',max:3,devices:[{id:'a',name:'PC',own:true},{id:'b',name:'Portátil',own:false}]}}});
   const last=k=>sent.filter(x=>x[0]===k).at(-1)?.[1],until=async(ok,name)=>{for(let i=0;i<60;i++){if(await ok())return;await page.waitForTimeout(50)}throw Error(name)};
   async function tabWhere(name,match){
    for(let i=0;i<70;i++){
     await key('Tab');
     const seen=await page.evaluate(()=>{const e=document.activeElement,r=e.getBoundingClientRect(),s=getComputedStyle(e);return {shown:e===document.body||r.width>0&&r.height>0,ring:e===document.body||s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>=2,what:e.id||e.textContent.slice(0,30)}});
     assert.ok(seen.shown&&seen.ring,'foco sin marcar en '+name+': '+seen.what);
     if(await page.evaluate(match))return
    }
    throw Error('Tab: '+name)
   }
   await page.evaluate(()=>loadDevices());await page.locator('.tile').nth(1).waitFor();
   await tabWhere('pantalla',"document.activeElement===document.querySelectorAll('.tile')[1]");await key('Enter');await until(()=>last('source')==='2','elegir pantalla');
   await tabWhere('sonido',"document.activeElement.dataset.mode==='pc'");await key('Space');await until(()=>last('mode')==='pc','elegir sonido');
   state.pending='solicitud';state.owner='TV';await page.locator('#allow').waitFor();
   await tabWhere('permitir',"document.activeElement.id==='allow'");await key('Enter');await until(()=>calls.includes('/api/allow'),'permitir');
   state.pending='';state.owner='';await page.locator('#approval').waitFor({state:'hidden'});
   await tabTo('openSettings');await key('Enter');await tabTo('tabHelp');await key('Home');await page.locator('#accountMore').waitFor();
   // Al recuperar el foco también se consulta la cuenta con el cuerpo vacío.
   const accountWrite=body=>sent.some(([action,data])=>action==='account'&&data===JSON.stringify(body));
   await tabWhere('nombre',"document.activeElement.id==='accountName'");await key('Control+A');await page.keyboard.type('Eva');await key('Enter');await until(()=>accountWrite({name:'Eva'}),'guardar nombre');
   await tabWhere('quitar PC',"document.activeElement.dataset.pc==='b'");await key('Enter');await until(()=>page.evaluate(()=>document.activeElement.dataset.pc==='b'&&/^Confirm/.test(document.activeElement.textContent)),'el foco se pierde al confirmar');
   await key('Enter');await until(()=>accountWrite({remove:'b'}),'quitar PC');
   await until(()=>page.evaluate(()=>document.activeElement.id==='proRemove'),'el foco se pierde al quitar un PC');
   await key('Enter');await key('Enter');await until(()=>last('license')==='remove','cerrar sesión');
   await until(()=>page.evaluate(()=>document.activeElement.id==='proRemove'),'el foco se pierde al cerrar sesión');
   await key('Escape');await page.locator('#settings').waitFor({state:'hidden'});
   await tabTo('openCustom');await key('Enter');await page.locator('#customize').waitFor();await key('Escape');await page.locator('#customize').waitFor({state:'hidden'});
   assert.deepEqual(errors,[]);assert.ok(!calls.includes('/api/start'));
   await page.close();console.log('PASS',lang);
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
