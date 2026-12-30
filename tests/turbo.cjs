'use strict';
// Solo lectura. No imprime ninguna línea original ni datos de red.
const fs=require('node:fs'),path=require('node:path');
function sessions(text){
 const result=[];
 let current;
 for(const line of text.split(/\r?\n/)){
  const row=/^(\S+) (\d+\.\d+\.\d+) (.+)$/.exec(line);
  if(!row)continue;
  const [,stamp,version,event]=row,time=Date.parse(stamp);
  if(!Number.isFinite(time))continue;
  if(/^(inicio|compartir|salida|ventana cerrada|estado (Transmisión detenida|Pantallas modificadas)|medida .* · estandar)/.test(event)){current=null;continue}
  const match=/^medida (\d+) s · Rust · (\d+p) · fps (\d+) \(min \d+\) · fps decodificados (-|\d+).* · memoria (\d+) MB$/.exec(event);
  if(!match)continue;
  const [,duration,size,fps,decoded,memory]=match,start=time-duration*1000;
  if(!current||current.version!==version||current.size!==size||start-current.end>15000||time<=current.end){
   current={version,size,start,end:time,seconds:0,points:[]};result.push(current)
  }
  current.seconds+=Math.min(Number(duration),(time-current.end)/1000||Number(duration));
  current.end=time;
  current.points.push({fps:+fps,decoded,memory:+memory});
 }
 return result
}
function describe(s){
 const a=s.points,range=k=>a.map(x=>x[k]).filter(x=>x!=='-').map(Number);
 const span=v=>v.length?Math.min(...v)+'–'+Math.max(...v):'sin datos';
 return [new Date(s.start).toISOString(),s.version,s.size,s.seconds+' s',a.length+' muestras',
  'fps '+span(range('fps')),'decodificados '+span(range('decoded')),
  'MB inicio/final '+a[0].memory+'/'+a.at(-1).memory+', rango '+span(range('memory'))].join(' · ')
}
if(require.main===module){
 const file=['Browscreen','BrowscreenBeta'].map(name=>path.join(process.env.APPDATA,name,'registro.txt')).find(f=>fs.existsSync(f));
 if(!file){console.log('Sin registro local.');return}
 const logs=[file+'.old',file].map(f=>fs.existsSync(f)?fs.readFileSync(f,'utf8'):'').join('\n');
 const all=sessions(logs),long=all.filter(s=>s.seconds>1800);
 for(const s of long.length?long:all.sort((a,b)=>b.seconds-a.seconds).slice(0,3))console.log(describe(s));
 if(!long.length)console.log('Sin más de 30 minutos seguidos medidos en Turbo.');
}
module.exports={sessions,describe};
