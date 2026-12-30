import React,{useEffect,useRef,useState} from 'react';
import {motion,animate,stagger} from 'motion/react';
import {LuSettings2,LuPlus,LuTrash2,LuCheck,LuPanelsTopLeft,LuClock,LuImage,LuRadio,LuMoon,LuX} from 'react-icons/lu';
import idle from '../app/idle.js';
const base={...idle.base,name:T('Escritorio'),desktop:true,delay:15,style:'color',image:'',color:'#101213',from:''};
const defaults={index:0,list:[base,{...base,name:T('Reloj'),desktop:false,style:'clock',color:'#222222'},{...base,name:'Stream',desktop:false,style:'stream',color:'#10332b'}]};
// Los nombres de fábrica siguen el idioma mientras el usuario no los cambie.
const factory=name=>{const es=['Escritorio','Reloj'].find(k=>name===k||name===EN[k]);return es?T(es):name};
function load(){try{const saved=JSON.parse(localStorage.getItem('profilesV1'));if(saved?.list?.[saved.index]){saved.list=saved.list.map(x=>({...base,...x,name:factory(x.name)}));return saved}}catch{}return defaults}
const styles=[['color','Color',LuMoon],['clock','Reloj',LuClock],['image','Imagen',LuImage],['stream','Stream',LuRadio]];
const fonts=[['inter','Inter','Inter'],['bahn','Bahnschrift','Bahnschrift'],['cambria','Cambria','Cambria'],['consolas','Consolas','Consolas']];
const cities=[['America/Los_Angeles','Los Ángeles','Los Angeles'],['America/Mexico_City','Ciudad de México','Mexico City'],['America/Bogota','Bogotá','Bogotá'],['America/New_York','Nueva York','New York'],['America/Santiago','Santiago de Chile','Santiago'],['America/Argentina/Buenos_Aires','Buenos Aires','Buenos Aires'],['America/Sao_Paulo','São Paulo','São Paulo'],['Atlantic/Canary','Canarias','Canary Islands'],['Europe/London','Londres','London'],['Europe/Madrid','Madrid','Madrid'],['Europe/Paris','París','Paris'],['Europe/Berlin','Berlín','Berlin'],['Europe/Athens','Atenas','Athens'],['Africa/Casablanca','Casablanca','Casablanca'],['Asia/Dubai','Dubái','Dubai'],['Asia/Kolkata','Nueva Delhi','New Delhi'],['Asia/Shanghai','Shanghái','Shanghai'],['Asia/Tokyo','Tokio','Tokyo'],['Australia/Sydney','Sídney','Sydney'],['Pacific/Auckland','Auckland','Auckland']];
const cityName=c=>locale()==='es-ES'?c[1]:c[2];
// La misma función que dibuja en la otra pantalla. Va aislada para que no le afecten los estilos del panel.
function Preview({scene}){
 const ref=useRef(null),data=JSON.stringify(scene);
 useEffect(()=>idle.draw(ref.current.shadowRoot||ref.current.attachShadow({mode:'open'}),JSON.parse(data),{locale:locale(),session:T('Tiempo de sesión'),now:T('¡Ya!')}),[data]);
 return <div ref={ref} className="preview" role="img" aria-label={T('Vista previa')}/>
}
export function Drawer({id='customize',title=T('Personalizar'),close=T('Cerrar personalización'),onClose,children}){
 const ref=useRef(null),leaving=useRef(false);
 // Se desmonta cuando termina la salida definida en layout.css.
 function leave(){if(leaving.current)return;leaving.current=true;ref.current.close();setTimeout(onClose,320)}
 useEffect(()=>{
  const d=ref.current,approval=document.getElementById('approval');d.showModal();closeOutside(d,leave);
  // Una solicitud entrante tiene que quedar a la vista.
  const obs=new MutationObserver(()=>{if(!approval.hidden)leave()});obs.observe(approval,{attributes:true,attributeFilter:['hidden']});
  return ()=>{obs.disconnect();d.close()}
 },[]);
 return <dialog ref={ref} className="drawer profiles" id={id} aria-labelledby={id+'Title'} onCancel={e=>{e.preventDefault();leave()}}>
 <div className="cardHead"><h2 id={id+'Title'}>{title}</h2><button aria-label={close} onClick={leave}><LuX/></button></div>{children}</dialog>
}
export default function Profiles(){
 const [store,set]=useState(load),[open,toggle]=useState(false),[error,warn]=useState(''),[remove,ask]=useState(false);
 const {list,index}=store,p=list[index],desktop=p.desktop,style=p.style;
 const zone=cities.find(c=>c[0]===p.zone),zoneName=zone?cityName(zone):'';
 useEffect(()=>{
  // Con la ventana abierta no se cambia de escena, para no mover lo que se está editando.
  if(open)return;
  const look=()=>{
   const now=Date.now(),last=+localStorage.getItem('sceneTick')||now,next=idle.due(list,last,now);
   try{localStorage.setItem('sceneTick',now)}catch{}
   if(next>=0)set(old=>old.index===next?old:{...old,index:next})
  };
  look();const t=setInterval(look,10000);return ()=>clearInterval(t)
 },[open,list]);
 // Los botones del móvil cambian de escena por su nombre.
 useEffect(()=>{
  const names=list.map(x=>x.name);window.sceneNames=()=>names;
  window.deckScene=name=>{const i=names.indexOf(name);if(i<0)return false;set(old=>({...old,index:i}));return true}
 });
 function change(data){set(old=>({...old,list:old.list.map((item,i)=>i===old.index?{...item,...data}:item)}))}
 useEffect(()=>{
  let timer;
  function scroll(){document.documentElement.classList.add('rolling');clearTimeout(timer);timer=setTimeout(()=>document.documentElement.classList.remove('rolling'),700)}
  document.addEventListener('scroll',scroll,true);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!reduce)animate('header,#sourceBox,.pair,#soundBox,.route',{opacity:[0,1],y:[12,0]},{duration:.38,delay:stagger(.05)});
  // El contorno de foco solo se muestra al navegar con el teclado.
  const root=document.documentElement,onKey=e=>{if(['Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))root.classList.add('keys')},onPointer=()=>root.classList.remove('keys');
  document.addEventListener('keydown',onKey,true);document.addEventListener('pointerdown',onPointer,true);
  const obs=new MutationObserver(records=>{if(!reduce)for(const r of records){if(!r.target.hidden)animate(r.target,{opacity:[.4,1]},{duration:.2})}});
  for(const id of ['approval','sync'])obs.observe(document.getElementById(id),{attributes:true,attributeFilter:['hidden']});
  return ()=>{obs.disconnect();clearTimeout(timer);document.removeEventListener('scroll',scroll,true);document.removeEventListener('keydown',onKey,true);document.removeEventListener('pointerdown',onPointer,true)}
 },[]);
 useEffect(()=>{
  const t=setTimeout(async()=>{
   try{localStorage.setItem('profilesV1',JSON.stringify(store))}catch{warn(T('Sin espacio local. Elige una imagen más pequeña.'));return}
   try{const res=await fetch('/api/profile',{method:'POST',body:JSON.stringify({...p,city:zoneName,scene:index,style,image:style==='image'?p.image:'',desktop})});if(!res.ok)throw Error();warn('')}catch{warn(T('No se pudo aplicar la escena.'))}
  },180);
  return ()=>clearTimeout(t)
 },[store]);
 async function upload(file){
  if(!file)return;
  try{
   if(file.size>12582912||!/^image\/(png|jpeg|webp)$/.test(file.type))throw Error();
   const bmp=await createImageBitmap(file),canvas=document.createElement('canvas'),s=Math.min(1,1920/bmp.width,1080/bmp.height);
   canvas.width=Math.max(1,Math.round(bmp.width*s));canvas.height=Math.max(1,Math.round(bmp.height*s));
   canvas.getContext('2d').drawImage(bmp,0,0,canvas.width,canvas.height);bmp.close();
   const image=canvas.toDataURL('image/jpeg',.78);if(image.length>1600000)throw Error();
   set(old=>({...old,list:old.list.map(x=>x===p?{...x,image}:x)}))
  }catch{warn(T('Elige un JPG, PNG o WebP de menor tamaño.'))}
 }
 const chip=(key,label)=><button key={key} aria-pressed={!!p[key]} onClick={()=>change({[key]:!p[key]})}>{label}</button>;
 const clock=style==='clock'||style==='image'&&p.over;
 const picker=<select aria-label={T('Escena')} value={index} onChange={e=>{ask(false);set({list,index:+e.target.value})}}>{list.map((x,i)=><option key={i} value={i}>{x.name||T('Sin nombre')}</option>)}</select>;
 return <><button id="openCustom" onClick={()=>toggle(true)}><LuSettings2/><span className="lab">{T('Personalizar')}</span></button>
 {open&&<Drawer onClose={()=>{ask(false);toggle(false)}}><section className="custom">
 <h3 data-tip="scene" tabIndex="0">{T('Escena')}</h3>
 <div className="sceneRow"><div className="pbar"><LuPanelsTopLeft/>{picker}<button id="newProfile" title={T('Crear escena')} aria-label={T('Crear escena')} onClick={()=>{ask(false);set({index:list.length,list:[...list,{...p,name:T('Escena {0}',list.length+1)}]})}}><LuPlus/></button></div>
 <div className="pbar"><input aria-label={T('Nombre de la escena')} maxLength={32} placeholder={T('Nombre de la escena')} value={p.name} onChange={e=>change({name:e.target.value})}/><button disabled={list.length===1} aria-label={T('Eliminar escena')} onClick={()=>{if(!remove)return ask(true);set({index:0,list:list.filter((_,i)=>i!==index)});ask(false)}}><LuTrash2/>{remove?T('Confirmar'):''}</button></div></div>
 <label className="deskToggle"><span data-tip="desktop" tabIndex="0">{T('Mostrar el escritorio')}</span><input type="checkbox" role="switch" checked={desktop} onChange={e=>change({desktop:e.target.checked})}/></label>
 <label className="wait hourRow"><span data-tip="hour" tabIndex="0">{T('Activar sola a las')}</span><input type="time" value={p.from} onChange={e=>change({from:e.target.value})}/>{p.from&&<button aria-label={T('Quitar la hora')} onClick={()=>change({from:''})}><LuX/></button>}</label>
 {!desktop&&<motion.div className="idleGrid" initial={{opacity:0}} animate={{opacity:1}}>
 <div className="side"><Preview scene={{...p,city:zoneName}}/>
 <p>{T('En el monitor virtual, el fondo aparece si no hay ventanas abiertas. Mueve el ratón sobre esa pantalla para volver al escritorio.')}</p>
 <label className="wait"><span data-tip="rest" tabIndex="0">{T('Reposo tras')}</span> <input type="number" min="1" max="3600" value={p.delay} onChange={e=>change({delay:Math.min(3600,Math.max(1,Math.round(+e.target.value)))})}/> {T('segundos')}</label></div><div>
 <div className="styles">{styles.map(([key,label,Icon])=><button key={key} aria-pressed={style===key} onClick={()=>change({style:key})}><Icon/>{T(label)}</button>)}</div>
 <div className="pbar colors"><label>{T('Fondo')} <input type="color" value={p.color} onChange={e=>change({color:e.target.value})}/></label>
 {style!=='image'&&<><button aria-pressed={!!p.end} onClick={()=>change({end:p.end?'':'#0d4636'})}>{T('Degradado')}</button>{p.end&&<input aria-label={T('Segundo color')} type="color" value={p.end} onChange={e=>change({end:e.target.value})}/>}</>}</div>
 {style==='image'&&<><div className="pbar"><input aria-label={T('Imagen de fondo')} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>upload(e.target.files[0])}/>{p.image&&<button aria-label={T('Quitar imagen')} onClick={()=>change({image:''})}><LuTrash2/></button>}</div>
 <label className="slide"><span>{T('Desenfocar')}</span><input type="range" min="0" max="40" value={p.blur} onChange={e=>change({blur:+e.target.value})}/></label>
 <label className="slide"><span>{T('Oscurecer')}</span><input type="range" min="0" max="80" value={p.dim} onChange={e=>change({dim:+e.target.value})}/></label>
 <div className="styles chips">{chip('over',T('Reloj encima'))}</div></>}
 {(clock||style==='stream')&&<><h3>{T('Reloj')}</h3>
 <div className="styles chips">{clock&&<>{chip('seconds',T('Segundos'))}{chip('date',T('Fecha'))}</>}{chip('half',T('12 horas'))}{chip('anim',T('Animado'))}</div>
 <h3>{T('Letra')}</h3>
 <div className="styles fonts">{fonts.map(([key,name,family])=><button key={key} aria-pressed={p.font===key} aria-label={name} title={name} style={{fontFamily:family}} onClick={()=>change({font:key})}>12:30</button>)}</div>
 <div className="pbar colors"><label>{T('Números')} <input type="color" value={p.ink} onChange={e=>change({ink:e.target.value})}/></label><button aria-pressed={p.big} onClick={()=>change({big:!p.big})}>{T('Grande')}</button>
 <select aria-label={T('Posición')} value={p.place} onChange={e=>change({place:e.target.value})}><option value="center">{T('Centro')}</option><option value="left">{T('Abajo a la izquierda')}</option><option value="right">{T('Abajo a la derecha')}</option></select></div>
 {clock&&<><h3>{T('Debajo del reloj')}</h3>
 <div className="pbar"><input aria-label={T('Nota')} placeholder={T('Una nota')} maxLength={80} value={p.note} onChange={e=>change({note:e.target.value})}/></div>
 <div className="pbar"><select aria-label={T('Hora de otra ciudad')} value={p.zone} onChange={e=>change({zone:e.target.value})}><option value="">{T('Hora de otra ciudad')}</option>{cities.map(c=><option key={c[0]} value={c[0]}>{cityName(c)}</option>)}</select></div>
 <div className="pbar"><input aria-label={T('Cuenta atrás')} placeholder={T('Cuenta atrás')} maxLength={40} value={p.goalName} onChange={e=>change({goalName:e.target.value})}/><input aria-label={T('Fecha de la cuenta atrás')} type="datetime-local" max="2099-12-31T23:59" value={p.goal} onChange={e=>{if(e.target.value.length<17)change({goal:e.target.value})}}/></div></>}</>}</div></motion.div>}
 <p><LuCheck/> {T('Las escenas se guardan en este equipo')}</p>{error&&<small role="alert">{error}</small>}</section></Drawer>}</>
}
