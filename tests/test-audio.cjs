// Silencio del PC con salidas ficticias. Compila Audio.cs con TestAudio como entrada: no toca el sonido real.
const {execFileSync}=require('child_process'),path=require('path'),out=path.join(__dirname,'TestAudio.exe');
execFileSync(process.env.WINDIR+'\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe',['/nologo','/target:exe','/platform:x64','/main:TestAudio','/out:'+out,path.resolve(__dirname,'../windows/Audio.cs'),path.join(__dirname,'TestAudio.cs')],{stdio:'inherit'});
execFileSync(out,{stdio:'inherit',timeout:15000});
