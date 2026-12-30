'use strict';
// Todo lo que se reparte tiene su aviso, con la version que se usa. Falla al actualizar una dependencia sin revisar el suyo.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const rust=read('licenses/Rust-dependencies.txt'),lock=read('native/Cargo.lock').replace(/\r/g,'');
const has=new Set([...rust.matchAll(/^([a-z][a-z0-9_-]*-\d+\.\d+\.\d+)\s*$/gm)].map(m=>m[1])),deps=new Map();
for(const b of lock.split('[[package]]').slice(1)){
 const f=k=>b.match(new RegExp('^'+k+' = "(.+)"','m'))?.[1],list=b.match(/dependencies = \[([^\]]*)/)?.[1]||'';
 deps.set(f('name')+'-'+f('version'),[...list.matchAll(/"([^" ]+)(?: ([^" ]+))?"/g)].map(m=>[m[1],m[2]]))
}
const seen=new Set();
(function walk(id){if(seen.has(id))return;seen.add(id);for(const [n,v] of deps.get(id)||[])if(!/^wasm-bindgen/.test(n))walk(v?n+'-'+v:[...deps.keys()].find(k=>k.replace(/-\d+\.\d+\.\d+$/,'')===n))})([...deps.keys()].find(k=>k.startsWith('browscreen-engine')));
for(const id of seen)if(!id.startsWith('browscreen'))assert(has.has(id),'Falta el aviso de '+id);
const ui=read('licenses/UI.txt'),pkgs=JSON.parse(read('ui/package-lock.json')).packages;
for(const n of ['react','react-dom','scheduler','react-icons','motion','motion-dom','motion-utils','framer-motion'])assert(ui.includes(n+' '+pkgs['node_modules/'+n].version+'\n'),'UI.txt: '+n);
for(const [f,text] of [['Inter-OFL','SIL Open Font License'],['Lucide','Cole Bemis'],['NSIS','NSIS'],['Virtual-Display-Driver','Virtual Display'],['nefcon','Nefarius'],['qrcode-generator','Kazuhiko Arase'],['MinGW-w64-runtime','mingw-w64']])assert(read('licenses/'+f+'.txt').includes(text),f);
const gradle=read('../android/app/build.gradle.kts');
assert.deepEqual([...gradle.matchAll(/implementation\("([^"]+)"\)/g)].map(m=>m[1].split(':').slice(0,2).join(':')),['io.github.webrtc-sdk:android'],'Dependencia nueva en Android: anade su aviso');
for(const [,f] of gradle.matchAll(/"(\.\.[^"]*licenses\/[^"]+)"/g))assert(fs.existsSync(path.join(__dirname,'../android/app',f)),f);
console.log('PASS avisos de terceros: '+(seen.size-1)+' de Rust, 8 de la interfaz, 7 de otras piezas y los de Android');
