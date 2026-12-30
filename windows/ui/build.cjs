'use strict';
const fs=require('node:fs'),path=require('node:path');
process.chdir(__dirname);
const read=file=>fs.readFileSync(file,'utf8');
const app=require('../app/package.json');
const React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),lu=require('react-icons/lu');
const icon=(Icon,props)=>renderToStaticMarkup(React.createElement(Icon,props));
// Los mismos iconos en el PC y en el móvil.
const deck=require('../app/deck.js'),deckIcons=Object.fromEntries(Object.entries({...deck.icons,_full:'LuMaximize'}).map(([k,name])=>[k,icon(lu[name],{'aria-hidden':true})]));
const bundle=require('esbuild').buildSync({entryPoints:['welcome.jsx'],bundle:true,format:'iife',platform:'browser',minify:true,target:'chrome120',define:{'process.env.NODE_ENV':'"production"',VERSION:JSON.stringify(app.version),DECK:JSON.stringify({icons:deckIcons,colors:deck.colors}),LOGO:JSON.stringify('data:image/svg+xml;base64,'+fs.readFileSync('../brand/marca.svg').toString('base64'))},write:false,legalComments:'inline'}).outputFiles[0].text;
const panel=read('panel.html').replaceAll('<!--icon:out-->',()=>icon(lu.LuArrowUpRight,{'aria-hidden':true})).replaceAll('<!--icon:close-->',()=>icon(lu.LuX,{'aria-hidden':true})).replace(/<!--icon:(Lu\w+)-->/g,(m,name)=>icon(lu[name],{'aria-hidden':true}));
const layout=read('layout.css').replace('__CHEVRON__',()=>'url("data:image/svg+xml,'+encodeURIComponent(icon(lu.LuChevronDown))+'")');
const html='<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Browscreen</title>\n<style>'+read('base.css')+'\n'+read('glass.css')+read('profiles.css')+layout+read('welcome.css')+read('settings.css')+'</style>\n'+panel+'\n<script type="application/json" id="pack">__PACK__</script><script>'+read('lang.js')+'\n'+read('flags.js')+read('renderer.js')+'\n</script><script>'+bundle.replace(/<\/script/gi,'<\\/script')+'</script></html>';
// Con letras que Inter no tiene, como las japonesas, manda la letra de Windows y no una antigua.
fs.writeFileSync('../app/pc.html',html.replaceAll('Inter,sans-serif','Inter,Segoe UI,Yu Gothic UI,sans-serif'));
fs.writeFileSync('../app/deck.html',read('deck.html').replace('__ICONS__',()=>JSON.stringify(deckIcons)));
const icons=Object.fromEntries(Object.entries({back:lu.LuDelete,ok:lu.LuArrowRight,full:lu.LuMaximize,exit:lu.LuMinimize,leave:lu.LuUnplug,sound:lu.LuVolume2}).map(([k,Icon])=>[k,icon(Icon)]));
fs.writeFileSync('../app/tv.html',read('receiver.html').replace('__ICONS__',()=>JSON.stringify(icons)));
let notices='';
for(const name of ['react','react-dom','scheduler','react-icons','motion','motion-dom','motion-utils','framer-motion']){
 const dir='node_modules/'+name+'/';
 notices+=name+' '+JSON.parse(read(dir+'package.json')).version+'\n'+read(dir+(fs.existsSync(dir+'LICENSE')?'LICENSE':'LICENSE.md'))+'\n\n';
}
fs.writeFileSync('../licenses/UI.txt',notices);
