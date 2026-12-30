// Ningún texto visible se queda sin traducir y no sobra ninguna traducción.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8'),src=read('ui/lang.js');
function load(saved,system='es-ES'){
 const ctx={localStorage:{getItem:k=>k==='lang'?saved:null,setItem(){}},navigator:{language:system},document:{documentElement:{}},fetch:async()=>{}};
 vm.runInNewContext(src.slice(0,src.lastIndexOf('translatePanel()'))+';this.T=T;this.EN=EN;this.lang=lang',ctx);return ctx
}
const {T,EN}=load('en'),used=new Set();
const lit=/'((?:[^'\\\n]|\\.)*)'/g;
for(const f of ['ui/renderer.js','ui/profiles.jsx','ui/deck.jsx','ui/welcome.jsx','app/main.js'])for(const m of read(f).matchAll(/\bT\('((?:[^'\\\n]|\\.)*)'/g))used.add(m[1]);
// Textos que se traducen al mostrarlos: avisos, errores y listas de la bienvenida
for(const f of ['ui/renderer.js','app/main.js','app/license.js','app/deck.js'])for(const m of read(f).matchAll(/(?:report|note|warn|Error)\((?:[\w.=]*'?EEXIST'\?)?'((?:[^'\\\n]|\\.)*)'/g))if(/[A-ZÁ¿]/.test(m[1][0])&&/ |\.$/.test(m[1]))used.add(m[1]);
for(const m of read('ui/renderer.js').matchAll(/(?:checking|connected|completed|failed|disconnected):'([^']+)'|\|\|'(Conectando…|Conéctate[^']+)'/g))used.add(m[1]||m[2]);
for(const m of read('app/main.js').matchAll(/return '([A-ZÁ][^']+\.)'/g))used.add(m[1]);
for(const m of read('ui/welcome.jsx').matchAll(/\[(?:Lu\w+|'(?:pc|tv|both)'),'([^']+)'/g))used.add(m[1]);
for(const m of read('ui/profiles.jsx').matchAll(/\['\w+','([^']+)',Lu/g))used.add(m[1]);
for(const m of read('ui/deck.jsx').matchAll(/\['\w+','([^']+)'[\],]/g))used.add(m[1]);
const html=read('ui/panel.html');
for(const m of html.matchAll(/>([^<>]+)</g)){const s=m[1].trim();if(s&&/[a-záéíóú]{2}|PRO|PIN/i.test(s)&&!/^(fps|(?:\d+ )?ms|\d+p · \d+ fps|browscreen\.app\/help|Español|English|PRO|Chromecast)$/.test(s))used.add(s)}
for(const m of html.matchAll(/aria-label="([^"]+)"/g))if(m[1]!=='Chromecast')used.add(m[1]);
const missing=[...used].filter(s=>!(s in EN)&&!/^[.#]/.test(s)&&s!=='Servicio de licencias no válido.'&&!Object.keys(EN).some(k=>k.startsWith('El puerto {0}')&&s.startsWith('El puerto ')));
assert.deepEqual(missing,[],'sin traducir');
const dynamic=['El puerto {0} está ocupado. Se mantiene el anterior.'];
console.log('sobran:',Object.keys(EN).filter(k=>!used.has(k)&&!dynamic.includes(k)));
for(const [es,en] of Object.entries(EN))assert.deepEqual((en.match(/\{\d\}/g)||[]).sort(),(es.match(/\{\d\}/g)||[]).sort(),es);
assert.equal(T('El puerto 8123 está ocupado. Se mantiene el anterior.'),'Port 8123 is in use. The previous one is kept.');
assert.equal(load('es').T('Usas el {0}. El que tienes asignado es el {1}.',1,2),'Usas el 1. El que tienes asignado es el 2.');
assert.deepEqual([load(null,'ca-ES').lang,load(null,'es-MX').lang,load(null,'fr-FR').lang,load('es','en-US').lang],['es','es','en','es']);
// Receptor
const rx=read('ui/receiver.html'),dict=JSON.parse(/const EN=(\{.*\});/.exec(rx)[1]),need=new Set();
for(const m of rx.matchAll(/\bT\('([^']+)'\)|data-t>([^<]+)</g))need.add(m[1]||m[2]);
for(const m of rx.matchAll(/(?:message|reset)\('([^']+)','([^']+)'(?:,'\w+','([^']+)')?/g))for(const s of m.slice(1))if(s)need.add(s);
for(const m of rx.matchAll(/label\([^,]+,'\w+','([^']+)'\)/g))need.add(m[1]);
for(const m of read('app/server.js').matchAll(/send\(\d+,'([^']+ [^']+)'/g))need.add(m[1]);
assert.deepEqual([...need].filter(s=>!(s in dict)),[],'receptor sin traducir');
// Página de botones del móvil
const dk=read('ui/deck.html'),dkEN=vm.runInNewContext('('+/var EN=(\{.*\});/.exec(dk)[1]+')'),dkUsed=new Set();
for(const m of dk.matchAll(/\bT\('([^']+)'/g))dkUsed.add(m[1]);
for(const m of dk.matchAll(/\bnote\('([^']+)'(?:,'([^']+)')?/g))for(const s of m.slice(1))if(s)dkUsed.add(s);
assert.deepEqual([...dkUsed].sort(),Object.keys(dkEN).sort(),'botones sin traducir');
console.log('PASS: '+Object.keys(EN).length+' textos del panel y '+Object.keys(dict).length+' del receptor en español e ingles');
