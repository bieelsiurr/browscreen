'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawn,execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const dist=process.argv[2]||fs.readFileSync(path.join(__dirname,'last.txt'),'utf8').trim();
assert.equal(path.dirname(dist),__dirname);
assert.match(path.basename(dist),/^(pkg-[a-f0-9]{7}|payload-[a-zA-Z0-9]{6})$/);
const app=path.join(dist,'resources','app');
for(const name of fs.readdirSync(app))assert(fs.readFileSync(path.join(app,name)).equals(fs.readFileSync(path.resolve(__dirname,'../windows/app',name))));
// El paquete debe ignorarlo: Build.ps1 apaga el modo Node.
process.env.ELECTRON_RUN_AS_NODE='1';
const child=spawn(path.join(dist,'Browscreen.exe'),['--smoke-test'],{windowsHide:true,timeout:20000,stdio:'ignore'});
let found=false,unexpected=false;
const timer=setInterval(()=>{
 const output=execFileSync(path.join(process.env.SystemRoot,'System32','netstat.exe'),['-ano','-p','tcp'],{windowsHide:true,encoding:'utf8'});
 for(const line of output.split(/\r?\n/)){
  const [type,address,peer,state,pid]=line.trim().split(/\s+/);
  if(type!=='TCP'||Number(pid)!==child.pid||!['0.0.0.0:0','[::]:0'].includes(peer))continue;
  if(!/^127\.0\.0\.1:\d+$/.test(address)||address.endsWith(':6767'))unexpected=true;
  else found=true;
 }
},250);
child.once('exit',code=>{
 clearInterval(timer);assert.equal(code,0);assert(found&&!unexpected);
 console.log('PASS: packaged smoke, source match, loopback listener and clean exit');
});
