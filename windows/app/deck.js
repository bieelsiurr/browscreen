'use strict';
// Botones en el móvil. El móvil solo recibe nombre, icono y color, y solo puede pulsar botones creados en el PC.
// La clave viaja dentro del QR, detrás de #, y no pasa nunca por la red: cada pulsación va firmada con ella.
const crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
// side: columnas y filas como mucho. longest: segundos que se puede mantener pulsado un botón.
const side=6,most=5,longest=300;
const icons={play:'LuPlay',pause:'LuPause',next:'LuSkipForward',prev:'LuSkipBack',up:'LuVolume2',down:'LuVolume1',mute:'LuVolumeX',mic:'LuMic',micoff:'LuMicOff',music:'LuMusic',camera:'LuCamera',video:'LuVideo',record:'LuCircleDot',live:'LuRadio',cut:'LuScissors',scene:'LuLayers',monitor:'LuMonitor',game:'LuGamepad2',chat:'LuMessageCircle',people:'LuUsers',globe:'LuGlobe',app:'LuAppWindow',folder:'LuFolder',keyboard:'LuKeyboard',bell:'LuBell',star:'LuStar',heart:'LuHeart',bolt:'LuZap',light:'LuLightbulb',clock:'LuClock',coffee:'LuCoffee',lock:'LuLock',power:'LuPower',flag:'LuFlag'};
const colors={green:'#10503e',blue:'#0b4fa8',violet:'#4a25bd',pink:'#86207a',red:'#a5233f',orange:'#8a3d06',grey:'#3a4245'};
// Códigos de tecla de Windows.
const media={play:179,next:176,prev:177,mute:173,up:175,down:174};
// Solo tiene sentido mantener un atajo o el volumen.
const holds=b=>b.kind==='keys'||b.kind==='media'&&(b.media==='up'||b.media==='down');
const kinds=['media','keys','web','app','scene','obs'];
const own=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
const text=(v,max)=>typeof v==='string'&&v.length<=max&&!/[\u0000-\u001f\u007f]/.test(v);
const token=n=>crypto.randomBytes(n).toString('hex');
function web(v){try{const u=new URL(v);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password}catch{return false}}
// known dice qué programas se han elegido en el cuadro de Windows. Una ruta escrita de otra forma no vale.
function button(b,known){
 if(b===null)return null;
 const bad=()=>{throw Error('Botón no válido.')};
 if(!b||typeof b!=='object'||!/^[0-9a-f]{12}$/.test(b.id)||!text(b.name,24)||!own(icons,b.icon)||!own(colors,b.color)||!kinds.includes(b.kind))bad();
 const x={id:b.id,name:b.name,icon:b.icon,color:b.color,kind:b.kind};
 if(b.kind==='media'){if(!own(media,b.media))bad();x.media=b.media}
 if(b.kind==='keys'){
  if(!Array.isArray(b.keys)||b.keys.length>5||!b.keys.every(k=>Number.isInteger(k)&&k>7&&k<255)||new Set(b.keys).size!==b.keys.length||!text(b.label,60))bad();
  x.keys=[...b.keys];x.label=b.label
 }
 if(b.kind==='web'){if(b.url!==''&&(!text(b.url,2000)||!web(b.url)))throw Error('Escribe una dirección que empiece por https://');x.url=b.url}
 if(b.kind==='app'){if(b.path!==''&&(!text(b.path,1000)||!known(b.path)))bad();x.path=b.path}
 if(b.kind==='obs'){
  if(!['scene','mute','record','stream'].includes(b.action)||!text(b.target,256))bad();
  x.action=b.action;x.target=['scene','mute'].includes(b.action)?b.target:''
 }
 if(b.kind==='scene'){if(!text(b.scene,32))bad();x.scene=b.scene}
 if(b.hold!==undefined&&(!Number.isInteger(b.hold)||b.hold<0||b.hold>longest))bad();
 if(b.hold&&holds(x))x.hold=b.hold;
 return x
}
function clean(pages,known=()=>false){
 if(!Array.isArray(pages)||!pages.length||pages.length>most)throw Error('Botón no válido.');
 const seen=new Set();
 return pages.map(p=>{
  // Hasta la 0.4.29 una página era una lista de seis, que el móvil enseñaba en dos columnas.
  if(Array.isArray(p)&&p.length===6)p={cols:2,rows:3,list:p};
  if(!p||![p.cols,p.rows].every(n=>Number.isInteger(n)&&n>0&&n<=side)||!Array.isArray(p.list)||p.list.length!==p.cols*p.rows)throw Error('Botón no válido.');
  return {cols:p.cols,rows:p.rows,list:p.list.map(b=>{const x=button(b,known);if(x&&seen.has(x.id))throw Error('Botón no válido.');if(x)seen.add(x.id);return x})}
 })
}
const first=t=>[[['Reproducir','Play'],'play','green','play'],[['Anterior','Previous'],'prev','grey','prev'],[['Siguiente','Next'],'next','grey','next'],[['Silencio','Mute'],'mute','red','mute'],[['Bajar','Down'],'down','blue','down'],[['Subir','Up'],'up','blue','up']]
 .map(([name,icon,color,key])=>({id:token(6),name:t(...name),icon,color,kind:'media',media:key,...(/^(up|down)$/.test(key)&&{hold:10})}));
const sign=(key,salt,turn,body)=>crypto.createHmac('sha256',Buffer.from(key,'hex')).update(salt+'|'+turn+'|'+body).digest('hex');
const same=(a,b)=>typeof a==='string'&&a.length===b.length&&crypto.timingSafeEqual(Buffer.from(a),Buffer.from(b));
function create({file='',vault=null,run,obsStatus=()=>null,hold=async()=>()=>{},t=es=>es,lang=()=>'es',log=()=>{},now=Date.now}){
 let pages=clean([first(t)]),phone=null,offer=null,asking=null,refused='',seen=0,saving=Promise.resolve();
 // Cambia en cada arranque: un mensaje copiado de otro día no vale.
 const salt=token(16),turns=new Map(),picked=new Set();
 let presses=[],fails={n:0,until:0};
 const known=p=>picked.has(p);
 async function load(){
  if(!vault)return;
  try{
   const x=JSON.parse((await vault.decryptStringAsync(fs.readFileSync(file))).result);
   for(const b of x.pages.flatMap(p=>p.list||p))if(b?.kind==='app')picked.add(b.path);
   pages=clean(x.pages,known);
   if(/^[0-9a-f]{32}$/.test(x.phone?.key)&&text(x.phone.name,30))phone={key:x.phone.key,name:x.phone.name}
  }catch(e){if(e.code!=='ENOENT'){log('botones ilegibles');try{fs.copyFileSync(file,file+'.old')}catch{}}}
 }
 function save(){
  if(!vault)return Promise.resolve();
  const data=JSON.stringify({pages,phone});
  return saving=saving.catch(()=>{}).then(async()=>{
   const sealed=await vault.encryptStringAsync(data);
   fs.mkdirSync(path.dirname(file),{recursive:true});
   fs.writeFileSync(file+'.tmp',sealed);fs.renameSync(file+'.tmp',file)
  })
 }
 const face=()=>pages.map(p=>({cols:p.cols,rows:p.rows,list:p.list.map(b=>b&&{id:b.id,name:b.name,icon:b.icon,color:colors[b.color],...(b.kind==='obs'&&{obs:obsStatus(b)}),...(b.hold&&{hold:b.hold})})}));
 const find=id=>pages.flatMap(p=>p.list).find(b=>b?.id===id);
 // Lo que está pulsado ahora. Se suelta al levantar el dedo, al llegar a su tiempo, si el móvil deja de contestar o al cambiar el botón.
 const held=new Map();let watch=null;
 function release(id){
  const h=held.get(id);if(!h)return;
  held.delete(id);if(!held.size){clearInterval(watch);watch=null}
  h.job.then(free=>free()).catch(()=>{})
 }
 const drop=(keep=()=>false)=>{for(const [id,h] of [...held])if(!keep(id,h))release(id)};
 async function press(b){
  const h={until:now()+b.hold*1000,alive:now(),as:JSON.stringify(b),job:Promise.resolve().then(()=>hold(b,b.hold*1000))};
  held.set(b.id,h);
  watch??=setInterval(()=>drop((id,h)=>now()<h.until&&now()-h.alive<2500),100);
  try{await h.job}catch(e){if(held.get(b.id)===h)release(b.id);throw e}
 }
 const tidy=()=>{if(offer&&offer.until<=now())offer=null;if(asking&&asking.until<=now())asking=null};
 // Contesta [código, texto]. 409: empezar con esta marca. 202: falta permitirlo en el PC. 403: hay que volver a escanear.
 async function handle(m){
  tidy();
  if(m.s!==salt)return [409,salt];
  if(now()<fails.until)return [429,''];
  if(typeof m.b!=='string'||m.b.length>300||!Number.isSafeInteger(m.t)||m.t<1)return [400,''];
  const who=[phone,asking,offer].find(x=>x&&same(m.m,sign(x.key,salt,m.t,m.b)));
  if(!who){
   if(refused&&same(m.m,sign(refused,salt,m.t,m.b)))return [403,'no'];
   if(++fails.n>=20)fails={n:0,until:now()+10000};
   return [403,'']
  }
  fails.n=0;
  // Cada mensaje vale una sola vez.
  if(m.t<=(turns.get(who.key)||0))return [400,''];
  turns.set(who.key,m.t);
  let x;try{x=JSON.parse(m.b)}catch{return [400,'']}
  if(who===offer&&who!==phone){asking={key:offer.key,id:token(6),name:['iPhone','iPad','Android'].includes(x.name)?x.name:t('Otro dispositivo','Another device'),until:now()+60000};offer=null;return [202,'']}
  if(who===asking)return [202,''];
  seen=now();
  if(x.do==='up'){release(x.id);return [200,'']}
  if(x.do==='keep'){const h=held.get(x.id);if(!h||now()>=h.until)return [410,''];h.alive=now();return [200,'']}
  if(x.do==='press'||x.do==='down'){
   const b=find(x.id);
   if(!b||x.do==='down'&&!b.hold)return [404,''];
   if(held.has(b.id))return [200,''];
   presses=presses.filter(p=>p>now()-1000);
   if(presses.length>=12)return [429,''];
   presses.push(now());
   try{const result=await (x.do==='down'?press(b):run(b,()=>phone===who&&find(b.id)===b));return [result==='pending'?202:200,'']}catch{return [500,'']}
  }
  // Una página abierta desde antes de la 0.4.30 no entiende la cuadrícula. Con otro idioma se vuelve a cargar sola.
  if(x.p!==2)return [200,JSON.stringify({v:'',lang:'',pages:[]})];
  const view=JSON.stringify({pages:face(),lang:lang()}),v=crypto.createHash('sha256').update(view).digest('hex').slice(0,12);
  return [200,x.v===v?'':JSON.stringify({v,...JSON.parse(view)})]
 }
 // Lo que pide la ventana del PC.
 async function command(x){
  tidy();
  if(x.do==='save'){pages=clean(x.pages,known);drop((id,h)=>JSON.stringify(find(id))===h.as);await save()}
  else if(x.do==='pair'){asking=null;refused='';offer={key:token(16),until:now()+300000};return {key:offer.key}}
  else if(x.do==='cancel'){offer=null;asking=null}
  else if(x.do==='answer'){
   if(!asking||asking.id!==x.id)throw Error('La solicitud ha caducado.');
   const was=asking;asking=null;
   if(x.allow===true){drop();phone={key:was.key,name:was.name};seen=now();log('botones permitidos');await save()}else refused=was.key
  }
  else if(x.do==='forget'){phone=null;drop();log('botones quitados');await save()}
  else if(x.do!=='get')throw Error('Acción no válida.');
  return {pages,side,most,phone:phone&&{name:phone.name,here:now()-seen<6000},asking:asking&&{id:asking.id,name:asking.name},waiting:!!offer}
 }
 return {load,handle,command,stop:()=>drop(),trust:p=>picked.add(p)}
}
module.exports={create,clean,sign,icons,colors,media,side,most,longest};
