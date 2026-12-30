'use strict';
// Idiomas de más. El español y el inglés van dentro; el resto se descarga de la web al elegirlo y queda guardado en este PC.
const fs=require('node:fs'),path=require('node:path');
const isTag=x=>typeof x==='string'&&/^[a-z]{2,3}(-[A-Za-z]{2,8})?$/.test(x);
const short=(x,max)=>typeof x==='string'&&!!x.trim()&&x.length<=max&&!x.includes('<');
const marks=s=>(s.match(/\{\d\}/g)||[]).sort().join();
// Lo que no encaje se descarta y se ve en inglés. Sin «<», ningún texto puede convertirse en HTML.
const clean=texts=>Object.fromEntries(Object.entries(texts&&typeof texts==='object'?texts:{}).slice(0,3000).filter(([k,v])=>short(v,1500)&&marks(k)===marks(v)));
function create({url,file,version,request=fetch,log=()=>{}}){
 let pack=null,list=null;const cached=new Map(),pending=new Map();
 async function get(name){
  const res=await request(url+'/idiomas/'+name+'.json',{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error('servicio '+res.status);
  const text=await res.text();if(text.length>600000)throw Error('tamaño');
  return JSON.parse(text)
 }
 const usable=x=>x&&isTag(x.lang)&&Object.keys(x.texts).length?x:null;
 const local=()=>[...cached.values()].map(({lang:tag,name})=>({tag,name:name||tag}));
 function restore(x){
  const copy=usable({lang:x.lang,version:x.version,texts:clean(x.texts)});
  if(copy)cached.set(copy.lang,{...copy,name:short(x.name,40)?x.name:copy.lang});
  return copy
 }
 try{
  const x=JSON.parse(fs.readFileSync(file,'utf8'));
  if(Array.isArray(x.others))for(const other of x.others.slice(-11))if(other)restore(other);
  pack=restore(x)
 }catch{}
 function select(next){
  const name=list?.find(x=>x.tag===next.lang)?.name||cached.get(next.lang)?.name||next.lang;
  const others=[...cached.values()].filter(x=>x.lang!==next.lang).slice(-11);
  const saved={...next,name};
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file+'.tmp',JSON.stringify({...saved,others}));fs.renameSync(file+'.tmp',file);
  cached.clear();for(const item of [...others,saved])cached.set(item.lang,item);
  pack=next
 }
 async function fetchPack(tag){
  if(pending.has(tag))return pending.get(tag);
  const job=get(tag).then(data=>{
   const next=usable({lang:tag,version,texts:clean(data)});
   if(!next)throw Error('vacio');
   return next
  }).finally(()=>pending.delete(tag));
  pending.set(tag,job);return job
 }
 return {
  current:()=>pack,
  pack:tag=>pack&&pack.lang===tag?pack:null,
  async list(){
   if(list)return list;
   try{const all=(await get('lista')).filter(x=>isTag(x.tag)&&short(x.name,40));if(!all.length)throw Error('vacio');return list=all.slice(0,300).map(({tag,name})=>({tag,name}))}
   catch{if(cached.size)return local();throw Error('Hay más idiomas con conexión a internet.')}
  },
  // Con otra versión de la app puede haber textos nuevos: se usa lo guardado y se renueva sin esperar.
  async use(tag){
   if(!isTag(tag))throw Error('Idioma no válido.');
   if(cached.has(tag)){
    if(pack?.lang!==tag){
     const {lang,version,texts}=cached.get(tag);
     select({lang,version,texts})
    }
    if(pack.version!==version){
     const old=pack;
     fetchPack(tag).then(next=>{if(pack===old)select(next)}).catch(()=>log('idioma sin renovar'))
    }
    return
   }
   try{select(await fetchPack(tag))}catch{log('idioma sin descargar');throw Error('No se pudo descargar el idioma. Revisa la conexión a internet.')}
  }
 }
}
module.exports={create};
