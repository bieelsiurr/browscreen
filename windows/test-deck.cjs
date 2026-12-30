'use strict';
// Botones del móvil: configuración, permiso, firma de cada pulsación y convivencia con la pantalla. Sin teclas ni programas reales.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const {create,clean,sign,icons,colors,media}=require('./app/deck'),{launch}=require('./app/server');
const key=b=>({id:'a'.repeat(12),name:'Hola',icon:'star',color:'blue',kind:'keys',keys:[17,120],label:'Ctrl + F9',...b}),grid=(cols,rows,...b)=>({cols,rows,list:[...b,...Array(cols*rows-b.length).fill(null)]}),page=(...b)=>grid(2,3,...b);
// Configuración
assert.deepEqual(clean([page(key({otro:1}))])[0].list[0],key());
// Una página de antes de la 0.4.30 era una lista de seis
assert.deepEqual(clean([page(key()).list]),[page(key())]);assert.equal(clean([grid(6,6)])[0].list.length,36);
// Mantener: solo atajos y volumen
assert.equal(clean([page(key({hold:30}))])[0].list[0].hold,30);assert(!('hold' in clean([page(key({hold:0}))])[0].list[0]));for(const [m,h] of [['up',5],['play',undefined]])assert.equal(clean([page(key({kind:'media',media:m,hold:5}))])[0].list[0].hold,h);
for(const bad of [...[grid(7,1),grid(0,1),grid(1.5,2),{cols:2,rows:2,list:[null]},{cols:1,rows:1}].map(p=>[p]).concat([301,-1,1.5,'5'].map(hold=>[page(key({hold}))])),null,[],[[]],[page(key({id:'x'}))],[page(key({name:'x'.repeat(25)}))],[page(key({icon:'constructor'}))],[page(key({color:'red;x'}))],[page(key({kind:'cmd'}))],[page(key({keys:[1]}))],[page(key({keys:[17,17]}))],[page(key({keys:['17']}))],[page(key({kind:'media',media:'toString'}))],
 [page(key({kind:'web',url:'file:///c:/x'}))],[page(key({kind:'web',url:'javascript:1'}))],[page(key({kind:'web',url:'https://a:b@x.test'}))],[page(key({kind:'app',path:'C:\\x.exe'}))],[page(key(),key())],Array(6).fill(page())])assert.throws(()=>clean(bad),undefined,JSON.stringify(bad));
assert.equal(clean([page(key({kind:'app',path:'C:\\x.exe'}))],p=>p==='C:\\x.exe')[0].list[0].path,'C:\\x.exe');
const post=(port,data,headers={})=>new Promise((ok,no)=>{const body=typeof data==='string'?data:JSON.stringify(data),r=http.request({host:'127.0.0.1',port,path:'/botones',method:'POST',headers:{'Content-Length':Buffer.byteLength(body),...headers}},s=>{let t='';s.on('data',x=>t+=x);s.on('end',()=>ok([s.statusCode,t]))});r.on('error',no);r.end(body)});
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ts-deck-')),file=path.join(dir,'botones.bin');
 const vault={encryptStringAsync:async t=>Buffer.from([...Buffer.from(t)].map(x=>x^7)),decryptStringAsync:async b=>({result:Buffer.from([...b].map(x=>x^7)).toString()})};
 let clock=1e12,ran=[],fail=false,on=[],off=[];
 const boot=async()=>{const d=create({file,vault,now:()=>clock,run:async b=>{if(fail)throw Error('x');ran.push(b)},hold:async(b,ms)=>{if(fail)throw Error('x');on.push([b.id,ms]);return ()=>off.push(b.id)}});await d.load();return d};
 let d=await boot(),hub=await launch('127.0.0.1',{port:0,deck:m=>d.handle(m)});
 const phone=k=>{let salt='',turn=0;return {get last(){return this.sent},async send(body,change={}){
  const go=async()=>{const b=JSON.stringify(body.do==='look'?{p:2,...body}:body),t=++turn;this.sent={s:salt,t,b,m:sign(k,salt,t,b),...change};return post(hub.port,this.sent)};
  let r=await go();if(r[0]===409){salt=r[1];r=await go()}return r}}};
 try{
  // Sin vincular, nadie entra
  let p=phone('0'.repeat(32));assert.equal((await p.send({do:'look'}))[0],403);
  // El código se enseña, el móvil pide, el PC decide
  const {key:k}=await d.command({do:'pair'});p=phone(k);
  assert.deepEqual(await p.send({do:'look',name:'<b>Android'}),[202,'']);
  let x=await d.command({do:'get'});assert.equal(x.asking.name,'Otro dispositivo');assert(!x.waiting&&!x.phone,'un código solo sirve una vez');
  const id=x.pages[0].list[0].id;
  assert.equal((await p.send({do:'press',id}))[0],202);assert.equal(ran.length,0,'sin permiso no pulsa');
  await assert.rejects(d.command({do:'answer',id:'otro',allow:true}),/caducado/);
  await d.command({do:'answer',id:x.asking.id,allow:false});assert.deepEqual(await p.send({do:'look'}),[403,'no']);
  const {key:k2}=await d.command({do:'pair'});p=phone(k2);await p.send({do:'look',name:'Android'});
  x=await d.command({do:'get'});x=await d.command({do:'answer',id:x.asking.id,allow:true});assert.deepEqual(x.phone,{name:'Android',here:true});
  // Botones: solo lo que se ve
  let r=await p.send({do:'look'});assert.equal(r[0],200);const view=JSON.parse(r[1]);
  assert.deepEqual([view.pages[0].cols,view.pages[0].rows,view.pages[0].list[5].hold],[2,3,10]);assert.deepEqual(view.pages[0].list[0],{id,name:'Reproducir',icon:'play',color:colors.green});assert.equal(view.pages.length,1);
  assert.deepEqual(await p.send({do:'look',v:view.v}),[200,'']);
  assert.equal((await p.send({do:'press',id}))[0],200);assert.equal(ran[0].media,'play');
  // Repetir, cambiar o inventar un mensaje no vale
  assert.equal((await post(hub.port,p.last))[0],400,'repetido');
  assert.equal((await p.send({do:'press',id},{b:JSON.stringify({do:'press',id:'f'.repeat(12)})}))[0],403,'cambiado');
  assert.equal((await p.send({do:'press',id:'f'.repeat(12)}))[0],404);assert.equal(ran.length,1);
  fail=true;assert.equal((await p.send({do:'press',id}))[0],500);fail=false;
  assert.equal((await post(hub.port,p.last,{Origin:'http://otra.test'}))[0],403);assert.equal((await post(hub.port,'nada'))[0],400);assert.equal((await post(hub.port,'null'))[0],400);
  clock+=5000;for(let i=0;i<12;i++)assert.equal((await p.send({do:'press',id}))[0],200);assert.equal((await p.send({do:'press',id}))[0],429,'freno');clock+=2000;
  // Mantener pulsado: una vez al bajar, y se suelta al levantar, a su tiempo, sin noticias, o al cambiarlo
  const nap=()=>new Promise(r=>setTimeout(r,260)),long=key({id:'e'.repeat(12),hold:5}),withLong=grid(3,3,...x.pages[0].list,long),down={do:'down',id:long.id},keep={...down,do:'keep'};
  const save=async p=>d.command({do:'save',pages:[p]});await save(withLong);
  assert.equal((await p.send({do:'down',id}))[0],404,'no es de mantener');assert.equal((await p.send(keep))[0],410);
  assert.equal((await p.send(down))[0],200);assert.equal((await p.send(down))[0],200);assert.deepEqual(on,[[long.id,5000]]);clock+=2000;assert.equal((await p.send(keep))[0],200);await nap();assert.equal(off.length,0);
  await p.send({...down,do:'up'});await nap();assert.equal(off.length,1,'soltar');assert.equal((await p.send(keep))[0],410);
  let n=1;const ends=async(why,f)=>{assert.equal((await p.send(down))[0],200,why);await f();await nap();assert.equal(off.length,++n,why);clock+=2000};
  await ends('tiempo',async()=>{for(let i=0;i<3;i++){clock+=2000;await p.send(keep)}});
  await ends('sin noticias',async()=>{clock+=3000});
  await ends('cambiado',()=>save({...withLong,list:withLong.list.map(b=>b?.id===long.id?{...b,hold:6}:b)}));await save(withLong);
  await ends('cierre',async()=>d.stop());
  assert.equal((await p.send(down))[0],200);await save({...withLong,cols:9,rows:1}).catch(()=>{});await save(grid(1,9,...withLong.list)).catch(()=>{});await save(grid(4,3,...withLong.list));await nap();assert.equal(off.length,n,'cambiar la cuadrícula no suelta');await p.send({...down,do:'up'});
  fail=true;assert.equal((await p.send(down))[0],500);fail=false;assert.equal((await p.send(keep))[0],410);clock+=5000;await save(x.pages[0]);
  // Una página de antes de la actualización se vuelve a cargar
  assert.equal(JSON.parse((await p.send({do:'look',p:1}))[1]).lang,'');
  // Varias páginas
  const extra=key({id:'b'.repeat(12)}),two=[x.pages[0],page(extra)];await d.command({do:'save',pages:two});
  assert.equal((await p.send({do:'press',id:extra.id}))[0],200);
  r=JSON.parse((await p.send({do:'look'}))[1]);assert.equal(r.pages.length,2);assert(!JSON.stringify(r).includes('Ctrl')&&!JSON.stringify(r).includes('keys'),'el móvil no recibe lo que hace');
  // No estorba a la pantalla
  assert(!hub.info().owner&&!hub.info().enabled);
  // Al reiniciar sigue el móvil, y un mensaje viejo no vale
  const old=p.last;assert(!fs.readFileSync(file).includes(k2));d=await boot();assert.equal((await post(hub.port,old))[0],409);assert.equal((await p.send({do:'look'}))[0],200);
  x=await d.command({do:'get'});assert.deepEqual(x.pages,two);assert.equal(x.phone.name,'Android');
  await d.command({do:'forget'});assert.deepEqual(await p.send({do:'look'}),[403,'']);
  // Caduca
  const {key:k3}=await d.command({do:'pair'});clock+=300001;assert.equal((await phone(k3).send({do:'look'}))[0],403);
  // Probar claves al azar tiene freno
  let last;for(let i=0;i<25;i++)last=await phone(String(i).padStart(32,'0')).send({do:'look'});assert.equal(last[0],429);
  // Un archivo estropeado no impide abrir
  fs.writeFileSync(file,'basura');d=await boot();assert.equal((await d.command({do:'get'})).pages.length,1);assert(fs.existsSync(file+'.old'));
  // Sin botones, la dirección no existe
  const plain=await launch('127.0.0.1',{port:0});assert.equal((await post(plain.port,{}))[0],404);plain.close();
 }finally{hub.close();fs.rmSync(dir,{recursive:true,force:true})}
 console.log('PASS: botones, permiso, firma, repetición y reinicio')
})().catch(e=>{console.error(e);process.exitCode=1});
