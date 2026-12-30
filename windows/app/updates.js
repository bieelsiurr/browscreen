'use strict';
const crypto=require('node:crypto'),fs=require('node:fs/promises'),path=require('node:path');
const current=require('./package.json').version;
function requireValid(value){if(!value)throw Error('Actualización no válida.')}
function newer(v){
 requireValid(typeof v==='string'&&/^(0|[1-9]\d{0,4})(\.(0|[1-9]\d{0,4})){2}$/.test(v));
 const parts=current.split('.').map(Number);
 return v.split('.').map((x,i)=>Number(x)-parts[i]).find(x=>x!==0)>0;
}
async function read(url,limit,request,timeout,consume){
 const res=await request(url,{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(timeout)});
 requireValid(res.status===200&&res.body&&Number(res.headers.get('content-length'))<=limit);
 const chunks=[];let total=0;
 for await(const part of res.body){
  total+=part.length;requireValid(total<=limit);
  if(consume)await consume(part);else chunks.push(part);
 }
 return consume?total:Buffer.concat(chunks,total);
}
async function check(config,request=fetch){
 const url=new URL(config.feed);
 requireValid(url.protocol==='https:'&&!url.username&&!url.password);
 const key=crypto.createPublicKey(config.publicKey);
 requireValid(key.asymmetricKeyType==='ed25519');
 const envelope=JSON.parse((await read(url,16384,request,12000)).toString());
 const payload=Buffer.from(envelope.payload,'base64');
 requireValid(crypto.verify(null,payload,key,Buffer.from(envelope.signature,'base64')));
 const m=JSON.parse(payload.toString());
 requireValid(m.product==='browscreen-beta-win-x64'&&Number.isSafeInteger(m.expires)&&m.expires>Date.now());
 if(!newer(m.version))return null;
 requireValid(Number.isSafeInteger(m.size)&&m.size>0&&m.size<=256*1024*1024&&typeof m.sha256==='string'&&/^[a-f0-9]{64}$/i.test(m.sha256));
 const name='Browscreen-'+m.version+'-win-x64-Setup.exe';
 return {version:m.version,name,url:new URL(name,url),size:m.size,sha256:m.sha256.toLowerCase(),expires:m.expires};
}
// Aviso mientras no hay canal firmado. La web solo dice el número de la última versión, o nada con la descarga cerrada.
// Aquí no se descarga ni se ejecuta nada: el usuario baja el instalador desde la página.
async function latest(origin,request=fetch){
 const url=new URL('/api/version',origin);
 requireValid(url.protocol==='https:');
 const {version}=JSON.parse((await read(url,1024,request,8000)).toString());
 return version&&newer(version)?{version,expires:Date.now()+48*3600000}:null
}
async function download(release,folder,request=fetch){
 requireValid(release.expires>Date.now());
 // Un instalador de hasta 256 MB no debe ocupar dos copias en memoria.
 const filename=path.join(folder,release.name);
 const temp=await fs.mkdtemp(path.join(folder,'.browscreen-'));
 const partial=path.join(temp,'download.part');
 try{
  const hash=crypto.createHash('sha256');
  const out=await fs.open(partial,'wx');
  try{
   const total=await read(release.url,release.size,request,180000,async part=>{
    hash.update(part);await out.writeFile(part)
   });
   requireValid(total===release.size&&hash.digest('hex')===release.sha256&&release.expires>Date.now());
  }finally{await out.close()}
  // Publicar el archivo ya verificado sin sobrescribir descargas del usuario.
  try{await fs.link(partial,filename)}catch(e){
   if(!['ENOTSUP','ENOSYS','EPERM','EINVAL'].includes(e.code))throw e;
   await fs.copyFile(partial,filename,fs.constants.COPYFILE_EXCL)
  }
  return filename;
 }finally{
  await fs.unlink(partial).catch(()=>{});await fs.rmdir(temp).catch(()=>{})
 }
}
// El aviso se basa únicamente en un manifiesto verificado y vigente.
function notices(config,query=check){
 let next=0,pending=null,release=null;
 async function refresh(manual=false){
  if(pending)return pending;
  if(!manual&&Date.now()<next)return;
  pending=query(config).then(result=>{
   release=result;
   next=Date.now()+24*3600000;
   return result;
  }).catch(error=>{
   next=Date.now()+3600000;
   throw error;
  }).finally(()=>{pending=null});
  return pending;
 }
 return {refresh,version:()=>release&&release.expires>Date.now()?release.version:''};
}
module.exports={check,latest,download,notices};
