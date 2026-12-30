'use strict';
// Puerto fijo por usuario: ejecuta la logica real de main.js con el servidor real en loopback.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),os=require('node:os'),net=require('node:net');
const server=require('./app/server');
const source=fs.readFileSync(path.join(__dirname,'app/main.js'),'utf8'),noop=()=>{};
const root=fs.mkdtempSync(path.join(os.tmpdir(),'ts-port-'));
const hubs=[];
function boot(name,fail=null){
 const dir=path.join(root,name),modules={electron:{app:{setName:noop,getPath:()=>root,setPath:noop,setAppUserModelId:noop,on:noop,getVersion:()=>'prueba'},crashReporter:{start:noop},protocol:{registerSchemesAsPrivileged:noop},screen:{getAllDisplays:()=>[],getPrimaryDisplay:()=>({})}},
  'node:path':path,'node:fs':fs,'node:child_process':{execFile:(file,args,options,done)=>done(Error('sin herramienta'))},'node:crypto':require('node:crypto'),'./channel.json':{},'./license.json':{url:'https://browscreen.test'},'./updates':{notices:()=>({refresh:async()=>null,version:()=>''})},'./pixels':require('./app/pixels.js'),'./idle':require('./app/idle.js'),'./cast':{connect:{}},'./cast.json':{appId:''},
  './server':{adapters:()=>[{name:'Loopback',ip:'127.0.0.1'}],launch:async(...a)=>{if(fail)fail(a[1].port);const h=await server.launch(...a);hubs.push(h);return h}}};
 modules.electron.app.getPath=k=>k==='userData'?dir:root;
 const context=vm.createContext({URL,process:{argv:[],on:noop,resourcesPath:'.'},__dirname:'.',require:n=>{assert(Object.hasOwn(modules,n),n);return modules[n]}});
 vm.runInContext(source.slice(0,source.indexOf('if(!smoke&&!app.requestSingleInstanceLock()'))+
  'loadSettings();globalThis.api={command,go:()=>setNetwork("127.0.0.1"),setActive:v=>active=v,quit:()=>hub?.close(),info:async()=>JSON.parse(await command("info",""))};',context);
 return context.api;
}
const occupy=port=>new Promise((r,j)=>{const s=net.createServer().listen(port,'127.0.0.1',()=>r(s)).on('error',j)});
(async()=>{
 try{
 let a=boot('nuevo');await a.go();let first=(await a.info()).port;const oldQR=(await a.info()).qr;
 assert(first>=7000&&first<9900);a.quit();
 for(let i=0;i<3;i++){a=boot('nuevo');await a.go();assert.equal((await a.info()).port,first,'mismo puerto tras reiniciar');a.quit()}
 const other=boot('otro');await other.go();other.quit();
 // Conserva el cambio al volver a abrir.
 const block=await occupy(first);a=boot('nuevo');await a.go();
 let x=await a.info();assert(x.url.endsWith(':'+x.port)&&x.port!==first&&x.portChanged&&!x.portError);
 assert(x.qr.includes('<svg')&&x.qr!==oldQR&&x.port===x.assigned);first=x.port;a.quit();
 await new Promise(r=>block.close(r));a=boot('nuevo');await a.go();x=await a.info();
 assert.equal(x.port,first);assert(!x.portChanged);
 // Puertos reservados por Windows, intentos acotados, sin ocultar errores de red.
 const attempts=new Set(),deny=code=>n=>{attempts.add(n);throw Object.assign(Error(code),{code})};
 const denied=boot('denegado',deny('EACCES'));
 await assert.rejects(denied.go(),/No hay un puerto/);assert.equal(attempts.size,31);assert(!(await denied.info()).url);
 attempts.clear();await assert.rejects(boot('red',deny('EADDRNOTAVAIL')).go(),/EADDRNOTAVAIL/);assert.equal(attempts.size,1);
 // No se deja un servidor huérfano si falla la escritura.
 fs.mkdirSync(path.join(root,'disco','settings.json.tmp'),{recursive:true});
 const broken=boot('disco');await assert.rejects(broken.go(),/guardar el puerto/);assert(!(await broken.info()).url);
 const freed=await occupy(hubs.at(-1).port);await new Promise(r=>freed.close(r));
 // Elegir a mano, sin cuenta: conservar tras reiniciar, rechazar invalidos y volver al asignado.
 const probe=await occupy(0),busy=probe.address().port;
 for(const bad of ['80','70000','6667','1e4','abc','-1',' 9000'])await assert.rejects(a.command('port',bad),undefined,bad);
 await assert.rejects(a.command('port',String(busy)),/Se mantiene/);assert.equal((await a.info()).port,first);assert((await a.info()).url);
 await new Promise(r=>probe.close(r));
 a.setActive('x');await assert.rejects(a.command('port','9777'),/Detén/);a.setActive('');
 await a.command('port',String(busy));assert((await a.info()).url.endsWith(':'+busy));a.quit();
 a=boot('nuevo');await a.go();x=await a.info();assert.equal(x.port,busy);assert.equal(x.assigned,first);a.quit();
 // Con puerto elegido ocupado al arrancar, se sustituye solo el personalizado.
 const locked=await occupy(busy);a=boot('nuevo');await a.go();x=await a.info();
 assert(x.portChanged&&x.port!==busy&&x.assigned===first&&x.port!==first);
 a.quit();await new Promise(r=>locked.close(r));a=boot('nuevo');await a.go();
 assert.equal((await a.info()).port,x.port);a.quit();
 a=boot('nuevo');await a.go();await a.command('port','');assert.equal((await a.info()).port,first);a.quit();
 // Actualizacion desde versiones anteriores: conserva 6767 aunque no haya archivo.
 fs.mkdirSync(path.join(root,'previo','Local Storage'),{recursive:true});assert.equal((await boot('previo').info()).port,6767);
 // Cambio de nombre: la carpeta ThirdScreenBeta pasa a Browscreen con su contenido.
 const was=path.join(root,'ThirdScreenBeta'),is=path.join(root,'Browscreen');
 fs.mkdirSync(path.join(was,'Local Storage'),{recursive:true});fs.writeFileSync(path.join(was,'Local Storage','p'),'perfil');
 boot('x');assert.equal(fs.readFileSync(path.join(is,'Local Storage','p'),'utf8'),'perfil');assert(!fs.existsSync(was));
 fs.mkdirSync(was);boot('x');assert(fs.existsSync(was)&&fs.existsSync(path.join(is,'Local Storage','p')),'no pisa datos nuevos');
 const beta=path.join(root,'BrowscreenBeta');
 fs.renameSync(is,beta);
 fs.writeFileSync(path.join(beta,'settings.json'),JSON.stringify({assigned:8844}));
 fs.writeFileSync(path.join(beta,'licencia.bin'),'fixture');
 fs.writeFileSync(path.join(beta,'Local State'),'fixture-state');
 assert.equal((await boot('Browscreen').info()).port,8844);
 assert.equal(fs.readFileSync(path.join(is,'licencia.bin'),'utf8'),'fixture');
 assert.equal(fs.readFileSync(path.join(is,'Local State'),'utf8'),'fixture-state');
 assert.equal(fs.readFileSync(path.join(is,'Local Storage','p'),'utf8'),'perfil');
 assert(fs.existsSync(was)&&!fs.existsSync(beta));
 console.log('PASS: migracion de nombre, puerto fijo, reinicio, ocupado, elegido, invalidos y actualizacion');
 }finally{for(const h of hubs)h.close();fs.rmSync(root,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
