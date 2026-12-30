'use strict';
// Archivos ocupados al actualizar. Usa el tramo real de setup.nsi en un instalador de muestra que solo escribe en su carpeta temporal.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync,spawn}=require('node:child_process');
const script=fs.readFileSync(path.resolve(__dirname,'../windows/setup.nsi'),'utf8').replace(/\r\n/g,'\n');
const from=script.indexOf(' latest:\n'),to=script.indexOf(' !ifdef SIGNED_UNINSTALLER',from);assert(from>0&&to>from);
const temp=fs.mkdtempSync(path.join(__dirname,'sandbox-locks-')),children=[];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function hold(file,seconds){
 const flag=file+'.flag',p=spawn('powershell.exe',['-NoProfile','-Command',`$f=[IO.File]::Open('${file}','Open','Read','Read');Set-Content '${flag}' 1;Start-Sleep ${seconds};$f.Close()`],{windowsHide:true,stdio:'inherit'});children.push(p);
 for(let i=0;!fs.existsSync(flag);i++){if(i>150)throw Error('sin bloqueo');await wait(100)}
}
async function run(name,file,seconds,want){
 const dir=path.join(temp,name);fs.mkdirSync(dir);for(const f of ['Browscreen.exe','otro.dll'])fs.writeFileSync(path.join(dir,f),'vieja');
 if(file)await hold(path.join(dir,file),seconds);
 const t=Date.now(),code=await new Promise((r,j)=>spawn(path.join(temp,'muestra.exe'),['/S','/D='+dir],{windowsHide:true}).on('error',j).on('exit',r));
 const now=['Browscreen.exe','otro.dll'].map(f=>fs.readFileSync(path.join(dir,f),'utf8'));
 console.log(name,'código',code,Date.now()-t,'ms',now.join(' '));assert.equal(code,want,name);
 if(!want)assert.deepEqual(now,['nueva','nueva'],name);else if(want===2)assert.deepEqual(now,['vieja','vieja'],name)
}
(async()=>{
 try{
  fs.mkdirSync(path.join(temp,'dist'));for(const f of ['Browscreen.exe','otro.dll'])fs.writeFileSync(path.join(temp,'dist',f),'nueva');
  fs.writeFileSync(path.join(temp,'m.nsi'),'Unicode true\nSilentInstall silent\nRequestExecutionLevel user\nName muestra\nOutFile muestra.exe\nSection\n'+script.slice(from,to).replaceAll('$(Text4)','ocupado')+'SectionEnd\n');
  execFileSync(path.join(__dirname,'nsis/Bin/makensis.exe'),['/V2','/DDIST=dist','m.nsi'],{cwd:temp,stdio:'inherit',windowsHide:true});
  await Promise.all([run('libre','',0,0),run('ejecutable','Browscreen.exe',4,0),run('biblioteca','otro.dll',4,0),run('ejecutable-siempre','Browscreen.exe',32,2),run('biblioteca-siempre','otro.dll',32,3)]);
  console.log('PASS archivos ocupados al actualizar')
 }finally{for(const p of children)if(p.exitCode===null)p.kill();await wait(500);if(path.basename(temp).startsWith('sandbox-locks-'))fs.rmSync(temp,{recursive:true,force:true,maxRetries:8,retryDelay:300})}
})().catch(e=>{console.error(e.message);process.exitCode=1});
