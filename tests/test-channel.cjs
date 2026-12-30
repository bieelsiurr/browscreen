'use strict';
// HTTPS privado de prueba. Confianza solo en este proceso, sin cambiar el almacén del sistema.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const crypto=require('node:crypto'),https=require('node:https'),tls=require('node:tls');
const {execFileSync}=require('node:child_process');
const updates=require('../windows/app/updates');
const {version}=require('../windows/app/package.json');
const next=version.replace(/\d+$/,n=>Number(n)+1);
const openssl=path.join(process.env.ProgramFiles,'Git/usr/bin/openssl.exe');
const temp=fs.mkdtempSync(path.join(__dirname,'update-test-'));
const read=name=>fs.readFileSync(path.join(temp,name));
(async()=>{
 let server;
 try{
  execFileSync(openssl,['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1','-keyout','test.key','-out','test.crt'],{cwd:temp,windowsHide:true,stdio:'pipe'});
  const data=Buffer.from('fixture only'),keys=crypto.generateKeyPairSync('ed25519');
  let status=503,bad=false,withdrawn=false;
  server=https.createServer({key:read('test.key'),cert:read('test.crt')},(req,res)=>{
   if(req.url==='/updates/latest.json'){
    const payload=Buffer.from(JSON.stringify({version:withdrawn?version:next,product:'browscreen-beta-win-x64',sha256:crypto.createHash('sha256').update(data).digest('hex'),size:data.length,expires:Date.now()+60000}));
    res.writeHead(status);res.end(JSON.stringify({payload:payload.toString('base64'),signature:crypto.sign(null,payload,keys.privateKey).toString('base64')}));
   }else if(req.url==='/updates/Browscreen-'+next+'-win-x64-Setup.exe')res.end(bad?Buffer.alloc(data.length):data);
   else{res.writeHead(404);res.end()}
  });
  await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok));
  const config={feed:'https://127.0.0.1:'+server.address().port+'/updates/latest.json',publicKey:keys.publicKey.export({format:'pem',type:'spki'})};
  await assert.rejects(updates.check(config),e=>e.cause?.code==='DEPTH_ZERO_SELF_SIGNED_CERT');
  tls.setDefaultCACertificates([read('test.crt').toString()]);
  const notices=updates.notices(config);
  await assert.rejects(notices.refresh());assert.equal(notices.version(),'');
  status=200;
  const release=await notices.refresh(true);assert.equal(notices.version(),next);
  bad=true;await assert.rejects(updates.download(release,temp));
  assert(!fs.existsSync(path.join(temp,release.name)));
  bad=false;await updates.download(release,temp);assert.deepEqual(read(release.name),data);
  withdrawn=true;await notices.refresh(true);assert.equal(notices.version(),'');
  console.log('PASS HTTPS local, rechazo de certificado desconocido, recuperación, integridad y retirada');
 }finally{
  if(server){server.close();server.closeAllConnections()}
  if(path.dirname(fs.realpathSync(temp))===fs.realpathSync(__dirname)&&path.basename(temp).startsWith('update-test-'))fs.rmSync(temp,{recursive:true});
 }
})().catch(e=>{console.error(e.message,e.cause?.code);process.exitCode=1});
