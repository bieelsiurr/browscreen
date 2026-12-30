'use strict';
// Compila y prueba la decision del cortafuegos. Lee el estado real una vez, sin cambiar nada. Nunca ejecuta allow ni apply.
const {execFileSync}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const csc=process.env.WINDIR+'\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe',dir=fs.mkdtempSync(path.join(os.tmpdir(),'browscreen-red-'));
const run=(file,...a)=>execFileSync(file,a,{cwd:__dirname,encoding:'utf8',windowsHide:true}).trim();
try{
 const test=path.join(dir,'TestNetwork.exe'),real=path.join(dir,'Network.exe');
 run(csc,'/nologo','/main:TestNetwork','/out:'+test,'Network.cs','TestNetwork.cs');console.log(run(test));
 run(csc,'/nologo','/out:'+real,'Network.cs');
 const state=run(real,'check','127.0.0.1');assert.match(state,/^(ok|missing|strict) (private|public|domain)$/);console.log('PASS lectura real:',state);
 for(const bad of [[],['check'],['check','x & calc'],['otro','127.0.0.1']])assert.throws(()=>run(real,...bad),e=>e.status===2);
}finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:200})}
