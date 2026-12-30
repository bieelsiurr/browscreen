'use strict';
// Licencia: modulo real con un servicio falso en loopback, y limites reales de main.js. Sin internet ni datos del usuario.
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),http=require('node:http'),os=require('node:os'),path=require('node:path');
const {create,rights}=require('./app/license');
const {publicKey,privateKey}=crypto.generateKeyPairSync('ed25519'),other=crypto.generateKeyPairSync('ed25519').privateKey;
const pub=publicKey.export({type:'spki',format:'pem'}),day=86400000;
const sign=(x,key=privateKey)=>{const p=Buffer.from(JSON.stringify(x));return p.toString('base64url')+'.'+crypto.sign(null,p,key).toString('base64url')};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ts-lic-'));
// Cifrado de mentira: comprueba que nada se escribe sin pasar por el almacen.
let rotate=false,writes=0;
const vault={isAsyncEncryptionAvailable:async()=>true,encryptStringAsync:async t=>{writes++;await new Promise(r=>setTimeout(r,Math.random()*4));return Buffer.from(t).map(b=>b^90)},decryptStringAsync:async b=>{const t=Buffer.from(b).map(x=>x^90).toString();if(t[0]!=='{')throw Error('cifrado');return {result:t,shouldReEncrypt:rotate}}};
let clock=Date.now(),seen=[],answer,down=false,sockets=0;
const service=http.createServer(async(req,res)=>{
 sockets++;let body='';for await(const c of req)body+=c;body=JSON.parse(body);seen.push([req.url,body]);
 if(down){res.writeHead(503).end();return}
 const route=req.url.split('/').at(-1);
 if(route==='baja'){res.writeHead(204).end();return}
 if(route==='informes'){res.writeHead(service.full?429:204).end();return}
 res.end(JSON.stringify(route==='solicitud'?(service.device=body.device,{code:'ABCD-2345',expires:clock+1800000}):await answer(body)))
});
(async()=>{
 await new Promise(r=>service.listen(0,'localhost',r));
 const url='http://localhost:'+service.address().port;let changes=0;
 const boot=async(name='a',extra={})=>{const l=create({config:{url,publicKey:pub},file:path.join(dir,name),vault,name:'PC de prueba',now:()=>clock,changed:()=>changes++,...extra});await l.load();return l};
 const valid=(extra={})=>({v:1,product:'browscreen',id:'x',device:service.device,plan:'year',rights,issued:clock,expires:clock+30*day,...extra});
 const active=(extra,key)=>()=>({status:'active',license:sign(valid(extra),key)});
 const has=l=>rights.every(l.can),none=l=>rights.every(r=>!l.can(r));
 // Instalacion nueva: Free, sin una sola peticion.
 let l=await boot();l.tick();assert(none(l));assert.equal(sockets,0,'sin licencia no contacta con nadie');
 for(const bad of ['http://ejemplo.test','https://a:b@ejemplo.test','file:///x'])await assert.rejects(boot('m',{config:{url:bad,publicKey:pub}}));
 await assert.rejects((await boot('m',{config:{url:'',publicKey:''}})).begin(),/todavía/);
 await assert.rejects((await boot('m',{vault:{...vault,isAsyncEncryptionAvailable:async()=>false}})).begin(),/segura/);
 down=true;await assert.rejects(l.begin(),/contactar/);down=false;assert.equal(l.info().code,'');
 // Informe de un problema: sin cuenta ni clave, solo con lo escrito, y sin texto libre en el registro.
 {
  const words=[],r=await boot('m',{config:{url,publicKey:''},log:x=>words.push(x)}),x={id:crypto.randomUUID(),text:' No va ',mail:'',details:'Browscreen',version:'1.0.0',lang:'es'};
  await r.report(x);assert.equal(seen.at(-1)[0],'/api/informes');assert.deepEqual(seen.at(-1)[1],{...x,text:'No va'});
  const count=seen.length;await assert.rejects(r.report({...x,text:' '}),/Escribe/);await assert.rejects(r.report({...x,mail:'privado'}),/correo/);assert.equal(seen.length,count);
  service.full=true;await assert.rejects(r.report(x),/muchos/);service.full=false;down=true;await assert.rejects(r.report(x),/sigue aquí/);down=false;
  assert.deepEqual(words,['informe enviado','informe sin enviar servicio 429','informe sin enviar servicio 503']);
  await assert.rejects((await boot('m',{config:{url:'',publicKey:''}})).report(x),/Copiar informe/);
 }
 // Activacion
 assert.equal(await l.begin(),url+'/es/activar?codigo=ABCD-2345');
 const sent=seen.at(-1)[1];assert.deepEqual(Object.keys(sent).sort(),['device','name','secret']);assert.match(sent.secret,/^[\w-]{43}$/);
 const count=seen.length;await l.begin();assert.equal(seen.length,count,'reutiliza el codigo vigente');
 l=await boot();assert.equal(l.info().code,'ABCD-2345','el codigo sobrevive al reinicio');
 answer=()=>({status:'pending'});await l.check();assert(none(l));
 // Comprobantes que no valen
 for(const [why,make] of Object.entries({'otra clave':active({},other),'otro equipo':active({device:'otro'}),'otro producto':active({product:'otro'}),'otra version':active({v:2}),'perpetua falsa':active({expires:null}),'sin fecha':active({expires:undefined}),
  'alterado':()=>{const [p,s]=sign(valid({expires:clock-1})).split('.'),x=JSON.parse(Buffer.from(p,'base64url'));x.expires=clock+day;return {status:'active',license:Buffer.from(JSON.stringify(x)).toString('base64url')+'.'+s}},'basura':()=>({status:'active',license:'a.b'}),'vacio':()=>({status:'active'})})){answer=make;await l.check();assert(none(l),why)}
 answer=active();changes=0;await l.check();assert(has(l)&&changes===1);assert.equal(l.info().code,'');
 await assert.rejects(l.begin(),/Ya has iniciado/);
 // Un comprobante sin enlace no lo activa
 answer=active({rights:['port']});await l.check();assert(!l.can('link'));answer=active();await l.check();
 // Sin conexion: aguanta hasta la fecha y ni un dia mas. Atrasar el reloj no la alarga.
 down=true;l=await boot();assert(has(l));clock+=29*day;l.tick();await l.check();assert(has(l));
 clock+=2*day;l.tick();await l.check();assert(none(l));assert.equal(l.info().end,'offline');
 clock-=10*day;l.tick();assert(none(l),'reloj atrasado');await new Promise(r=>setTimeout(r,40));assert(none(await boot()),'reloj atrasado tras reiniciar');
 down=false;answer=active();l=await boot();l.tick();await l.check();assert(has(l),'renueva al volver la conexion, tambien con el reloj atrasado');
 // Un pago en espera no cambia nada. Un plan terminado apaga PRO y vuelve solo al renovar.
 answer=()=>({status:'wait'});await l.check();assert(has(l));
 answer=()=>({status:'ended'});await l.check();assert(none(l));assert.equal(l.info().end,'ended');assert(none(await boot()));
 answer=active();l=await boot();await l.check();assert(has(l),'vuelve al renovar');
 // Cancelar una activacion nueva conserva la anterior.
 answer=()=>({status:'ended'});await l.check();await l.begin();assert(l.info().code);l.cancel();assert.equal(l.info().code,'');answer=active();await l.check();assert(has(l),'cancelar no pierde la licencia');
 // Enlace personalizado: lo decide la web, se recuerda al abrir y solo se avisa si cambia la direccion.
 {
  let at='192.168.1.20:7123',names={};const links=()=>seen.filter(x=>x[0].endsWith('/enlace')).map(x=>x[1]);
  const web=b=>'address' in b?(b.name==='ocupado'?{status:'taken'}:{status:'done',name:names.a=b.name??names.a??''}):{status:'active',link:names.a||'',license:sign(valid())};
  answer=web;const open=async()=>{const x=await boot('a',{address:()=>at});await x.check();return x},rest=()=>new Promise(r=>setTimeout(r,60));
  l=await open();const before=links().length;l.tick();await rest();assert.equal(links().length,before,'sin enlace no se manda la direccion');
  for(const bad of ['ab','con espacio','ñandu','-ana','a--b','x'.repeat(25)])await assert.rejects(l.setLink(bad),/3 a 24/);assert.equal(links().length,before);
  await assert.rejects(l.setLink('ocupado'),/disponible/);assert.equal(l.info().link,'');
  await l.setLink(' Sala ');assert.equal(l.info().link,'sala');assert.deepEqual(Object.keys(links().at(-1)).sort(),['address','name','secret']);
  let n=links().length;l.tick();await rest();assert.equal(links().length,n,'la misma direccion no se repite');
  at='192.168.1.31:7123';l.tick();await rest();assert.equal(links().length,n+1);assert.deepEqual([links().at(-1).address,links().at(-1).name],[at,undefined]);
  at=at.replace(':7123',':8291');l.tick();await rest();assert.equal(links().length,n+2);assert.equal(links().at(-1).address,at,'nuevo puerto sin cambiar de red');
  at='';l.tick();await rest();assert.equal(links().length,n+2,'sin red no avisa');
  // Un fallo se reintenta a los 30 s, no cada segundo.
  at='192.168.1.40:7123';down=true;l.tick();await rest();n=links().length;l.tick();await rest();assert.equal(links().length,n);await assert.rejects(l.setLink('otro'),/contactar/);assert.equal(l.info().link,'sala');
  down=false;clock+=31000;l.tick();await rest();assert.equal(links().at(-1).address,at);
  // Al abrir de nuevo se recuerda y se avisa una vez. Quitarlo en la web lo quita aqui.
  l=await boot('a',{address:()=>at});assert.equal(l.info().link,'sala');n=links().length;l.tick();await rest();assert.equal(links().length,n+1);
  names.a='';await l.check();assert.equal(l.info().link,'');await l.setLink('sala');await l.setLink('');assert.equal(l.info().link,'');
  // Una comprobacion que salio antes de elegir el nombre no lo borra.
  let free;const slow=new Promise(r=>free=r);answer=b=>'address' in b?web(b):slow;const late=l.check();await rest();await l.setLink('sala');free({status:'active',link:'',license:sign(valid())});await late;assert.equal(l.info().link,'sala','comprobacion atrasada');
  // Sin PRO no hay enlace.
  answer=()=>({status:'ended'});await l.check();assert.equal(l.info().link,'');await assert.rejects(l.setLink('sala'),/Inicia sesión/);
  answer=active();l=await boot();await l.check();assert(has(l));
 }
 // El registro dice por que falla, sin copiar mensajes libres.
 {
  const lines=[],go=async request=>{const x=await boot('a',{log:t=>lines.push(t),...(request&&{request})});lines.length=0;await x.check();return lines[0]},fail=e=>async()=>{throw e};
  down=true;assert.equal(await go(),'licencia sin comprobar servicio 503');down=false;
  answer=()=>({status:'active',license:'a.b'});assert.equal(await go(),'licencia sin comprobar licencia no valida');answer=active();
  assert.equal(await go(fail(new TypeError('fetch failed'))),'licencia sin comprobar sin conexion');
  assert.equal(await go(fail(new DOMException('x','TimeoutError'))),'licencia sin comprobar sin respuesta');
  assert.equal(await go(async()=>new Response('<html>')),'licencia sin comprobar respuesta no valida');
  assert.equal(await go(fail(Error('ruta C:/privada y direccion'))),'licencia sin comprobar error');
 }
 // Cuenta: gratis o PRO, nombre, otros PC y sin conexion. Nada de esto se guarda en el disco.
 {
  const base={status:'done',email:'a@b.test',name:'Ana',pro:false,plan:'free',renews:null,cancelling:false,overdue:false,max:3,devices:[{id:'1',name:'PC',seen:1,own:true}]};let web={...base},plan=()=>({status:'ended'});
  const serve=b=>{const route=seen.at(-1)[0].split('/').at(-1);if(route!=='cuenta')return plan();if(b.name!==undefined)web.name=b.name;if(b.remove)web.devices=web.devices.filter(d=>d.id!==b.remove);return web};
  const x=await boot('cuenta');assert.equal(x.info().signed,false);assert.equal(x.info().account,null);const n=sockets;await assert.rejects(x.account(),/Inicia sesión/);assert.equal(sockets,n);
  answer=serve;await x.begin();assert.equal(x.info().signed,false);await assert.rejects(x.account(),/Inicia sesión/);await x.check();
  assert(x.info().signed&&none(x));assert.equal(x.info().end,'free','una cuenta gratis no ha perdido ningun plan');
  await x.account();assert.equal(x.info().account.email,'a@b.test');assert(!/secret|token/.test(JSON.stringify(x.info())),'el panel no recibe el secreto');
  await x.account({name:'Eva'});assert.equal(x.info().account.name,'Eva');assert.deepEqual(Object.keys(seen.at(-1)[1]).sort(),['name','secret']);
  // Comprar y terminar en la web se nota al momento.
  web={...base,pro:true,plan:'month',renews:clock+30*day};plan=active();await x.account();assert(has(x));
  down=true;await assert.rejects(x.account(),/contactar/);assert.equal(x.info().account,null);assert(x.info().signed&&has(x),'sin conexion PRO sigue');down=false;
  assert(!fs.readFileSync(path.join(dir,'cuenta')).map(b=>b^90).toString().includes('a@b.test'),'el correo no se guarda');
  web={...base};plan=()=>({status:'ended'});await x.account();assert(none(x));assert.equal(x.info().end,'ended');
  // La respuesta lenta de antes no pisa a la nueva, ni aparece tras cerrar la sesion.
  let free;const slow=new Promise(r=>free=r);answer=()=>slow;const late=x.account();await new Promise(r=>setTimeout(r,40));answer=serve;await x.account({name:'Nueva'});free({...base,name:'Vieja'});await late;assert.equal(x.info().account.name,'Nueva');
  answer=()=>({status:'removed'});await x.account();assert(!x.info().signed&&!x.info().account);assert.equal(x.info().end,'removed');
  assert.equal(x.page('en'),url+'/en/cuenta');assert.equal(x.page('es'),url+'/es/cuenta');answer=active();
 }
 // Codigo caducado
 answer=()=>({status:'ended'});await l.check();await l.begin();clock+=1800000;l.tick();assert.equal(l.info().code,'');
 // Retirado desde la cuenta
 answer=active();await l.check();answer=()=>({status:'removed'});await l.check();assert(none(l));assert.equal(l.info().end,'removed');
 // De por vida: no caduca sin conexion. Quitarlo de este PC libera la plaza.
 await l.begin();answer=active({plan:'once',expires:null});await l.check();clock+=4000*day;down=true;l=await boot();l.tick();await l.check();assert(has(l),'de por vida');
 await assert.rejects(l.remove(),/conexión/);assert(has(l));down=false;await l.remove();assert(none(l));assert.equal(seen.at(-1)[0],'/api/licencias/baja');assert(none(await boot()));
 // El archivo va cifrado. Copiado a otro usuario o estropeado, vuelve a Free sin fallar.
 await l.begin();answer=active();await l.check();const raw=fs.readFileSync(path.join(dir,'a'));assert(!raw.includes('secret'));
 fs.writeFileSync(path.join(dir,'b'),'roto');assert(none(await boot('b')));
 // Windows cambia la clave: se vuelve a cifrar sola y no se pierde nada.
 rotate=true;writes=0;assert(has(await boot()));assert.equal(writes,1);rotate=false;assert(has(await boot()));
 // Guardados seguidos: queda escrito el ultimo, aunque cifrar tarde distinto cada vez.
 answer=()=>({status:'ended'});await l.check();
 for(let i=0;i<8;i++){await l.begin();l.cancel()}await l.begin();const code=l.info().code;assert(code);assert.equal((await boot()).info().code,code);
 console.log('PASS: activacion, firma, equipo, producto, sin conexion, reloj, pago en espera, fin, cancelar, baja, de por vida y archivo dañado');

 // Sin cuenta funciona todo: main.js no pregunta por la cuenta para nada que no sea el enlace.
 const text=fs.readFileSync(path.join(__dirname,'app/main.js'),'utf8');assert(!/\bPRO\b|\bcan\(/.test(text));assert.deepEqual(rights,['link']);
 console.log('PASS: todo libre sin cuenta');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{service.close();service.closeAllConnections();fs.rmSync(dir,{recursive:true,force:true})});
