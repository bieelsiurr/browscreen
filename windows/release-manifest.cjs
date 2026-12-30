'use strict';
// Run only after Authenticode signing. No automatic publication.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {version}=require('./app/package.json'),channel=require('./app/channel.json');
const root=path.resolve(__dirname,'..');
const name='Browscreen-'+version+'-win-x64-Setup.exe';
const file=path.join(root,name);
assert(channel.feed&&channel.publicKey&&new URL(channel.feed).protocol==='https:','Configure the release channel first');
const keyPath=process.argv[2];
assert(keyPath&&path.isAbsolute(keyPath),'Supply a protected external Ed25519 key file path');
const project=fs.realpathSync(path.resolve(root,'../..'));
const relative=path.relative(project,fs.realpathSync(keyPath));
assert(relative.startsWith('..'+path.sep)||path.isAbsolute(relative),'Keep signing material outside the project');
const powershell=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
execFileSync(powershell,['-NoProfile','-NonInteractive','-Command',
 "$s=Get-AuthenticodeSignature -LiteralPath $env:RELEASE_FILE; if($s.Status -ne 'Valid' -or !$s.TimeStamperCertificate){exit 1}"],
 {env:{...process.env,RELEASE_FILE:file},windowsHide:true});
const bytes=fs.readFileSync(file);
const sha256=crypto.createHash('sha256').update(bytes).digest('hex');
assert.equal(fs.readFileSync(path.join(root,'SHA256.txt'),'utf8').trim().toLowerCase(),sha256);
const payload=Buffer.from(JSON.stringify({version,product:'browscreen-beta-win-x64',sha256,size:bytes.length,expires:Date.now()+30*86400000}));
const key=crypto.createPrivateKey(fs.readFileSync(keyPath));
assert.equal(key.asymmetricKeyType,'ed25519');
const signature=crypto.sign(null,payload,key);
assert(crypto.verify(null,payload,channel.publicKey,signature),'Mismatched public key');
fs.writeFileSync(path.join(root,'latest.json'),JSON.stringify({payload:payload.toString('base64'),signature:signature.toString('base64')}),{flag:'wx'});
console.log('Signed manifest created locally. Nothing uploaded.');
