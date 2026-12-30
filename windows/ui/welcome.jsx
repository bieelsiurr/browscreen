import Profiles from './profiles.jsx';
import Deck from './deck.jsx';
import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {createPortal,flushSync} from 'react-dom';
import {AnimatePresence,motion,MotionConfig,useReducedMotion} from 'motion/react';
import {LuArrowRight,LuArrowLeft,LuSettings,LuLaptop,LuMonitorSmartphone,LuCast,LuAudioLines,LuScreenShare,LuSquare,LuCheck,LuUserX,LuLayers,LuLayoutGrid,LuImage,LuClock,LuMonitorUp,LuWifi,LuLock,LuDownload,LuLoaderCircle,LuSearch} from 'react-icons/lu';

function Logo(){return <img className="logo" src={LOGO} alt="" draggable={false}/>}
const INK='#062a2b';
// Pantalla con cara, el mismo dibujo que usa el receptor. kind: monitor o phone. mood: happy, look, wink, sleep.
function Face({x=120,y=84,s=1,mood}){
 const eye=cx=><circle cx={cx} cy="-6" r="11"/>;
 return <g transform={`translate(${x} ${y}) scale(${s})`} strokeLinecap="round" strokeLinejoin="round">
  {mood==='sleep'?<path d="M-44-4q12 10 24 0M20-4q12 10 24 0M-10 28h20" fill="none" stroke={INK} strokeWidth="7"/>:<>
  <g className={mood==='look'?'look':'blink'} fill="#fff" stroke={INK} strokeWidth="5">{eye(-32)}{mood==='wink'?<path d="M20-6q12-10 24 0" fill="none" strokeWidth="7"/>:eye(32)}</g>
  <path d={mood==='look'?'M-12 28h24':'M-26 20q26 28 52 0'} fill="none" stroke={INK} strokeWidth="8"/></>}
 </g>
}
function Device({kind='monitor',mood='happy',color='#00fc96',children,className=''}){
 return kind==='phone'?<svg className={'device phone '+className} viewBox="0 0 116 200" aria-hidden="true">
  <rect x="5" y="5" width="106" height="190" rx="20" fill="#fff" stroke={INK} strokeWidth="5"/><rect x="17" y="19" width="82" height="162" rx="9" fill={color} stroke={INK} strokeWidth="4"/>
  {children||<Face x={58} y={94} s={.72} mood={mood}/>}</svg>
 :<svg className={'device '+className} viewBox="0 0 240 200" aria-hidden="true">
  <path d="M96 160h48l5 22h14a7 7 0 0 1 7 8H70a7 7 0 0 1 7-8h14z" fill="#fff" stroke={INK} strokeWidth="5" strokeLinejoin="round"/>
  <rect x="12" y="10" width="216" height="154" rx="18" fill="#fff" stroke={INK} strokeWidth="5"/><rect x="28" y="26" width="184" height="122" rx="8" className="screen" fill={color} stroke={INK} strokeWidth="4"/>
  {children||<Face mood={mood}/>}</svg>
}
// Ventana dibujada que aparece en una pantalla
const Win=({x,y,w=70,h=48,c='#fff'})=><g><rect x={x} y={y} width={w} height={h} rx="7" fill={c} stroke={INK} strokeWidth="4"/><path d={`M${x} ${y+14}h${w}`} stroke={INK} strokeWidth="4"/><circle cx={x+9} cy={y+7.5} r="2" fill={INK}/></g>;
const rise={hidden:{opacity:0,y:14},shown:{opacity:1,y:0,transition:{duration:.32,ease:'easeOut'}}};
const Rise=({as='div',...p})=>{const M=motion[as];return <M variants={rise} {...p}/>};
function Title({children,text}){return <Rise className="wHead"><h2 id="welcomeTitle">{children}</h2>{text&&<p>{text}</p>}</Rise>}

// Saludos de la primera pantalla. Son un adorno: la lista de idiomas llega de la web.
const HELLOS=[['es','Hola'],['en','Hello'],['fr','Bonjour'],['ja','こんにちは'],['pt','Olá'],['de','Hallo'],['ko','안녕하세요'],['it','Ciao'],['ar','مرحبًا'],['ca','Hola'],['zh','你好'],['tr','Merhaba'],['hi','नमस्ते'],['pl','Cześć'],['el','Γεια σου'],['sv','Hej'],['uk','Привіт'],['vi','Xin chào']];
const baseOf=tag=>tag.split('-')[0].toLowerCase();
function Hello(){
 const still=useReducedMotion(),[turn,next]=useState(0),own=HELLOS.findIndex(x=>x[0]===baseOf(lang)),first=own<0?1:own;
 useEffect(()=>{next(0);if(still)return;const timer=setInterval(()=>next(n=>n+1),2300);return ()=>clearInterval(timer)},[lang,still]);
 const [tag,text]=HELLOS[(first+turn)%HELLOS.length];
 return <Rise className="wHello" aria-hidden="true"><AnimatePresence mode="wait" initial={false}><motion.span key={tag} lang={tag} dir="auto" initial={{opacity:0,y:22,filter:'blur(10px)'}} animate={{opacity:1,y:0,filter:'blur(0px)'}} exit={{opacity:0,y:-22,filter:'blur(10px)'}} transition={{duration:.42,ease:'easeInOut'}}>{text}</motion.span></AnimatePresence></Rise>
}
// El idioma de Windows, si está en la lista. El chino depende de la escritura.
function systemLanguage(all){
 const n=navigator.language,tags=all.map(x=>x.tag);
 if(/^zh/i.test(n))return tags.find(t=>t===(/hant|tw|hk|mo/i.test(n)?'zh-Hant':'zh-Hans'));
 return tags.find(t=>t.toLowerCase()===n.toLowerCase())||tags.find(t=>baseOf(t)===baseOf(n))
}
let known=null;
function Language({choose}){
 const [all,fill]=useState(known||BUILTIN),[busy,work]=useState(''),[error,fail]=useState(''),[find,search]=useState('');
 // El orden no cambia al elegir: arriba, el idioma con el que se abrió.
 const top=useRef(lang),alive=useRef(true);
 async function pick(tag){work(tag);fail('');try{await choose(tag)}catch(e){if(alive.current)fail(T(e.message))}finally{if(alive.current)work('')}}
 useEffect(()=>{
  alive.current=true;const first=!read('lang');
  if(!known)languages().then(x=>{
   known=x;if(!alive.current)return;
   const mine=systemLanguage(x);if(first&&mine)top.current=mine;
   fill(x);if(first&&mine&&mine!==lang)pick(mine)
  }).catch(e=>{if(alive.current)fail(T(e.message))});
  return ()=>{alive.current=false}
 },[]);
 const plain=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase(),shown=all.filter(x=>plain(x.name).includes(plain(find.trim()))).sort((a,b)=>(b.tag===top.current)-(a.tag===top.current)||a.name.localeCompare(b.name));
 return <><Hello/>
 <Title text={T('Puedes cambiarlo cuando quieras en Ajustes.')}>{T('Elige tu idioma')}</Title>
 <Rise className="wLangs">
  {all.length>14&&<label className="wFind"><LuSearch/><input type="search" value={find} onChange={e=>search(e.target.value)} placeholder={T('Buscar idioma')} aria-label={T('Buscar idioma')}/></label>}
  <div className="wList" role="group" aria-labelledby="welcomeTitle">{shown.map(({tag,name})=><button key={tag} className="pick" lang={tag} data-lang={tag} aria-pressed={lang===tag} aria-busy={busy===tag} disabled={!!busy&&busy!==tag} onClick={()=>!busy&&lang!==tag&&pick(tag)}><i className="flag" style={{backgroundImage:flag(tag)}}/>{name}{busy===tag?<LuLoaderCircle className="on spin"/>:<LuCheck className="on"/>}</button>)}</div>
  {!shown.length&&<p className="wNone">{T('No hay ningún idioma con ese nombre.')}</p>}
 </Rise>
 {error&&<p className="wError" role="status">{error}</p>}</>
}
function How(){
 const steps=[
  [<Device color="#10503e"><g className="tapShare"><rect x="62" y="68" width="116" height="40" rx="13" fill="#a2e8c8" stroke={INK} strokeWidth="4"/><path d="M108 78l22 10-22 10z" fill={INK}/></g></Device>,T('Pulsa Compartir'),T('En este PC')],
  [<Device mood="look"><rect x="46" y="42" width="148" height="28" rx="14" fill="#fff" stroke={INK} strokeWidth="4"/><g className="typing" fill={INK}>{[0,1,2,3,4,5,6].map(i=><circle key={i} cx={66+i*16} cy="56" r="4"/>)}</g><Face y={110} s={.62} mood="look"/></Device>,T('Abre la dirección'),T('En el navegador del receptor')],
  [<Device><g className="digits">{[0,1,2,3,4,5].map(i=><rect key={i} x={41+i*27} y="48" width="22" height="28" rx="6" fill="#fff" stroke={INK} strokeWidth="4"/>)}</g><circle cx="120" cy="112" r="21" fill="#fff" stroke={INK} strokeWidth="4"/><path className="tickIn" d="M110 112l7 8 14-15" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/></Device>,T('Escribe el PIN y acepta'),T('Nadie entra sin tu permiso')]
 ];
 return <><Title text={T('Tu tele, tablet o móvil se convierte en otra pantalla. Allí no se instala nada.')}>{T('Más pantalla. Menos cables.')}</Title>
 <ol className="wSteps">{steps.map(([art,a,b],i)=><Rise as="li" key={i}>{art}<strong><i>{i+1}</i>{a}</strong><span>{b}</span></Rise>)}</ol></>
}
function Setup({state,refresh}){
 const [error,fail]=useState(''),[wanted,want]=useState(()=>read('screenUse',''));
 const virtual=state?.devices.find(d=>d.virtual),main=state&&mainScreen(state),chosen=state?.devices.find(d=>d.id===state.chosen);
 const use=wanted||(chosen?chosen.virtual?'extend':'mirror':'extend');
 async function pick(kind){
  want(kind);keep('screenUse',kind);fail('');
  const d=kind==='extend'?virtual:main;if(!d)return;
  try{await call('source',d.id);await loadDevices();refresh()}catch{fail(T('No se pudo guardar tu elección.'))}
 }
 async function sound(m){await route(m);refresh()}
 return <><Title text={T('Lo dejamos preparado. Se cambia en un clic desde el panel.')}>{T('¿Cómo la vas a usar?')}</Title>
 <Rise className="wPick two" role="group" aria-labelledby="welcomeTitle">
  <button className="pick art" disabled={!!state?.active} aria-pressed={use==='extend'} onClick={()=>pick('extend')}><span className="pair2"><Device><Win x={48} y={50}/><Win x={104} y={74}/></Device><Device><g className="slideIn"><Win x={76} y={52} w={88} h={62}/></g></Device></span><strong>{T('Extender')}</strong><span>{T('Una pantalla más para tus ventanas')}</span><LuCheck className="on"/></button>
  <button className="pick art" disabled={!!state?.active} aria-pressed={use==='mirror'} onClick={()=>pick('mirror')}><span className="pair2"><Device/><Device/></span><strong>{T('Duplicar')}</strong><span>{T('Lo mismo en las dos pantallas')}</span><LuCheck className="on"/></button>
 </Rise>
 {state?.active?<Rise as="p" className="wNote">{T('Detén la transmisión para cambiar la pantalla.')}</Rise>:use==='extend'&&state&&!virtual&&<Rise className="wNote install"><LuDownload/><span>{T('Extender necesita un controlador gratuito. Windows te pedirá permiso.')} {T('Cuando termine, pulsa Actualizar en el panel.')}</span><button id="wDriver" onClick={()=>call('driver').catch(e=>fail(T(e.message)))}>{T('Instalar monitor virtual')}</button></Rise>}
 <Rise className="wSound"><b id="wSoundTitle">{T('¿Dónde quieres el sonido?')}</b><div role="group" aria-labelledby="wSoundTitle">{[['pc','Solo PC',LuLaptop],['tv','Solo receptor',LuMonitorSmartphone],['both','Ambos',LuCast]].map(([k,name,Icon])=><button key={k} className="pick chip" aria-pressed={state?.mode===k} onClick={()=>sound(k)}><Icon/>{T(name)}</button>)}</div></Rise>
 {error&&<p className="wError" role="alert">{error}</p>}</>
}
function Free(){
 const list=(items)=><ul>{items.map(([Icon,name])=><li key={name}><Icon/>{T(name)}</li>)}</ul>;
 return <><Title text={T('Sin anuncios, marcas de agua ni límite de tiempo.')}>{T('Todo es gratis')}</Title>
 <div className="wPlans">
  <Rise className="plan"><Device mood="happy"/><h3>{T('Para compartir')}</h3>{list([[LuScreenShare,'Extender y duplicar'],[LuMonitorUp,'Hasta 1080p y 60 fps'],[LuAudioLines,'Sonido y sincronización'],[LuUserX,'Sin crear cuenta']])}</Rise>
  <Rise className="plan mine"><span className="fan"><Device color="#0b8f6c" mood="sleep"/><Device color="#a2e8c8" mood="look"/><Device mood="wink"/></span><h3>{T('A tu gusto')}</h3>{list([[LuLayers,'Varias escenas'],[LuImage,'Tu imagen de fondo'],[LuClock,'Un reloj a tu gusto'],[LuLayoutGrid,'Deck, botones en el móvil']])}</Rise>
 </div>
 <Rise className="wLimits"><b>{T('Ten en cuenta')}</b>{[[LuMonitorSmartphone,'1 receptor a la vez'],[LuWifi,'La misma red local'],[LuLock,'Algunos vídeos protegidos no se ven']].map(([Icon,name])=><span key={name}><Icon/>{T(name)}</span>)}</Rise></>
}
const pages=[Language,How,Setup,Free];
function Intro({onClose}){
 const ref=useRef(null),body=useRef(null),[step,set]=useState(0),[way,turn]=useState(1),[state,update]=useState(null),[,redraw]=useState(0);
 const alive=useRef(true),refresh=()=>info().then(x=>{if(alive.current)update(x)}).catch(()=>{});
 useEffect(()=>{
  alive.current=true;const d=ref.current;d.showModal();refresh();const timer=setInterval(refresh,1000);
  return ()=>{alive.current=false;clearInterval(timer);d.close()}
 },[]);
 useEffect(()=>{body.current.scrollTop=0},[step]);
 const go=n=>{turn(n>step?1:-1);set(n)},last=step===pages.length-1,Page=pages[step];
 async function choose(k){if(state?.active)return;await useLang(k);redraw(n=>n+1)}
 return <dialog id="welcome" ref={ref} aria-labelledby="welcomeTitle" onCancel={e=>{e.preventDefault();onClose()}}>
 <div className="wTop"><Logo/><div className="wBar" role="img" aria-label={T('Paso {0} de {1}',step+1,pages.length)}>{pages.map((_,i)=><i key={i} className={i<=step?'done':''}/>)}</div><button className="quiet dismiss" onClick={onClose}>{T('Omitir')}</button></div>
 <div className="wBody" ref={body}><AnimatePresence mode="wait" initial={false} custom={way}>
  <motion.div key={step} className={'wPage p'+step} custom={way} initial="hidden" animate="shown" exit="gone" variants={{hidden:{},shown:{transition:{staggerChildren:.06}},gone:w=>({opacity:0,x:-22*w,transition:{duration:.13}})}}>
   <Page state={state} refresh={refresh} choose={choose}/>
  </motion.div></AnimatePresence></div>
 <footer>{step?<button className="quiet" id="prevStep" onClick={()=>go(step-1)}><LuArrowLeft/>{T('Atrás')}</button>:<span/>}
 <button id="nextStep" onClick={()=>last?onClose():go(step+1)}>{last?T('Empezar'):T('Siguiente')}{last?<LuCheck/>:<LuArrowRight/>}</button></footer>
 <button className="powered" onClick={()=>call('help','home').catch(()=>{})}>Powered by browscreen.app</button>
 </dialog>
}
const opened=lang;
function Header(){
 const [open,setOpen]=useState(()=>read('welcomeV2')!=='done');
 // renderer.js crea los botones de las pantallas; aquí solo se dibujan.
 const [tiles,setTiles]=useState([]);
 useEffect(()=>{const on=()=>setTiles([...document.querySelectorAll('.tile i')]);on();addEventListener('tiles',on);return ()=>removeEventListener('tiles',on)},[]);
 function close(){
  keep('welcomeV2','done');
  // El panel se escribe en un idioma al cargar. Solo se recarga si ha cambiado, y nunca al compartir.
  if(lang!==opened&&!stream){location.reload();return}
  setOpen(false)
 }
 useEffect(()=>{
  // Tras verla una vez, la bienvenida solo se abre desde Ajustes.
  document.getElementById('guide').onclick=()=>{document.getElementById('settings').close();flushSync(()=>setOpen(true))};
  const approval=document.querySelector('#approval');
  const observer=new MutationObserver(()=>{if(!approval.hidden)setOpen(false)});
  observer.observe(approval,{attributes:true,attributeFilter:['hidden']});
  return ()=>observer.disconnect()
 },[]);
 return <MotionConfig reducedMotion="user">
 <header><h1><Logo/>browscreen</h1><span id="live" hidden><i/><span id="liveText"/></span>
 <span className="grow"/><Deck/><Profiles/>
 <button id="openSettings" onClick={()=>goSettings()}><LuSettings/><span className="lab">{T('Ajustes')}</span></button></header>
 {open&&<Intro onClose={close}/>}
 {[[LuLaptop,'.route[data-mode="pc"] .symbol'],[LuMonitorSmartphone,'.route[data-mode="tv"] .symbol'],[LuCast,'.route[data-mode="both"] .symbol'],[LuScreenShare,'#goIcon'],[LuSquare,'#stopIcon']].map(([Icon,selector])=>createPortal(<Icon aria-hidden="true"/>,document.querySelector(selector),selector))}
 {createPortal(<>{['sleep','look','happy'].map(m=><Device key={m} className={m} mood={m} color={m==='sleep'?'#4f8f7a':undefined}/>)}</>,document.getElementById('art'))}
 {[['artAccount',<Device mood="wink"/>],['artCalm',<Device color="#5f9c86"><Win x={48} y={44} w={92} h={64}/><Win x={124} y={74} w={66} h={52}/></Device>],['artTurbo',<Device><g stroke={INK} strokeLinecap="round" strokeLinejoin="round"><path d="M106 58l44 28-44 28z" fill="#fff" strokeWidth="5"/><path className="slideIn" d="M52 66h32M42 86h42M52 106h32" fill="none" strokeWidth="6"/></g></Device>],['artPc',<Device/>],['artScreen',<Device mood="wink"/>],['artPrivacy',<Device/>],['artHelp',<Device mood="look"/>]].map(([id,art])=>createPortal(art,document.getElementById(id),id))}
 {createPortal('Browscreen '+VERSION,document.getElementById('version'))}
 {tiles.map(el=>createPortal(el.closest('.virtual')?<Device color="#5f9c86"><Win x={48} y={48}/><Win x={112} y={76}/></Device>:<Device color="#5f9c86"/>,el,el.parentNode.dataset.id))}
 </MotionConfig>
}
createRoot(document.getElementById('brand')).render(<Header/>);
