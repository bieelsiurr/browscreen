// Uso: node cuenta-test.cjs. La aplicación (oculta) y la web real, con una base de datos temporal. No toca la web de desarrollo ni sus cuentas.
const {spawn,spawnSync}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const web=path.resolve(__dirname,'../web'),BT=path.join(__dirname,'browser-test'),port=3102,url='http://localhost:'+port;
process.env.PLAYWRIGHT_BROWSERS_PATH=path.join(BT,'engines');const pw=require(path.join(BT,'node_modules/playwright'));
const data=fs.mkdtempSync(path.join(os.tmpdir(),'browscreen-cuenta-')),wait=ms=>new Promise(r=>setTimeout(r,ms));
const clean=Object.fromEntries(['DATABASE_URL','ADMIN_EMAIL','SMTP_URL','SITE_PUBLISHED','LICENSE_PRIVATE_KEY'].map(k=>[k,'']));
const env={...process.env,...clean,NODE_ENV:'development',NEXT_DIST_DIR:'.next-pruebas/app',BROWSCREEN_DATA_DIR:data};
let server,browser,log='',app;
(async()=>{
 const publicKey=spawnSync(process.execPath,['scripts/clave-licencias.mjs'],{cwd:web,encoding:'utf8',env}).stdout;
 server=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','-H','localhost','-p',String(port)],{cwd:web,env,windowsHide:true});
 for(const p of [server.stdout,server.stderr])p.on('data',x=>log+=x);
 for(let i=0;;i++){if(server.exitCode!==null||i>80)throw Error('la web no arranca '+log.slice(-800).replace(/\?[^\s]+/g,''));try{if((await fetch(url+'/es/legal')).ok)break}catch{}await wait(500)}
 browser=await pw.chromium.launch();const page=await (await browser.newContext({locale:'es-ES',userAgent:'Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36',viewport:{width:1440,height:900}})).newPage();page.setDefaultNavigationTimeout(90000);page.on('pageerror',e=>console.log(e.name));
 await page.goto(url+'/es/entrar?volver=/es/cuenta',{waitUntil:'networkidle'});await page.fill('#email','app@browscreen.test');await page.getByRole('button',{name:'Enviar el enlace'}).click();
 await page.goto(await page.getByRole('link',{name:'Abrir el enlace'}).getAttribute('href',{timeout:20000}));await page.getByRole('link',{name:'Entrar',exact:true}).click();await page.waitForURL('**/es/cuenta');
 const hydrated=()=>page.waitForFunction(()=>Array.from(document.forms).some(f=>Object.keys(f).some(k=>k.startsWith('__reactProps'))));
 await page.reload({waitUntil:'networkidle'});await hydrated();
 // Se compilan antes para que la aplicacion no espere al servidor de desarrollo
 await Promise.all([...['solicitud','estado','baja','enlace'].map(r=>fetch(url+'/api/licencias/'+r,{method:'POST',body:'{}'})),fetch(url+'/nadie')]);await page.goto(url+'/en/activar');
 console.log('PASS cuenta gratis');
 app=spawn(process.execPath,['run-e2e.cjs','--cuenta'],{cwd:__dirname,stdio:'inherit',env:{...process.env,CUENTA_TEST:JSON.stringify({url,publicKey,data})}});
 const done=new Promise(r=>app.on('exit',r)),open=path.join(data,'abrir.txt');
 while(!fs.existsSync(open)&&app.exitCode===null)await wait(200);
 if(app.exitCode===null){await wait(300);await page.goto(fs.readFileSync(open,'utf8'),{waitUntil:'networkidle'});await hydrated();console.log('PASS la web enseña el código y el PC',await page.getByText('PC de prueba',{exact:true}).isVisible());await page.getByRole('button',{name:/^Connect/}).click();await page.waitForURL('**aviso=*');fs.writeFileSync(path.join(data,'activado.txt'),'ok')}
 if(await done)throw Error('la aplicación falla');
 await page.goto(url+'/es/cuenta');if(await page.locator('#equipos li').count())throw Error('el PC sigue en la cuenta');
 console.log('TODO PASS')
})().catch(e=>{console.error('FAIL',String(e.stack).replace(/\?[^\s]+/g,''),log.split('\n').filter(l=>/^ (GET|POST) /.test(l)).slice(-4).map(l=>l.split('?')[0].slice(0,55)));process.exitCode=1}).finally(async()=>{
 await browser?.close();if(server?.exitCode===null)spawnSync('taskkill',['/PID',String(server.pid),'/T','/F']);await wait(500);
 try{fs.rmSync(data,{recursive:true,force:true})}catch{}process.exit()
});
