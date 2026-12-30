'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs/promises'),path=require('node:path');
const updates=require('./app/updates'),{version}=require('./app/package.json'),next=version.replace(/\d+$/,n=>+n+1);
(async()=>{
 const {publicKey,privateKey}=crypto.generateKeyPairSync('ed25519');
 const config={feed:'https://test.invalid/releases/latest.json',publicKey:publicKey.export({format:'pem',type:'spki'})};
 const data=Buffer.from('fixture only');
 const base={product:'browscreen-beta-win-x64',version:next,expires:Date.now()+60000,size:data.length,sha256:crypto.createHash('sha256').update(data).digest('hex')};
 const envelope=(values={},bad=false)=>{
  const raw=Buffer.from(JSON.stringify({...base,...values}));
  const signature=crypto.sign(null,raw,privateKey);
  if(bad)signature[0]^=1;
  return JSON.stringify({payload:raw.toString('base64'),signature:signature.toString('base64')});
 };
 const response=body=>async(url,options)=>{
  assert.equal(options.redirect,'error');assert.equal(options.credentials,'omit');
  assert.equal(url.origin,'https://test.invalid');
  return new Response(body);
 };
 const check=(fields,bad)=>updates.check(config,response(envelope(fields,bad)));
 let count=0,current=false;
 const notices=updates.notices(config,async()=>{count++;return check(current?{version}:{})});
 assert.equal(notices.version(),'');
 await Promise.all([notices.refresh(),notices.refresh(true)]);
 assert.equal(count,1);assert.equal(notices.version(),next);
 await notices.refresh();assert.equal(count,1);
 current=true;await notices.refresh(true);assert.equal(count,2);assert.equal(notices.version(),'');
 // Ensayo de retirada y sustitución de la clave pública en un cliente nuevo.
 const rotated=crypto.generateKeyPairSync('ed25519');
 const replacement={...config,publicKey:rotated.publicKey.export({format:'pem',type:'spki'})};
 await assert.rejects(updates.check(replacement,response(envelope())));
 const payload=Buffer.from(JSON.stringify(base));
 const fresh=JSON.stringify({payload:payload.toString('base64'),signature:crypto.sign(null,payload,rotated.privateKey).toString('base64')});
 await assert.rejects(updates.check(config,response(fresh)));
 assert.equal((await updates.check(replacement,response(fresh))).version,next);
 // Aviso sin canal firmado: solo un número, por HTTPS y sin descargar nada.
 const says=body=>updates.latest('https://test.invalid',async(url,options)=>{assert.equal(url.href,'https://test.invalid/api/version');return response(typeof body==='string'?body:JSON.stringify(body))(url,options)});
 assert.equal((await says({version:next})).version,next);
 for(const v of [version,'0.1.0',''])assert.equal(await says({version:v}),null);
 for(const bad of [{version:'9.9.9/../x'},{version:{}},'<html>',' '.repeat(1025)])await assert.rejects(says(bad));
 await assert.rejects(updates.latest('http://test.invalid',response('{}')));
 await assert.rejects(updates.latest('https://test.invalid',async()=>new Response('',{status:404})));
 const web=updates.notices('https://test.invalid',()=>says({version:next}));await web.refresh();assert.equal(web.version(),next);
 const invalid=updates.notices(config,()=>check({},true));
 await assert.rejects(invalid.refresh());assert.equal(invalid.version(),'');
 await assert.rejects(updates.check({...config,feed:'http://test.invalid/'},response(envelope())));
 await assert.rejects(check({},true));
 for(const fields of [{expires:1},{product:'other'},{version:'1.2.3/../x'},{size:1e10},{sha256:'bad'}])await assert.rejects(check(fields));
 assert.equal(await check({version:'0.1.0'}),null);
 assert.equal(await check({version}),null);
 await assert.rejects(updates.check(config,response(' '.repeat(16385))));
 const release=await check({});
 assert.equal(release.url.href,'https://test.invalid/releases/Browscreen-'+next+'-win-x64-Setup.exe');
 const dir=await fs.mkdtemp(path.resolve(__dirname,'../tests/update-test-'));
 const file=path.join(dir,release.name);
 try{
  for(const body of [Buffer.alloc(data.length),data.subarray(1),Buffer.alloc(data.length+1)])await assert.rejects(updates.download(release,dir,response(body)));
  const interrupted=async()=>({status:200,headers:new Headers(),body:(async function*(){yield data.subarray(0,3);throw Error('offline')})()});
  await assert.rejects(updates.download(release,dir,interrupted),/offline/);
  const chunks=async()=>({status:200,headers:new Headers(),body:(async function*(){for(const b of data)yield Buffer.from([b])})()});
  const expired={...release};
  await assert.rejects(updates.download(expired,dir,async()=>{expired.expires=1;return chunks()}));
  assert.deepEqual(await fs.readdir(dir),[]);
  assert.equal(await updates.download(release,dir,chunks),file);
  assert.deepEqual(await fs.readFile(file),data);
  await assert.rejects(updates.download(release,dir,response(data)),{code:'EEXIST'});
  assert.deepEqual(await fs.readdir(dir),[release.name]);
  assert.deepEqual(await fs.readFile(file),data);
  console.log('PASS: signature, HTTPS, expiry, version, product, size, hash and no overwrite');
 }finally{
  await fs.unlink(file).catch(()=>{});await fs.rmdir(dir);
 }
})().catch(err=>{console.error(err);process.exitCode=1});
