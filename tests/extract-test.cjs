'use strict';
// Extract the NSIS payload as data only. Do not execute setup or its uninstaller.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),version=require(path.join(root,'windows/app/package.json')).version;
const archive=path.join(root,'Browscreen-'+version+'-win-x64-Setup.exe');
const seven=path.join(__dirname,'browser-test/node_modules/7zip-bin-full/win/x64/7z.exe');
const original=fs.readFileSync(path.join(__dirname,'last.txt'),'utf8').trim();
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').toUpperCase();
assert.equal(hash(archive),fs.readFileSync(path.join(root,'SHA256.txt'),'utf8').trim());
const extracted=fs.mkdtempSync(path.join(__dirname,'payload-'));
execFileSync(seven,['x',archive,'-o'+extracted,'-y'],{windowsHide:true});
const files=fs.readdirSync(original,{recursive:true}).filter(name=>fs.statSync(path.join(original,name)).isFile());
for(const name of files)assert.equal(hash(path.join(extracted,name)),hash(path.join(original,name)),name);
const extras=fs.readdirSync(extracted,{recursive:true}).filter(name=>fs.statSync(path.join(extracted,name)).isFile()&&!files.includes(name));
console.log('PASS:',files.length,'files match NSIS payload. Additional installer files:',extras);
assert(extras.every(n=>n.startsWith('$PLUGINSDIR\\')||n==='Uninstall.exe'));
if(!process.argv.includes('--static'))execFileSync(process.execPath,[path.join(__dirname,'smoke.cjs'),extracted],{stdio:'inherit',windowsHide:true});
// Lo extraido es una copia de last.txt. Solo se conserva si algo falla.
fs.rmSync(extracted,{recursive:true,force:true,maxRetries:5,retryDelay:300});
