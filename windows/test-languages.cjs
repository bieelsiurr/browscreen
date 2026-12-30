'use strict';
// Descarga de idiomas: módulo real con una web inventada. Sin internet ni datos del usuario.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{create}=require('./app/languages'),{launch}=require('./app/server');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bs-idiomas-')),file=path.join(dir,'idioma.json');
(async()=>{
 let down=false,asked=[],files={lista:[{tag:'fr',name:'Français'},{tag:'../x',name:'Malo'},{tag:'de',name:'<b>'}],
  fr:{Compartir:'Partager','Página {0}':'Page {0}','Escena {0}':'Scène','Red':'<img src=x>','Sonido':7},vacio:{},xx:{a:' '}};
 const request=async(url,o)=>{asked.push(url);assert.equal(o.redirect,'error');if(down)throw Error('fetch failed');const x=files[url.split('/').at(-1).slice(0,-5)];return x===undefined?new Response('',{status:404}):Response.json(x)};
 const boot=(version='1.0.0')=>create({url:'https://web.test',file,version,request});
 let l=boot();
 assert.deepEqual(asked,[],'al abrir no contacta con nadie');assert.equal(l.current(),null);
 assert.deepEqual(await l.list(),[{tag:'fr',name:'Français'}]);await l.list();assert.equal(asked.length,1,'la lista se pide una vez');
 await l.use('fr');assert.deepEqual(l.pack('fr'),{lang:'fr',version:'1.0.0',texts:{Compartir:'Partager','Página {0}':'Page {0}'}},'descarta HTML, valores perdidos y lo que no es texto');assert.equal(l.pack('de'),null);
 // Guardado: sin internet sigue
 down=true;l=boot();assert.equal(l.pack('fr').texts.Compartir,'Partager');asked=[];await l.use('fr');assert.equal(asked.length,0);
 await assert.rejects(l.use('de'),/No se pudo descargar/);assert.ok(l.pack('fr'),'un fallo no quita el idioma que había');assert.deepEqual(await l.list(),[{tag:'fr',name:'Français'}]);
 for(const bad of ['../fr','FR','fr/x','',null,'fr?x'])await assert.rejects(l.use(bad),/no válido/);
 // Otra versión: usa lo guardado y renueva por detrás. Sin red, lo conserva
 l=boot('1.1.0');await l.use('fr');await new Promise(r=>setTimeout(r,30));assert.equal(l.pack('fr').version,'1.0.0');
 down=false;files.fr={Compartir:'Partager !'};await l.use('fr');await new Promise(r=>setTimeout(r,60));assert.equal(l.pack('fr').texts.Compartir,'Partager !');assert.equal(boot('1.1.0').pack('fr').version,'1.1.0');
 await assert.rejects(l.use('xx'));await assert.rejects(l.use('zz'));
 // Varios paquetes sin red, incluidos sus nombres. Una renovación tardía no pisa la elección.
 files.lista.push({tag:'it',name:'Italiano'});files.it={Compartir:'Condividi'};
 l=boot('1.1.0');await l.list();await l.use('it');down=true;l=boot('1.1.0');
 assert.deepEqual((await l.list()).map(x=>x.name),['Français','Italiano']);
 await l.use('fr');assert.equal(l.current().texts.Compartir,'Partager !');
 await l.use('it');assert.equal(boot().current().lang,'it');
 down=false;l=boot('1.2.0');await l.use('it');await l.use('fr');await new Promise(r=>setTimeout(r,60));
 assert.equal(boot().current().lang,'fr');
 fs.writeFileSync(file,'{roto');assert.equal(boot().current(),null);
 // El receptor y los botones reciben los textos
 const pack=JSON.stringify({lang:'fr',texts:{Conectar:'Connecter $& $1'}}),hub=await launch('127.0.0.1',{port:0,lang:()=>'fr',pack:()=>pack,deck:()=>[404,'']});
 for(const at of ['/','/botones']){const html=await (await fetch(new URL(at,hub.url))).text();assert.ok(html.includes(pack)&&!html.includes('__PACK__')&&!html.includes('__LANG__'),at)}
 hub.close();fs.rmSync(dir,{recursive:true});console.log('PASS: idiomas descargados, guardados, sin red y en el receptor')
})().catch(e=>{console.error(e);process.exit(1)});
