'use strict';
// Fondos de reposo. Lo usan main.js, en la otra pantalla, y ui/profiles.jsx, en la vista previa.
const base={seconds:true,date:true,half:false,anim:true,over:false,blur:0,dim:0,font:'inter',ink:'#f5f6f6',end:'',big:false,place:'center',note:'',zone:'',city:'',goal:'',goalName:''};
const color=/^#[0-9a-f]{6}$/i,text=n=>v=>typeof v==='string'&&v.length<=n,bool=v=>typeof v==='boolean',whole=max=>v=>Number.isInteger(v)&&v>=0&&v<=max;
const rules={seconds:bool,date:bool,half:bool,anim:bool,over:bool,big:bool,blur:whole(40),dim:whole(80),ink:v=>color.test(v),end:v=>v===''||color.test(v),
 font:v=>['inter','bahn','cambria','consolas'].includes(v),place:v=>['center','left','right'].includes(v),note:text(80),city:text(40),goalName:text(40),
 goal:v=>v===''||typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(v)&&!isNaN(new Date(v)),
 zone:v=>{if(v==='')return true;if(typeof v!=='string'||v.length>40)return false;try{new Intl.DateTimeFormat('en',{timeZone:v});return true}catch{return false}}};
// Las escenas anteriores a la 0.4.25 no traen estos campos: se completan con los de fábrica.
function clean(p){
 if(!p||typeof p.desktop!=='boolean'||!Number.isInteger(p.scene)||p.scene<0||!Number.isInteger(p.delay)||p.delay<1||p.delay>3600||typeof p.color!=='string'||!color.test(p.color)||!['color','clock','image','stream'].includes(p.style)||typeof p.image!=='string'||p.image.length>1600000||(p.image&&!/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(p.image)))throw Error('Perfil no válido.');
 const out={desktop:p.desktop,scene:p.scene,delay:p.delay,color:p.color,style:p.style,image:p.image};
 for(const k in base){const v=p[k]===undefined?base[k]:p[k];if(!rules[k](v))throw Error('Perfil no válido.');out[k]=v}
 return out
}
// Escena que toca por hora entre dos momentos, o -1. Si han pasado varias, la última.
function due(list,last,now){
 let found=-1,best=last;
 list.forEach((x,i)=>{
  if(!/^\d\d:\d\d$/.test(x.from||''))return;
  const [h,m]=x.from.split(':').map(Number),at=new Date(now);at.setHours(h,m,0,0);
  if(at>now)at.setDate(at.getDate()-1);
  if(+at>best){best=+at;found=i}
 });
 return found
}
// Se envía como texto a la otra ventana, así que no puede usar nada de fuera.
function draw(root,p,labels){
 const make=(tag,name,parent)=>{const e=document.createElement(tag);e.className=name;parent.append(e);return e};
 root.textContent='';
 const view=make('div','idleView',root),clock=p.style==='clock'||p.style==='image'&&p.over,stream=p.style==='stream';
 make('style','',view).textContent='.idleView{position:absolute;inset:0;overflow:hidden;container-type:size;text-align:center;letter-spacing:normal;color:#f5f6f6;user-select:none}'+
 '.idleBack{position:absolute;inset:-6cqw;background-size:cover;background-position:center}'+
 '.idleBox{position:absolute;inset:0;padding:5cqw;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.4cqw;font-weight:700;font-size:1.7cqw;line-height:1.3}'+
 '.idleBox[data-place=left]{align-items:flex-start;justify-content:flex-end;text-align:left}.idleBox[data-place=right]{align-items:flex-end;justify-content:flex-end;text-align:right}'+
 '.idleTime{font-size:9.6cqw;font-weight:900;line-height:1.1;letter-spacing:-.02em;font-variant-numeric:tabular-nums lining-nums;white-space:nowrap}.idleBox[data-big=true] .idleTime{font-size:16cqw}.idleBox[data-big=true]{font-size:2.2cqw}'+
 '.idleTime>span{display:inline-block;position:relative;white-space:pre}.idleTime>span>b{display:inline-block;font-weight:inherit}.idleTime>span>b.old{position:absolute;left:0;top:0}.idleTime small{font-size:.28em;letter-spacing:0;margin-left:.4em}'+
 '.idleLabel{opacity:.7}.idleCards{display:flex;flex-wrap:wrap;justify-content:inherit;gap:1cqw;margin-top:1.6cqw}.idleBox[data-place=center] .idleCards{justify-content:center}'+
 '.idleCards:empty{display:none}.idleCards>div{background:#00000047;border-radius:1.4cqw;padding:.9cqw 1.6cqw;font-variant-numeric:tabular-nums;max-width:60cqw;overflow-wrap:anywhere}.idleCards span{opacity:.7;margin-right:.7em}';
 view.style.background=p.end?'linear-gradient(135deg,'+p.color+','+p.end+')':p.color;
 if(p.style==='image'&&p.image){const back=make('div','idleBack',view);if(!p.blur)back.style.inset='0';back.style.backgroundImage='url('+p.image+')';back.style.filter='blur('+p.blur/19.2+'cqw) brightness('+(100-p.dim)+'%)'}
 if(!clock&&!stream)return ()=>{};
 const box=make('div','idleBox',view);
 box.dataset.place=p.place;box.dataset.big=p.big;box.style.color=p.ink;
 box.style.fontFamily={inter:"Inter,'Segoe UI',sans-serif",bahn:"Bahnschrift,'Segoe UI',sans-serif",cambria:'Cambria,Georgia,serif',consolas:"Consolas,monospace"}[p.font];
 if(stream)make('div','idleLabel',box).textContent=labels.session;
 const time=make('div','idleTime',box),under=make('div','',box),cards=make('div','idleCards',box),start=Date.now(),still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const card=name=>{const e=make('div','',cards);if(name)make('span','',e).textContent=name;return make('b','',e)};
 const zone=clock&&p.zone?card(p.city||p.zone):null,goal=clock&&p.goal?card(p.goalName):null;
 if(clock&&p.note)card('').textContent=p.note;
 const day=new Intl.DateTimeFormat(labels.locale,{weekday:'long',day:'numeric',month:'long'}),two=n=>String(n).padStart(2,'0');
 const away=zone&&new Intl.DateTimeFormat(p.half?'en-US':labels.locale,{hour:p.half?'numeric':'2-digit',minute:'2-digit',timeZone:p.zone});
 const hour=(d,seconds)=>(p.half?d.getHours()%12||12:two(d.getHours()))+':'+two(d.getMinutes())+(seconds?':'+two(d.getSeconds()):'');
 const half=d=>p.half?(d.getHours()<12?'AM':'PM'):'';
 // Cada cifra se cambia por su cuenta: la vieja baja y se desenfoca mientras entra la nueva.
 let shown='',tail=null,timer;
 function write(value,move){
  if(value.length!==shown.length){time.textContent='';tail=null;for(const c of value)make('b','',make('span','',time)).textContent=c}
  else for(let i=0;i<value.length;i++)if(value[i]!==shown[i]){
   const slot=time.children[i],old=slot.lastChild,next=make('b','',slot);next.textContent=value[i];
   for(const e of [...slot.children])if(e!==old&&e!==next)e.remove();
   if(!move){old.remove();continue}
   const how={duration:300,easing:'cubic-bezier(0,.7,.4,1)',fill:'backwards'};
   old.className='old';old.animate([{opacity:1},{opacity:0,transform:'translateY(30%) scale(.5)',filter:'blur(.1em)'}],{...how,fill:'forwards'}).onfinish=()=>old.remove();
   next.animate([{opacity:0,transform:'translateY(-30%) scale(.5)',filter:'blur(.1em)'},{opacity:1,transform:'none',filter:'blur(0)'}],how)
  }
  shown=value
 }
 function left(ms){
  if(ms<=0)return labels.now;
  const s=Math.ceil(ms/1000),d=Math.floor(s/86400),h=Math.floor(s/3600)%24,m=Math.floor(s/60)%60;
  return d?d+' d '+h+' h':h?h+' h '+m+' min':m?m+' min':s+' s'
 }
 function tick(){
  clearTimeout(timer);
  const now=new Date(),gone=Math.floor((now-start)/1000),wait=goal?new Date(p.goal)-now:0;
  write(stream?two(Math.floor(gone/3600))+':'+two(Math.floor(gone/60)%60)+':'+two(gone%60):hour(now,p.seconds),p.anim&&!still&&!document.hidden);
  if(clock&&p.half){if(!tail)tail=make('small','',time);tail.textContent=half(now)}
  const date=day.format(now);
  under.textContent=stream?(hour(now,false)+' '+half(now)).trim():p.date?date[0].toUpperCase()+date.slice(1):'';
  if(zone)zone.textContent=away.format(now);
  if(goal)goal.textContent=left(wait);
  // En teles OLED conviene que nada quede fijo: todo se mueve un poco cada minuto.
  if(labels.drift){const m=Math.floor(now/60000);box.style.transform='translate('+[0,.6,1,.6,0,-.6,-1,-.6][m%8]+'cqw,'+[0,.5,.9,.5,0,-.5,-.9][m%7]+'cqh)'}
  const often=stream||p.seconds||goal&&wait>0&&wait<120000;
  timer=setTimeout(tick,often?1000-(stream?(now-start)%1000:now%1000):60000-now%60000)
 }
 // Con la ventana oculta los relojes se frenan. Al volver se pone en hora y entra con suavidad.
 const back=()=>{if(document.hidden)return;tick();if(labels.drift&&p.anim&&!still)box.animate([{opacity:0,filter:'blur(15px)',scale:1.2},{opacity:1,filter:'blur(0)',scale:1}],{duration:500,easing:'cubic-bezier(0,.7,.4,1)'})};
 document.addEventListener('visibilitychange',back);tick();
 return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',back)}
}
module.exports={base,clean,due,draw};
