// Banderas de la lista de idiomas, dibujadas aquí porque Windows no trae las de los emojis. Un idioma sin bandera enseña un hueco gris.
const flag=(()=>{
 const box=(c,x=0,y=0,w=24,h=18)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>';
 const rows=(...c)=>c.map((x,i)=>box(x,0,18/c.length*i,24,18/c.length)).join(''),cols=(...c)=>c.map((x,i)=>box(x,24/c.length*i,0,24/c.length)).join('');
 const star=(x,y,r,c,turn=0)=>'<path fill="'+c+'" d="M'+Array.from({length:10},(_,i)=>{const a=turn-Math.PI/2+i*Math.PI/5,k=i%2?r*.38:r;return (x+k*Math.cos(a)).toFixed(2)+' '+(y+k*Math.sin(a)).toFixed(2)}).join('L')+'z"/>';
 const line=(d,c,w)=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" fill="none"/>',dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
 const all={
  es:box('#c60b1e')+box('#ffc400',0,4.5,24,9),
  en:box('#1f3a7d')+line('M0 0l24 18M24 0L0 18','#fff',3.6)+line('M0 0l24 18M24 0L0 18','#d5203a',1.3)+line('M12 0v18M0 9h24','#fff',6)+line('M12 0v18M0 9h24','#d5203a',3.4),
  ca:box('#fcdd09')+[2,6,10,14].map(y=>box('#da121a',0,y,24,2)).join(''),
  de:rows('#1a1a1a','#dd1111','#ffce00'),fr:cols('#1f3a93','#fff','#e2293b'),it:cols('#0a8f45','#fff','#cd2b37'),nl:rows('#ae1c28','#fff','#21468b'),ru:rows('#fff','#1d4fae','#d52b1e'),pl:rows('#fff','#dc143c'),
  ja:box('#fff')+dot(12,9,5.2,'#bc002d'),
  'pt-BR':box('#109c3f')+'<path fill="#ffdf00" d="M12 2l10 7-10 7L2 9z"/>'+dot(12,9,3.9,'#1b2f87')+line('M8.4 8.2q4-.7 7.2 2','#fff',.9),
  ko:box('#fff')+'<g transform="rotate(-33 12 9)">'+dot(12,9,4.4,'#0f47af')+'<path fill="#cd2e3a" d="M7.6 9a4.4 4.4 0 018.8 0 2.2 2.2 0 01-4.4 0 2.2 2.2 0 00-4.4 0z"/></g>'+line('M3.2 5.6l2.6-3.4M4.4 6.5L7 3.1M20.8 12.4l-2.6 3.4M19.6 11.5L17 14.9M3.2 12.4l2.6 3.4M4.4 11.5L7 14.9M20.8 5.6l-2.6-3.4M19.6 6.5L17 3.1','#222',.8),
  'zh-Hans':box('#de2910')+star(5.4,5.6,3.2,'#ffde00')+[[10.4,2.6],[12.4,4.8],[12.4,7.8],[10.4,9.9]].map(([x,y])=>star(x,y,1.1,'#ffde00',.4)).join(''),
  tr:box('#e30a17')+dot(9.2,9,4.5,'#fff')+dot(10.4,9,3.6,'#e30a17')+star(14.6,9,2.3,'#fff',-.3)
 };
 return tag=>Object.hasOwn(all,tag)?'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 18">'+all[tag]+'</svg>')+'")':'none'
})();
