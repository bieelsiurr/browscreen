const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const dist=fs.readFileSync(path.join(__dirname,'last.txt'),'utf8').trim();
assert.equal(path.dirname(dist),__dirname);
const src=path.join(root,'windows/app'),app=path.join(dist,'resources/app');
const files=['cast.js','cast.json','channel.json','deck.html','deck.js','favicon.ico','icon.ico','icon.png','idle.js','languages.js','license.js','license.json','main.js','obs.js','package.json','pc.html','pixels.js','qrcode.js','server.js','touch.png','tv.html','updates.js'];
assert.deepEqual(fs.readdirSync(app).sort(),files);
for(const file of files)assert(fs.readFileSync(path.join(app,file)).equals(fs.readFileSync(path.join(src,file))),file);
function scan(folder){
 for(const f of fs.readdirSync(folder,{withFileTypes:true})){
  const file=path.join(folder,f.name);
  assert(!f.isSymbolicLink());
  assert(!/^(Cookies|Local Storage|Local State|Cache|Session Storage|History|Preferences)$|\.(log|pdb|pem|key|pfx)$/i.test(f.name),file);
  if(f.isDirectory()){scan(file);continue}
  const data=fs.readFileSync(file);
  for(const encoding of ['utf8','utf16le'])assert(!data.includes(Buffer.from(process.env.USERPROFILE,encoding)),file);
 }
}
scan(dist);
{const from=path.join(root,'windows/licenses'),to=path.join(dist,'resources/licenses');
 for(const f of fs.readdirSync(from))assert(fs.readFileSync(path.join(to,f)).equals(fs.readFileSync(path.join(from,f))),f);
 assert(fs.readFileSync(path.join(to,'Rust-standard-library.html'),'utf8').includes('The Rust Standard Library'))}
{const v=require('node:child_process').execFileSync('powershell.exe',['-NoProfile','-Command',"$v=(Get-Item '"+path.join(dist,'Browscreen.exe')+"').VersionInfo;$v.FileDescription+'|'+$v.ProductVersion"],{encoding:'utf8'}).trim();assert.equal(v,'Browscreen|'+require(path.join(src,'package.json')).version)}
{const exe=fs.readFileSync(path.join(dist,'Browscreen.exe')),mark='dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX',at=exe.indexOf(mark)+mark.length;
 // Sin modo Node, NODE_OPTIONS ni --inspect.
 assert(at>mark.length&&exe[at]===1);for(const k of [0,2,3])assert.equal(exe[at+2+k],48,'interruptor '+k)}
assert(fs.statSync(path.join(dist,'resources','Desktop.exe')).size>1000);
assert(fs.statSync(path.join(dist,'resources','Network.exe')).size>1000);
assert(fs.statSync(path.join(dist,'resources','Keys.exe')).size>1000);
assert(fs.statSync(path.join(dist,'resources','browscreen-engine.exe')).size>100000);
const helper=fs.readFileSync(path.join(dist,'resources','MonitorSetup.exe'));
for(const name of ['MttVDD.cat','MttVDD.dll','MttVDD.inf','win10/MttVDD.cat','win10/MttVDD.dll','win10/MttVDD.inf','nefconc.exe']){
 const payload=fs.readFileSync(path.join(root,'windows','driver',name));
 assert(helper.includes(payload),'Driver payload differs: '+name);
}
const uninstall=fs.readFileSync(path.join(__dirname,'list.nsh'),'ascii').trim().split(/\r?\n/);
const entries=fs.readdirSync(dist,{recursive:true}).map(name=>{
 const op=fs.statSync(path.join(dist,name)).isDirectory()?'RMDir':'Delete';
 return op+' "$INSTDIR\\'+name+'"';
});
assert.deepEqual(uninstall.sort(),entries.sort(),'NSIS uninstaller file list');
console.log('PASS: embedded driver files and uninstaller inventory');
const exe=fs.readFileSync(path.join(root,'Browscreen-'+require(path.join(src,'package.json')).version+'-win-x64-Setup.exe'));
const sha=require('node:crypto').createHash('sha256').update(exe).digest('hex').toUpperCase();
assert.equal(sha,fs.readFileSync(path.join(root,'SHA256.txt'),'utf8').trim());
assert.equal(exe.toString('ascii',0,2),'MZ');
const header=exe.indexOf(Buffer.from('efbeadde4e756c6c736f6674496e7374','hex'))-4;
assert(header>0 && header%512===0);
const end=header+exe.readUInt32LE(header+24);
assert(end<=exe.length);
assert.equal(require('node:zlib').crc32(exe.subarray(512,end-4)),exe.readUInt32LE(end-4));
console.log('PASS',sha,exe.length,'bytes, NSIS CRC, app source and package checks');
