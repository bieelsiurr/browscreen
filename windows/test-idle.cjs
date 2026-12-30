// Fondos de reposo: valores admitidos y cambio de escena por hora.
const assert=require('node:assert/strict'),idle=require('./app/idle.js');
const p={desktop:false,color:'#123456',style:'clock',delay:15,image:'',scene:0},jpg='data:image/jpeg;base64,AAAA';
// Una escena guardada antes de la 0.4.25 sigue valiendo
assert.deepEqual(idle.clean(p),{...p,...idle.base});
assert.equal(idle.clean({...p,name:'x',otro:1}).name,undefined);
for(const bad of [null,{...p,scene:-1},{...p,color:'red'},{...p,image:'https://example.com'},{...p,style:'web'},{...p,ink:'red'},{...p,ink:null},{...p,end:'url(x)'},{...p,font:'x}'},{...p,place:'top'},{...p,note:'x'.repeat(81)},{...p,note:1},{...p,zone:'Marte/Base'},{...p,goal:'mañana'},{...p,goal:'2027-13-40T99:99'},{...p,blur:41},{...p,blur:1.5},{...p,dim:-1},{...p,seconds:'si'}])assert.throws(()=>idle.clean(bad),/Perfil no válido/,JSON.stringify(bad));
const full=idle.clean({...p,style:'image',image:jpg,over:true,blur:12,dim:30,font:'bahn',ink:'#ffffff',end:'#000000',big:true,place:'left',note:'hola',zone:'Asia/Tokyo',city:'Tokio',goal:'2027-01-01T00:00',goalName:'Año nuevo',seconds:false,half:true});
assert.equal(full.font,'bahn');assert.equal(full.image,jpg);assert.equal(full.note,'hola');
// Horario
const at=(d,h,m=0)=>+new Date(2027,0,d,h,m),day={from:'08:00'},night={from:'21:30'},none={};
assert.equal(idle.due([none,day,night],at(5,7,59),at(5,8,0)),1);
assert.equal(idle.due([none,day,night],at(5,8,0),at(5,8,1)),-1,'solo una vez');
assert.equal(idle.due([none,day,night],at(4,12),at(5,7)),2,'app cerrada por la noche');
assert.equal(idle.due([none,day,night],at(1,12),at(5,9)),1,'manda la última');
assert.equal(idle.due([none,{from:'x'},{from:''}],0,at(5,9)),-1);
// Viaja como texto a la otra ventana
assert.doesNotThrow(()=>Function('return '+idle.draw.toString()));
console.log('PASS: fondos y horario');
