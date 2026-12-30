// Todas las pruebas de las aplicaciones con una orden. Uso, desde cualquier carpeta:
//   node tests/probar.cjs            todo menos paquete y android, unos 4 min
//   node tests/probar.cjs rapidas    servidor, licencia, puerto, red, idiomas... unos segundos
//   node tests/probar.cjs receptor   pagina del receptor en Chromium 68, 79 y actual
//   node tests/probar.cjs app        panel, bienvenida, cuenta, motor y WebRTC, con ventanas ocultas
//   node tests/probar.cjs paquete    instalador ya compilado. No instala nada
// Una prueba a la vez para limitar la carga del equipo mientras se trabaja.
const {spawn}=require('child_process'),path=require('path'),fs=require('fs');
const src=path.resolve(__dirname,'../windows'),bt=path.join(__dirname,'browser-test');
const git=[process.env.ProgramFiles+'\\Git\\bin\\bash.exe',process.env.LOCALAPPDATA+'\\Programs\\Git\\bin\\bash.exe'].find(p=>fs.existsSync(p))||'bash';
const node=(cwd,...a)=>[a.join(' '),process.execPath,a,cwd];
const e2e=(...m)=>node(__dirname,'run-e2e.cjs',...m);
const groups={
 rapidas:{list:[node(__dirname,'idiomas.cjs'),...['test','test-port','test-network','test-capture','test-license','test-lang','test-languages','test-notices','test-updates','test-firewall','test-cast','test-pixels','test-idle','test-deck','test-obs'].map(t=>node(src,t+'.cjs')),node(__dirname,'test-audio.cjs'),node(__dirname,'test-channel.cjs')]},
 receptor:{list:[node(bt,'access.cjs'),node(bt,'axe.cjs'),node(bt,'keypad.cjs'),node(bt,'deck.cjs'),node(bt,'ajustes.cjs'),node(bt,'fluido.cjs'),node(bt,'idiomas-ui.cjs'),node(bt,'receiver-ui.cjs'),['legacy-all.sh',git,['legacy-all.sh'],bt]]},
 app:{list:[e2e('--ui'),e2e('--welcome'),node(__dirname,'cuenta-test.cjs'),e2e(),e2e('--engine'),e2e('--cast'),e2e('--browsers')]},
 paquete:{list:[node(__dirname,'verify.cjs'),node(__dirname,'test-rest.cjs'),node(__dirname,'extract-test.cjs'),node(__dirname,'setup-locks.cjs')]}
};
const args=process.argv.slice(2),wanted=args.length?args:['rapidas','receptor','app'];
if(wanted.some(g=>!groups[g])){console.error('Grupos: '+Object.keys(groups).join(', '));process.exit(2)}
let bad=0;
const run=([name,exe,a,cwd])=>new Promise(done=>{
 const t=Date.now(),p=spawn(exe,a,{cwd,windowsHide:true});let out='';
 for(const s of [p.stdout,p.stderr])s.on('data',x=>out+=x);
 p.on('error',e=>{out+=e.message});
 p.on('close',code=>{const failed=code!==0;if(failed)bad++;console.log((failed?'FALLO':'PASS ').padEnd(6)+name+'  '+Math.round((Date.now()-t)/1000)+' s'+(failed?'\n'+out.trim().split('\n').filter((line,i,lines)=>i>=lines.length-14||/FAIL|FALLO|TIMEOUT|Error:/.test(line)).join('\n'):''));done()})
});
(async()=>{
 const t=Date.now();
 for(const g of wanted)for(const test of groups[g].list)await run(test);
 console.log(bad?bad+' con fallos':'TODO PASS','· '+Math.round((Date.now()-t)/1000)+' s');process.exitCode=bad?1:0
})();
