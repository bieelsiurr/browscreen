const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const app=path.resolve(__dirname,'../windows/app'),mode=(process.argv[2]||'--base').slice(2),dir=path.join(__dirname,'e2e',mode);
const result=path.join(dir,'result.txt');
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(result,'');
for(const name of fs.readdirSync(app))if(name!=='main.js')fs.copyFileSync(path.join(app,name),path.join(dir,name));
let src=fs.readFileSync(path.join(app,'main.js'),'utf8');
if(process.argv.includes('--cuenta')){const guard=/if\(k==='license'\)\{\s*if\(smoke\)throw Error\('No disponible.'\);/;if(!guard.test(src))throw Error('main.js license');src=src.replace(guard,"if(k==='license'){")}
const start=src.indexOf(' if(smoke){',src.indexOf('await win.loadURL(home)'));
const end=src.indexOf('if(!smoke&&!app.requestSingleInstanceLock()',start);
if(start<0||end<0)throw Error('main.js structure');
let block=fs.readFileSync(path.join(__dirname,'synthetic.txt'),'utf8');
if(process.argv.includes('--browsers')){
 process.env.TEST_NODE=process.execPath;
 process.env.TEST_ENGINES='chromium,firefox';
 block=block.slice(0,block.indexOf(' const tv='))+block.slice(block.indexOf(' await win.webContents.executeJavaScript('),block.indexOf(" await new Promise(r=>setTimeout(r,800))"))+fs.readFileSync(path.join(__dirname,'browser-test/sender.txt'),'utf8');
 block=block.replace('captureStream(20)','captureStream(60)').replace('},50);','},16);').replace('g.fillText','g.fillRect((performance.now()/3)%1700,200,200,300);g.fillText');
}
if(process.argv.includes('--engine'))block=block.slice(0,block.indexOf(" await new Promise(r=>setTimeout(r,1800))"))+fs.readFileSync(path.join(__dirname,'engine-test.txt'),'utf8');
let timeout=['browsers','ui','cuenta','welcome'].includes(mode)?145000:65000;
if(mode==='pipe'){
 const seconds=Number(process.argv.find(arg=>arg.startsWith('--seconds='))?.slice(10)||0);
 if(!Number.isInteger(seconds)||seconds<0||seconds>600)throw Error('--seconds=0..600');
 timeout=145000+seconds*2000;
 process.env.PIPE_SECONDS=String(seconds);
 process.env.TEST_NODE=process.execPath;
 block=fs.readFileSync(path.join(__dirname,'pipe-test.txt'),'utf8')
}
if(mode==='largo'){
 const seconds=Number(process.argv.find(arg=>arg.startsWith('--seconds='))?.slice(10)||40);
 if(!Number.isInteger(seconds)||seconds<40||seconds>7200)throw Error('--seconds=40..7200');
 timeout=90000+seconds*1000;process.env.LONG_SECONDS=String(seconds);process.env.TEST_NODE=process.execPath;
 block=block.slice(0,block.indexOf(" await new Promise(r=>setTimeout(r,1800))")).replace(/ await tv\.webContents\.executeJavaScript\('field\.value=.*\n/,'')+fs.readFileSync(path.join(__dirname,'largo-test.txt'),'utf8')
}
if(process.argv.includes('--welcome'))block=fs.readFileSync(path.join(__dirname,'welcome-test.txt'),'utf8');
if(process.argv.includes('--ui'))block=fs.readFileSync(path.join(__dirname,'ui-test.txt'),'utf8');
if(mode==='cast'){
 block=fs.readFileSync(path.join(__dirname,'cast-test.txt'),'utf8');timeout=145000;
 fs.writeFileSync(path.join(dir,'cast.json'),'{"appId":"TEST0001"}');process.env.CAST_PAGE=path.resolve(__dirname,'../web/public/cast.html')
}
if(process.argv.includes('--cuenta'))block=fs.readFileSync(path.join(__dirname,'cuenta-test.txt'),'utf8');
const code=src.slice(0,start).replace("if(!active)throw Error('No hay captura.');","active='test';")+" if(!smoke)throw Error('test only');\n"+block+"}\n"+src.slice(end).replace('if(!smoke)dialog.showErrorBox','fs.appendFileSync(path.join(dir,"result.txt"),e.stack);if(!smoke)dialog.showErrorBox');
fs.writeFileSync(path.join(dir,'main.js'),"if(!process.argv.includes('--smoke-test'))throw Error('test only');\n"+code);
// Con un error de escritura Electron se queda parado con un aviso: mejor fallar ya.
const check=spawnSync(process.execPath,['--check',path.join(dir,'main.js')],{encoding:'utf8'});if(check.status)throw Error(check.stderr);
delete process.env.ELECTRON_RUN_AS_NODE;
const r=spawnSync(path.join(__dirname,'test-runtime/electron.exe'),[dir,'--smoke-test'],{timeout,windowsHide:true,stdio:'inherit'});
const log=fs.readFileSync(result,'utf8');console.log(log);
if(r.status!==0||!log.trim().endsWith('PASS'))process.exitCode=1;

