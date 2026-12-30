import React,{useEffect,useRef,useState} from 'react';
import {motion,MotionConfig} from 'motion/react';
import {LuRadio,LuMinus,LuLayoutGrid,LuPlus,LuTrash2,LuX,LuMusic,LuKeyboard,LuGlobe,LuAppWindow,LuLayers,LuSmartphone,LuArrowLeft,LuArrowRight,LuCopy} from 'react-icons/lu';
import {Drawer} from './profiles.jsx';
// Botones en el móvil. Quién puede pulsar y qué hace cada botón se decide en app/deck.js y app/main.js.
const kinds=[['media','Música y volumen',LuMusic],['keys','Atajo de teclado',LuKeyboard],['web','Abrir una web',LuGlobe],['app','Abrir un programa',LuAppWindow],['scene','Cambiar de escena',LuLayers],['obs','OBS Studio',LuRadio]];
const media=[['play','Reproducir'],['prev','Anterior'],['next','Siguiente'],['mute','Silencio'],['down','Bajar'],['up','Subir']];
const colors=[['green','Verde'],['blue','Azul'],['violet','Violeta'],['pink','Rosa'],['red','Rojo'],['orange','Naranja'],['grey','Gris']];
const icons=[['play','Reproducir'],['pause','Pausa'],['next','Siguiente'],['prev','Anterior'],['up','Subir'],['down','Bajar'],['mute','Silencio'],['mic','Micrófono'],['micoff','Micrófono apagado'],['music','Música'],['camera','Cámara'],['video','Vídeo'],['record','Grabar'],['live','Directo'],['cut','Recorte'],['scene','Escena'],['monitor','Pantalla'],['game','Juego'],['chat','Chat'],['people','Personas'],['globe','Web'],['app','Programa'],['folder','Carpeta'],['keyboard','Teclado'],['bell','Campana'],['star','Estrella'],['heart','Corazón'],['bolt','Rayo'],['light','Luz'],['clock','Reloj'],['coffee','Pausa para café'],['lock','Candado'],['power','Encendido'],['flag','Bandera']];
const Icon=({name})=><span className="dIcon" aria-hidden="true" dangerouslySetInnerHTML={{__html:DECK.icons[name]}}/>;
const ask=x=>call('deck',JSON.stringify(x)).then(JSON.parse);
const fresh=()=>({id:[...crypto.getRandomValues(new Uint8Array(6))].map(x=>x.toString(16).padStart(2,'0')).join(''),name:'',icon:'star',color:'grey',kind:'keys',keys:[],label:''});
const empty={media:{media:'play'},keys:{keys:[],label:''},web:{url:''},app:{path:''},scene:{scene:''},obs:{action:'scene',target:''}};
// «twitch.tv» vale. Mientras no sea una dirección completa se guarda vacía.
function address(v){v=v.trim();if(!v)return '';try{const u=new URL(/^[a-z][a-z0-9+.-]*:/i.test(v)&&!/^[^/]+:\d/.test(v)?v:'https://'+v);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password&&/\./.test(u.hostname)||u.hostname==='localhost'?u.href:''}catch{return ''}}
const special={' ':'Espacio',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→'};
function shortcut(e){
 const code=e.keyCode;
 if([0,16,17,18,91,92,229].includes(code)||code>254)return null;
 const mods=[[e.ctrlKey,17,'Ctrl'],[e.altKey,18,'Alt'],[e.shiftKey,16,'Shift'],[e.metaKey,91,'Win']].filter(x=>x[0]);
 const name=code>=48&&code<=57||code>=65&&code<=90?String.fromCharCode(code):code>=96&&code<=105?'Num '+(code-96):special[e.key]?T(special[e.key]):e.key.length===1?e.key.toUpperCase():e.key;
 return {keys:[...mods.map(x=>x[1]),code],label:[...mods.map(x=>x[2]),name].join(' + ').slice(0,60)}
}
function Keys({b,change}){
 const [on,record]=useState(false);
 function down(e){
  if(!on)return;
  const plain=!e.ctrlKey&&!e.altKey&&!e.shiftKey&&!e.metaKey;
  if(e.key==='Tab'&&plain){record(false);return}
  e.preventDefault();e.stopPropagation();
  if(e.key==='Escape'&&plain){record(false);return}
  const x=shortcut(e);if(x){change(x);record(false)}
 }
 return <><button id="deckKeys" className="dWide" aria-pressed={on} onClick={()=>record(!on)} onKeyDown={down} onBlur={()=>record(false)}><LuKeyboard/>{on?T('Pulsa ahora el atajo…'):b.label||T('Grabar un atajo')}</button>
 <small>{T('El programa que lo recibe tiene que estar abierto. Si se ejecuta como administrador, Windows no deja enviarle teclas.')}</small></>
}
function Web({b,change}){
 const [value,set]=useState(b.url);
 return <><input id="deckUrl" aria-label={T('Dirección de la web')} placeholder="twitch.tv" maxLength={1900} value={value} spellCheck={false} autoComplete="off" onChange={e=>{set(e.target.value);change({url:address(e.target.value)})}}/>
 {value.trim()&&!b.url&&<small>{T('Esa dirección no está completa.')}</small>}</>
}
function Studio({b,change,act,obs}){
 const password=useRef(null),port=useRef(null),[working,setWorking]=useState(false);
 const actions=[['scene','Escena','scene'],['mute','Silencio','micoff'],['record','Grabar','record'],['stream','Directo','live']];
 const choices=b.action==='scene'?obs?.scenes:b.action==='mute'?obs?.sources:null;
 async function connect(){
  const value=password.current.value;password.current.value='';setWorking(true);
  try{await act({do:'obsConnect',port:Number(port.current.value),password:value})}finally{setWorking(false)}
 }
 if(!obs)return <div className="dObs"><small>{T('En OBS, activa el servidor WebSocket en Herramientas. La contraseña solo se usa al conectar.')}</small>
 <label>{T('Puerto')}<input id="obsPort" ref={port} type="number" defaultValue="4455" min="1024" max="65535"/></label>
 <label>{T('Contraseña de OBS')}<input ref={password} id="obsPassword" type="password" autoComplete="off" maxLength={512}/></label>
 <button className="dWide" id="obsConnect" disabled={working} onClick={connect}>{working?T('Conectando…'):T('Conectar con OBS')}</button></div>;
 return <div className="dObs"><div className="styles chips">{actions.map(([key,label,icon])=><button key={key} aria-pressed={b.action===key} onClick={()=>change({action:key,target:'',icon,name:T(label)})}>{T(label)}</button>)}</div>
 {choices?<select aria-label={T('Escena o fuente de audio')} value={b.target} onChange={e=>change({target:e.target.value,name:e.target.value.slice(0,24),icon:b.action==='mute'?'micoff':'scene'})}>
 <option value="">{T('Escena o fuente de audio')}</option>{b.target&&!choices.includes(b.target)&&<option disabled value={b.target}>{b.target}</option>}
 {choices.map(n=><option key={n} value={n}>{n}</option>)}</select>:<small>{T('Para iniciar o detener, confirma en el PC en 30 segundos.')}</small>}
 <button className="dWide" onClick={()=>act({do:'obsClose'})}>{T('Desconectar OBS')}</button></div>
}
function Phone({state,act,error}){
 const [code,show]=useState(null),{phone,asking,wall}=state,box=useRef(null);
 // El código y la pregunta pueden quedar por debajo de lo que se ve.
 useEffect(()=>{if(code||asking)box.current?.scrollIntoView({block:'nearest',behavior:'smooth'})},[code,asking?.id]);
 useEffect(()=>{if(asking||!state.waiting)show(old=>old&&old.at<Date.now()-1500?null:old)},[state]);
 async function pair(){const x=await act({do:'pair'});if(x)show({...x,at:Date.now()})}
 if(asking)return <div ref={box} className="dPhone" role="status"><strong>{T('¿Reconoces este móvil?')}</strong><b>{asking.name}</b><p>{T('Podrá pulsar estos botones siempre que use tu red. No puede hacer nada más en el PC.')}</p>
  <div className="pbar"><button onClick={()=>act({do:'answer',id:asking.id,allow:false})}>{T('Rechazar')}</button><button id="deckAllow" className="go" onClick={()=>act({do:'answer',id:asking.id,allow:true})}>{T('Permitir')}</button></div></div>;
 if(code)return <div ref={box} className="dPhone"><strong>{T('Escanéalo con la cámara del móvil')}</strong><div id="deckQr" role="img" aria-label={T('Código QR')} dangerouslySetInnerHTML={{__html:code.qr}}/><p>{T('El móvil tiene que estar en la misma wifi. Después te preguntaremos aquí si lo reconoces.')}</p>
  {wall&&<><p>{T('Windows puede estar impidiendo la entrada.')}</p><button onClick={()=>call('firewall').catch(e=>error(T(e.message)))}>{T('Permitir en Windows')}</button></>}
  <div className="pbar"><button onClick={()=>navigator.clipboard.writeText(code.link).catch(()=>error(T('No se pudo copiar.')))}><LuCopy/>{T('Copiar enlace')}</button><button onClick={()=>{show(null);act({do:'cancel'})}}>{T('Cancelar')}</button></div></div>;
 return <div className="dPhone">{phone?<><strong>{phone.name}</strong><p>{phone.here?T('Conectado. Pulsa los botones desde el móvil.'):T('Abre la página en el móvil para usar los botones.')}</p>
  <div className="pbar"><button onClick={()=>act({do:'forget'})}>{T('Quitar')}</button><button id="deckPair" onClick={pair}>{T('Conectar otro')}</button></div></>
  :<><p>{T('Usa el móvil como mando mientras juegas, trabajas o emites. También a la vez que la TV.')}</p><button id="deckPair" className="go" disabled={!state.online} onClick={pair}><LuSmartphone/>{T('Conectar un móvil')}</button></>}</div>
}
// Segundos que se puede mantener pulsado un botón.
const holds=[1,2,3,5,10,15,20,30,45,60,120,300];
const canHold=b=>b.kind==='keys'||b.kind==='media'&&(b.media==='up'||b.media==='down');
function Hold({b,change}){
 const at=Math.max(0,holds.findLastIndex(s=>s<=b.hold)),text=s=>s<60?T('{0} s',s):T('{0} min',s/60);
 return <><label className="deskToggle"><span>{T('Mantener pulsado')}</span><input id="deckHold" type="checkbox" role="switch" checked={!!b.hold} onChange={e=>change({hold:e.target.checked?10:0})}/></label>
 {b.hold?<><label className="slide"><span>{T('Tiempo máximo')} <b>{text(b.hold)}</b></span><input id="deckMax" type="range" min="0" max={holds.length-1} value={at} aria-valuetext={text(b.hold)} onChange={e=>change({hold:holds[+e.target.value]})}/></label>
 <small>{T('Se suelta al levantar el dedo, al llegar a ese tiempo o si el móvil pierde la conexión.')}</small></>:null}</>
}
// Cambia la cuadrícula sin perder botones: cada uno sigue en su sitio y los que se quedan fuera pasan al primer hueco.
function resize(p,cols,rows){
 const list=Array(cols*rows).fill(null),out=[];
 p.list.forEach((x,i)=>{if(!x)return;const c=i%p.cols,r=Math.floor(i/p.cols);if(c<cols&&r<rows)list[r*cols+c]=x;else out.push(x)});
 for(const x of out)list[list.indexOf(null)]=x;
 return {cols,rows,list}
}
function Stepper({label,less,more,value,down,up,change}){
 return <div className="dStep" role="group" aria-label={label}><span>{label}</span><button aria-label={less} disabled={!down} onClick={()=>change(value-1)}><LuMinus/></button><b aria-live="polite">{value}</b><button aria-label={more} disabled={!up} onClick={()=>change(value+1)}><LuPlus/></button></div>
}
const shape=p=>({'--cols':p.cols,'--tall':[0,104,104,88,72,62,56][p.rows]+'px'});
// Clic derecho en un botón: Borrar. Pregunta antes, salvo con Mayús.
function Erase({x,y,drop,close}){
 const box=useRef(null),[sure,ask]=useState(false);
 useEffect(()=>{
  const out=e=>{if(!box.current?.contains(e.target))close()},key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}};
  addEventListener('pointerdown',out,true);addEventListener('keydown',key,true);
  return ()=>{removeEventListener('pointerdown',out,true);removeEventListener('keydown',key,true)}
 },[]);
 useEffect(()=>{box.current.querySelector('button').focus({preventScroll:true})},[sure]);
 return <div ref={box} id="deckMenu" className="dMenu" role="group" aria-label={T('Quitar botón')} style={{left:x,top:y}}>{sure?<><strong>{T('¿Borrar este botón?')}</strong><div className="pbar"><button onClick={close}>{T('Cancelar')}</button><button id="deckSure" className="bad" onClick={drop}>{T('Borrar')}</button></div></>
 :<button id="deckErase" className="bad" onClick={e=>e.shiftKey?drop():ask(true)}><LuTrash2/>{T('Borrar')}</button>}</div>
}
function Editor(){
 const [state,set]=useState(null),[pages,edit]=useState(null),[page,turn]=useState(0),[at,pick]=useState(0),[error,warn]=useState('');
 const dirty=useRef(null),grid=useRef(null),drag=useRef(null),[over,aim]=useState(null),[up,raise]=useState(null),[menu,offer]=useState(null);
 const act=x=>ask(x).then(r=>{warn('');if(x.do!=='pair'&&x.do!=='pick')set(r);return r},e=>{warn(T(e.message));return null});
 useEffect(()=>{
  let off=false;
  act({do:'get'}).then(r=>{if(r&&!off)edit(r.pages)});
  const t=setInterval(()=>ask({do:'get'}).then(r=>{if(!off)set(r)}).catch(()=>{}),1000);
  return ()=>{off=true;clearInterval(t);if(dirty.current)ask({do:'save',pages:dirty.current}).catch(()=>{});ask({do:'cancel'}).catch(()=>{})}
 },[]);
 function update(next){edit(next);dirty.current=next}
 useEffect(()=>{
  if(!dirty.current)return;
  const t=setTimeout(()=>{const p=dirty.current;dirty.current=null;act({do:'save',pages:p})},300);return ()=>clearTimeout(t)
 },[pages]);
 if(!state||!pages)return error?<p role="alert">{error}</p>:null;
 const {most,side}=state;
 const now=Math.min(page,pages.length-1),sheet=pages[now],{list,cols,rows}=sheet,b=list[at];
 const fill=(p,list)=>({...p,list}),swap=next=>update(pages.map((p,n)=>n===now?next:p));
 const put=(i,x)=>swap(fill(sheet,list.map((old,k)=>k===i?x:old)));
 const change=x=>put(at,{...b,...x});
 function kind(key){const {id,name,icon,color}=b;put(at,{id,name,icon,color,kind:key,...empty[key],...(key==='scene'&&{scene:window.sceneNames?.()[0]||''})})}
 function command(key){
  // El nombre y el icono acompañan a la acción mientras no los cambie el usuario.
  const mine=b.name&&!media.some(m=>T(m[1])===b.name);
  change({media:key,...(!mine&&{name:T(media.find(m=>m[0]===key)[1]),icon:key}),hold:key==='up'||key==='down'?b.hold||0:0})
 }
 function move(from,to){const p=[...list];[p[from],p[to]]=[p[to],p[from]];swap(fill(sheet,p));pick(to)}
 function size(c,r){const next=resize(sheet,c,r);swap(next);pick(Math.max(0,b?next.list.indexOf(b):0))}
 const fits=(c,r)=>c>0&&r>0&&c<=side&&r<=side&&list.filter(Boolean).length<=c*r;
 // Arrastrar: a otra casilla se cambian de sitio, y sobre el número de una página se lleva allí.
 const target=e=>{const el=drag.current?.spots.find(({r})=>e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom);return el?.to??null};
 const reach=()=>{drag.current={spots:[...grid.current.querySelectorAll('[data-to]')].map(el=>({to:el.dataset.to,r:el.getBoundingClientRect()}))}},lift=id=>{drag.current.on=true;raise(id)};
 function dropped(e,i){
  const to=target(e);aim(null);raise(null);
  // El clic que llega al soltar no cuenta como pulsación.
  setTimeout(()=>{if(drag.current)drag.current.on=false},0);
  if(!to)return;
  const n=+to.slice(1);
  if(to[0]==='c'){if(n!==i)move(i,n);else pick(i);return}
  if(n===now)return;
  const hole=pages[n].list.indexOf(null);
  if(hole<0){warn(T('Esa página está llena.'));return}
  update(pages.map((p,k)=>k===n?fill(p,p.list.map((x,j)=>j===hole?list[i]:x)):k===now?fill(p,p.list.map((x,j)=>j===i?null:x)):p));turn(n);pick(hole)
 }
 function options(e,i){
  e.preventDefault();pick(i);
  const r=e.currentTarget.parentNode.getBoundingClientRect();
  offer({id:list[i].id,x:Math.max(0,Math.min(e.clientX-r.left,r.width-216)),y:e.clientY-r.top})
 }
 async function program(){const x=await act({do:'pick'});if(x?.path)change({path:x.path,...(!b.name&&{name:x.name,icon:'app'})})}
 const scenes=window.sceneNames?.()||[];
 return <MotionConfig reducedMotion="user"><section className="custom deck"><div className="idleGrid"><div className="side" ref={grid}>
 <div className="dArea"><div className={'dGrid'+(cols>4?' tight':'')} role="group" aria-label={T('Deck')} style={shape(sheet)}>{list.map((x,i)=><motion.button key={x?x.id:'e'+i} data-to={'c'+i} layout="position" transition={{duration:.24,ease:[.22,.8,.3,1]}}
  drag={!!x} dragSnapToOrigin dragMomentum={false} dragTransition={{bounceStiffness:500,bounceDamping:50}} whileDrag={{zIndex:5,boxShadow:'0 14px 34px #0009'}}
  onContextMenu={x?e=>options(e,i):undefined} onPointerDown={reach} onDragStart={()=>lift(x.id)} onDrag={e=>aim(target(e))} onDragEnd={e=>dropped(e,i)} aria-pressed={i===at} aria-label={x?x.name||T('Botón {0}',i+1):T('Añadir botón')} style={x?{background:DECK.colors[x.color]}:undefined} className={(x?'full':'')+(over==='c'+i?' over':'')+(x&&up===x.id?' lift':'')} onClick={()=>{if(drag.current?.on)return;pick(i);if(!x)put(i,fresh())}}>{x?<><Icon name={x.icon}/><span>{x.name}</span></>:<LuPlus/>}</motion.button>)}</div>
 {menu&&<Erase key={menu.id+menu.x+menu.y} x={menu.x} y={menu.y} close={()=>offer(null)} drop={()=>{offer(null);put(list.findIndex(x=>x?.id===menu.id),null)}}/>}</div>
 <div className="dSize"><Stepper label={T('Columnas')} less={T('Quitar una columna')} more={T('Añadir una columna')} value={cols} down={fits(cols-1,rows)} up={fits(cols+1,rows)} change={n=>size(n,rows)}/><Stepper label={T('Filas')} less={T('Quitar una fila')} more={T('Añadir una fila')} value={rows} down={fits(cols,rows-1)} up={fits(cols,rows+1)} change={n=>size(cols,n)}/></div>
 <small>{T('Arrastra un botón a otra casilla o al número de otra página.')}</small>
 <div className="pbar dPages">{pages.map((p,i)=><button key={i} data-to={'p'+i} className={over==='p'+i?'over':''} aria-label={T('Página {0}',i+1)} aria-pressed={i===now} onClick={()=>{turn(i);pick(0)}}>{i+1}</button>)}
 <button id="deckPage" disabled={pages.length>=most} onClick={()=>{update([...pages,{cols,rows,list:Array(cols*rows).fill(null)}]);turn(pages.length);pick(0)}}><LuPlus/>{T('Página')}</button>
 {pages.length>1&&list.every(x=>!x)&&<button aria-label={T('Quitar página')} onClick={()=>{update(pages.filter((_,i)=>i!==now));turn(Math.max(0,now-1));pick(0)}}><LuTrash2/></button>}</div>
 <h3 data-tip="deck" tabIndex="0">{T('Tu móvil')}</h3><Phone state={state} act={act} error={warn}/></div>
 <div>{b?<div key={b.id}><div className="pbar"><input id="deckName" aria-label={T('Nombre del botón')} placeholder={T('Nombre del botón')} maxLength={24} value={b.name} onChange={e=>change({name:e.target.value})}/>
 <button aria-label={T('Mover antes')} disabled={!at} onClick={()=>move(at,at-1)}><LuArrowLeft/></button><button aria-label={T('Mover después')} disabled={at===list.length-1} onClick={()=>move(at,at+1)}><LuArrowRight/></button><button id="deckDrop" aria-label={T('Quitar botón')} onClick={()=>put(at,null)}><LuTrash2/></button></div>
 <h3>{T('Qué hace')}</h3><div className="styles">{kinds.map(([key,label,I])=><button key={key} data-kind={key} aria-pressed={b.kind===key} onClick={()=>b.kind!==key&&kind(key)}><I/>{T(label)}</button>)}</div>
 {b.kind==='media'&&<div className="styles chips">{media.map(([key,label])=><button key={key} aria-pressed={b.media===key} onClick={()=>command(key)}>{T(label)}</button>)}</div>}
 {b.kind==='obs'&&<Studio b={b} obs={state.obs} change={change} act={act}/>}
 {b.kind==='keys'&&<Keys b={b} change={change}/>}
 {b.kind==='web'&&<Web b={b} change={change}/>}
 {b.kind==='app'&&<><button id="deckApp" className="dWide" onClick={program}><LuAppWindow/>{b.path?b.path.split('\\').pop():T('Elegir programa')}</button><small>{T('Sirve cualquier programa o acceso directo del PC.')}</small></>}
 {b.kind==='scene'&&<><select aria-label={T('Escena')} value={b.scene} onChange={e=>change({scene:e.target.value})}>{!scenes.includes(b.scene)&&<option value={b.scene}>{b.scene||T('Sin nombre')}</option>}{scenes.map((x,i)=><option key={i} value={x}>{x||T('Sin nombre')}</option>)}</select></>}
 {canHold(b)&&<Hold b={b} change={change}/>}
 <h3>{T('Color')}</h3><div className="dColors" role="group" aria-label={T('Color')}>{colors.map(([key,label])=><button key={key} aria-label={T(label)} title={T(label)} aria-pressed={b.color===key} style={{background:DECK.colors[key]}} onClick={()=>change({color:key})}/>)}</div>
 <h3>{T('Icono')}</h3><div className="dIcons" role="group" aria-label={T('Icono')}>{icons.map(([key,label])=><button key={key} aria-label={T(label)} title={T(label)} aria-pressed={b.icon===key} onClick={()=>change({icon:key})}><Icon name={key}/></button>)}</div></div>
 :<p>{T('Elige un hueco para añadir un botón.')}</p>}</div></div>
 {error&&<small role="alert">{error}</small>}</section></MotionConfig>
}
export default function Deck(){
 const [open,toggle]=useState(false);
 return <><button id="openDeck" title={T('Deck, botones en el móvil')} onClick={()=>toggle(true)}><LuLayoutGrid/><span className="lab">{T('Deck')}</span></button>
 {open&&<Drawer id="deck" title={T('Deck')} close={T('Cerrar Deck')} onClose={()=>toggle(false)}><Editor/></Drawer>}</>
}
