// Idiomas que se descargan: web/public/idiomas. Comprueba los archivos y dice qué falta por traducir.
//   node tests/idiomas.cjs                 revisa todos. Falla si un texto es peligroso o pierde un valor {0}
//   node tests/idiomas.cjs fr              escribe los textos que faltan en francés, numerados, con su versión en inglés
//   node tests/idiomas.cjs fr archivo.txt  añade las traducciones: una por línea, en el mismo orden
// Los textos que falten se ven en inglés.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),src=path.join(root,'windows'),dir=path.join(root,'web/public/idiomas');
const read=f=>fs.readFileSync(path.join(src,f),'utf8'),value=x=>vm.runInNewContext('('+x+')');
const texts={},add=(es,en)=>{if(!(es in texts))texts[es]=en};
const lang=read('ui/lang.js');
for(const [es,en] of Object.entries(value(/const EN=(\{[\s\S]*?\n\});/.exec(lang)[1])))add(es,en);
for(const [file,re] of [['ui/receiver.html',/const EN=(\{.*\});/],['ui/deck.html',/var EN=(\{.*\});/]])for(const [es,en] of Object.entries(value(re.exec(read(file))[1])))add(es,en);
for(const file of ['app/main.js','app/deck.js'])for(const m of read(file).matchAll(/\bt\('((?:[^'\\\n]|\\.)*)','((?:[^'\\\n]|\\.)*)'/g))add(value("'"+m[1]+"'"),value("'"+m[2]+"'"));
const keys=Object.keys(texts),marks=s=>(s.match(/\{\d\}/g)||[]).sort().join();
const list=JSON.parse(fs.readFileSync(path.join(dir,'lista.json'),'utf8')),load=tag=>{try{return JSON.parse(fs.readFileSync(path.join(dir,tag+'.json'),'utf8'))}catch{return {}}};
const [tag,file]=process.argv.slice(2),missing=x=>keys.filter(k=>!(k in x));
if(tag){
 const have=load(tag),need=missing(have);
 if(!file)console.log(need.map((k,i)=>(i+1)+'\t'+k+'\t'+texts[k]).join('\n'));
 else{
  const lines=fs.readFileSync(file,'utf8').replace(/\r/g,'').replace(/\n+$/,'').split('\n');
  if(lines.length!==need.length)throw Error('Hay '+lines.length+' líneas y faltan '+need.length+' textos');
  need.forEach((k,i)=>{if(marks(k)!==marks(lines[i]))throw Error('Línea '+(i+1)+': valores distintos de '+k);have[k]=/^\s*/.exec(k)[0]+lines[i].trim()+/\s*$/.exec(k)[0]});
  fs.writeFileSync(path.join(dir,tag+'.json'),'{\n'+Object.entries(have).map(([k,v])=>JSON.stringify(k)+':'+JSON.stringify(v)).join(',\n')+'\n}\n')
 }
}else{
 let bad=0;const files=fs.readdirSync(dir).filter(f=>f!=='lista.json').map(f=>f.slice(0,-5));
 for(const x of new Set([...files,...list.map(x=>x.tag)])){
  const have=load(x),wrong=Object.entries(have).filter(([k,v])=>typeof v!=='string'||!v.trim()||v.length>1500||v.includes('<')||marks(k)!==marks(v));
  if(!files.includes(x)||!list.some(y=>y.tag===x&&y.name)||wrong.length){bad++;console.log('FALLO',x,wrong.slice(0,5))}
  if(missing(have).length)console.log('AVISO  '+x+': faltan '+missing(have).length+' textos. Se verán en inglés')
 }
 if(bad)process.exit(1);console.log('PASS: '+list.length+' idiomas para descargar, '+keys.length+' textos')
}
