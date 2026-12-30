'use strict';
// Cuenta opcional. Solo hace falta para el enlace personalizado; el resto de Browscreen funciona sin ella.
// La web entrega un comprobante firmado para este equipo, que se comprueba aqui, en el proceso principal.
// Al servicio solo llegan un identificador al azar, el nombre del PC y un secreto propio de este equipo.
const crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const rights=['link'],plans=['month','year','once'];
const day=86400000;
function serviceUrl(text){
 if(!text)return null;
 const url=new URL(text);
 if(url.username||url.password||!(url.protocol==='https:'||url.protocol==='http:'&&url.hostname==='localhost'))throw Error('Servicio de licencias no válido.');
 return url.origin
}
// Devuelve la licencia si la firma es buena y es de este equipo. No mira la fecha.
function read(token,publicKey,device){
 try{
  const [payload,signature,rest]=token.split('.');
  const key=crypto.createPublicKey(publicKey),data=Buffer.from(payload,'base64url');
  if(rest!==undefined||key.asymmetricKeyType!=='ed25519'||!crypto.verify(null,data,key,Buffer.from(signature,'base64url')))return null;
  const x=JSON.parse(data.toString());
  if(x.v!==1||x.product!=='browscreen'||x.device!==device||!plans.includes(x.plan)||!Array.isArray(x.rights)||!Number.isSafeInteger(x.issued)||!(x.expires===null?x.plan==='once':Number.isSafeInteger(x.expires)))return null;
  return x
 }catch{return null}
}
// Motivo para el registro. Solo palabras fijas: un mensaje libre puede llevar rutas o direcciones.
function reason(e){
 const text=String(e?.message);
 if(/^servicio \d{3}$/.test(text)||text==='licencia no valida')return text;
 if(e?.name==='TimeoutError')return 'sin respuesta';
 if(text==='fetch failed')return 'sin conexion';
 if(text==='respuesta'||e instanceof SyntaxError)return 'respuesta no valida';
 return 'error'
}
function create({config,file,vault,name,request=fetch,now=Date.now,address=()=>'',log=()=>{},changed=()=>{}}){
 const url=serviceUrl(config.url),ready=()=>!!url&&!!config.publicKey;
 let state={},license=null,job=null,last='',lastTry=-Infinity,epoch=0;
 let loading,saving=Promise.resolve();
 // Cuenta: solo en memoria. Se pide al abrir Ajustes y al volver del navegador.
 let person=null,asked=0;
 // Enlace personalizado: direccion que ya conoce la web, ultimo fallo y cambios hechos aqui.
 let told='',linkFail=-Infinity,linkEpoch=0,linking=false;
 // Se llama una vez al abrir. El resto de acciones esperan a que termine.
 const load=()=>loading??=(async()=>{
  let again=false;
  try{
   const x=await vault.decryptStringAsync(fs.readFileSync(file)),saved=JSON.parse(x.result);
   if(typeof saved.device==='string'){state=saved;again=x.shouldReEncrypt}
  }catch(e){if(e.code!=='ENOENT')log('licencia ilegible')}
  if(state.token&&ready())license=read(state.token,config.publicKey,state.device);
  notify();
  if(again)await save().catch(()=>log('licencia sin volver a cifrar'))
 })();
 // Cifrar no es inmediato: se guarda en fila para que siempre quede escrito lo ultimo.
 function save(){
  const text=JSON.stringify(state);
  return saving=saving.catch(()=>{}).then(async()=>{
   const data=await vault.encryptStringAsync(text);
   fs.mkdirSync(path.dirname(file),{recursive:true});
   fs.writeFileSync(file+'.tmp',data);fs.renameSync(file+'.tmp',file)
  })
 }
 // Atrasar el reloj no alarga la licencia: cuenta la fecha mas alta vista.
 const time=()=>Math.max(now(),state.seen||0);
 const current=()=>license&&(license.expires===null||license.expires>time())?license:null;
 const can=right=>!!current()?.rights.includes(right);
 function notify(){
  const key=JSON.stringify(rights.filter(can));
  if(key!==last){last=key;log(current()?'cuenta conectada':'sin cuenta');changed()}
 }
 last='[]';
 async function call(route,body){return post('licencias/'+route,body)}
 async function post(route,body){
  const res=await request(url+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',credentials:'omit',signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error('servicio '+res.status);
  if(res.status===204)return {};
  const text=await res.text();
  if(text.length>8192)throw Error('respuesta');
  return JSON.parse(text)
 }
 async function check(){
  await loading;
  // Mientras se activa hay un secreto nuevo. El anterior se conserva por si se cancela.
  const mine=epoch,links=linkEpoch,secret=state.pending?.secret||state.secret;
  if(!ready()||!secret)return;
  if(job)return job;
  lastTry=now();
  return job=(async()=>{
   const x=await call('estado',{secret});
   if(mine!==epoch)return;
   if(x.status==='active'){
    const next=read(x.license,config.publicKey,state.device);
    if(!next)throw Error('licencia no valida');
    // Si el enlace ha cambiado mientras se preguntaba, vale lo de aqui.
    const link=links===linkEpoch?String(x.link||''):state.link;
    license=next;state={device:state.device,secret,token:x.license,seen:next.issued,...(link&&{link})};await save()
   }else if(x.status==='ended'){
    // Sin un plan anterior no ha terminado nada: es una cuenta gratis.
    license=null;state={device:state.device,secret,end:state.token||state.end==='ended'?'ended':'free'};await save()
   }else if(x.status==='removed'&&state.pending){
    drop('expired')
   }else if(x.status==='removed'){
    license=null;person=null;state={device:state.device,end:'removed'};await save()
   }
  // Sin conexion o con el servicio caido no cambia nada: manda la fecha de la licencia.
  })().catch(e=>log('licencia sin comprobar '+reason(e))).finally(()=>{job=null;notify()})
 }
 // Informe de un problema. Solo sale al pulsar Enviar y no necesita cuenta. El identificador evita duplicados al reintentar.
 async function report({id,text,mail,details,version,lang}){
  text=String(text||'').trim();mail=String(mail||'').trim();
  if(!url)throw Error('Todavía no se pueden enviar informes. Usa Copiar informe.');
  if(!text)throw Error('Escribe qué ha pasado.');
  if(mail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail))throw Error('Revisa el correo.');
  try{await post('informes',{id:String(id),text:text.slice(0,4000),mail:mail.slice(0,254),details:String(details||'').slice(0,16000),version,lang:lang==='en'?'en':'es'})}
  catch(e){
   log('informe sin enviar '+reason(e));
   if(e.message==='servicio 429')throw Error('Han llegado muchos informes seguidos. Prueba dentro de un rato.');
   throw Error('No se pudo enviar. Revisa la conexión a internet. Tu texto sigue aquí.')
  }
  log('informe enviado')
 }
 // La web guarda la direccion local de este PC solo si hay un enlace. Se envia al abrir y cuando cambia.
 async function tell(){
  const at=address();
  if(!can('link')||!state.link||!at||at===told||linking||Math.abs(now()-linkFail)<30000)return;
  const mine=epoch,links=linkEpoch;linking=true;
  try{
   const x=await call('enlace',{secret:state.secret,address:at});
   if(mine!==epoch||links!==linkEpoch)return;
   if(x.status==='done'){told=at;if(x.name!==state.link){state={...state,link:x.name};await save()}}
   else{linkFail=now();check()}
  }catch(e){linkFail=now();log('enlace sin avisar '+reason(e))}finally{linking=false}
 }
 // Datos de la cuenta. Con change.name cambia el nombre y con change.remove quita otro PC. El plan solo se cambia en la web.
 async function account(change={}){
  await loading;
  if(!state.secret||state.pending)throw Error('Inicia sesión para ver tu cuenta.');
  const mine=epoch,turn=++asked;let x;
  try{x=await call('cuenta',{secret:state.secret,...change})}catch(e){log('cuenta '+reason(e));if(turn===asked)person=null;throw Error('No se pudo contactar con Browscreen. Revisa la conexión a internet.')}
  if(mine!==epoch||turn!==asked)return;
  if(x.status==='removed'){person=null;await check();return}
  if(x.status!=='done'||typeof x.email!=='string'||!Array.isArray(x.devices))throw Error('No se pudo leer tu cuenta.');
  person={email:x.email,name:String(x.name||''),max:Number.isSafeInteger(x.max)?x.max:3,
   devices:x.devices.slice(0,20).map(d=>({id:String(d.id),name:String(d.name),own:d.own===true}))};
  // Si la web ya permite el enlace, se aplica ahora y no en la siguiente comprobacion.
  if((x.pro===true)!==!!current())await check()
 }
 const page=lang=>{if(!url)throw Error('Las cuentas todavía no están abiertas.');return url+'/'+(lang==='en'?'en':'es')+'/cuenta'};
 async function setLink(text){
  await loading;
  if(!can('link'))throw Error('Inicia sesión para elegir un enlace.');
  const name=text.trim().toLowerCase(),at=address(),mine=epoch;
  if(name&&!/^(?!.*--)[a-z0-9][a-z0-9-]{1,22}[a-z0-9]$/.test(name))throw Error('Usa de 3 a 24 letras sin tilde, números o guiones.');
  let x;
  try{x=await call('enlace',{secret:state.secret,name,address:at})}catch(e){log('enlace '+reason(e));throw Error('No se pudo contactar con Browscreen. Revisa la conexión a internet.')}
  if(mine!==epoch)return;
  if(x.status==='taken')throw Error('Ese nombre no está disponible. Prueba con otro.');
  if(x.status!=='done'){check();throw Error('No se pudo guardar el enlace.')}
  linkEpoch++;told=at;state={...state,link:x.name};await save()
 }
 // Se llama a menudo. Pregunta cada 3 s mientras se activa y dos veces al dia el resto.
 function tick(){
  if(state.token&&now()-(state.seen||0)>3600000){state.seen=now();save().catch(()=>{})}
  notify();
  if(state.pending&&state.pending.expires<=now()){epoch++;drop('expired');return}
  tell();
  if((state.secret||state.pending)&&Math.abs(now()-lastTry)>=(state.pending?3000:current()?day/2:3600000))check()
 }
 async function begin(lang='es'){
  await loading;
  if(!ready())throw Error('Las cuentas todavía no están abiertas.');
  if(current())throw Error('Ya has iniciado sesión en este PC.');
  if(!await vault.isAsyncEncryptionAvailable())throw Error('Windows no permite guardar la licencia de forma segura.');
  if(!(state.pending?.expires>now()+60000)){
   const device=state.device||crypto.randomUUID(),secret=crypto.randomBytes(32).toString('base64url');
   let x;
   try{x=await call('solicitud',{secret,device,name})}catch(e){
    log('activar '+reason(e));
    // La web puede estar abierta y las cuentas todavía no.
    if(e.message==='servicio 404')throw Error('Las cuentas todavía no están abiertas.');
    throw Error('No se pudo contactar con Browscreen. Revisa la conexión a internet.')
   }
   if(!/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(x.code))throw Error('Respuesta no válida.');
   // La caducidad exacta la decide el servidor: el reloj de este PC puede ir mal.
   epoch++;state={...state,device,pending:{secret,code:x.code,expires:now()+1740000}};await save()
  }
  return url+'/'+(lang==='en'?'en':'es')+'/activar?codigo='+state.pending.code
 }
 function drop(end){const {pending,...rest}=state;state={...rest,...(end&&!rest.token&&{end})};return save().catch(()=>{})}
 function cancel(){if(state.pending){epoch++;drop()}}
 async function remove(){
  if(!state.secret||state.pending)return;
  // Primero se libera la plaza. Sin conexion, se puede hacer desde la cuenta.
  try{await call('baja',{secret:state.secret})}catch{throw Error('Hace falta conexión a internet para cerrar la sesión.')}
  epoch++;license=null;person=null;state={device:state.device};notify();await save()
 }
 function info(){
  const x=current();
  return {ready:ready(),signed:!!state.secret,account:state.secret?person:null,host:url?new URL(url).host:'',link:can('link')&&state.link||'',rights:rights.filter(can),code:state.pending?.code||'',end:x?'':state.token&&!state.pending?'offline':state.end||''}
 }
 return {load,can,info,tick,check,begin,cancel,remove,setLink,account,page,report}
}
module.exports={create,read,rights};
