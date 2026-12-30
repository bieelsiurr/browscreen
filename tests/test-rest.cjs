'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict');
const text=fs.readFileSync(path.resolve(__dirname,'../windows/app/main.js'),'utf8');
const code=text.slice(text.indexOf('let restConfig='),text.indexOf('let engine=null'));
let visible=false,point={x:1,y:1},destroyed=0,drawn='';
class Window {
 constructor(){this.webContents={insertCSS:async css=>assert(css.startsWith('@font-face')),executeJavaScript:async js=>{drawn=js}}}
 setIgnoreMouseEvents(on){assert(on)}
 getNativeWindowHandle(){return Buffer.alloc(8)}
 isDestroyed(){return false}
 loadURL(url){assert(url.startsWith('data:text/html'));return Promise.resolve()}
 isVisible(){return visible}
 setBounds(){} getBounds(){return {}}
 showInactive(){visible=true} hide(){visible=false}
 destroy(){visible=false;destroyed++}
}
const bounds={x:30000,y:30000,width:500,height:500},d={id:123,bounds};
const context=vm.createContext({fs,dir:path.resolve(__dirname,'../windows/app'),idle:require('../windows/app/idle.js'),t:es=>es,lang:'es',active:'123',pickVirtual:()=>'123',smoke:false,hub:{get:()=>true},screen:{getAllDisplays:()=>[d],dipToScreenRect:()=>bounds,getDisplayMatching:()=>d,getCursorScreenPoint:()=>point,getDisplayNearestPoint:()=>d},BrowserWindow:Window,process:{resourcesPath:fs.readFileSync(path.join(__dirname,'last.txt'),'utf8').trim()+'/resources'},spawn:require('child_process').spawn,path,Date,setInterval,clearInterval});
vm.runInContext(code,context);
const wait=n=>new Promise(r=>setTimeout(r,n));
(async()=>{
 const p={desktop:false,color:'#123456',style:'clock',delay:1,image:'',scene:0};
 assert.throws(()=>context.configureRest(JSON.stringify({...p,image:'https://example.com'})));
 context.configureRest(JSON.stringify(p));
 await wait(2500);assert(visible);assert(drawn.includes('"style":"clock"')&&drawn.includes('"drift":true'));
 point={x:4,y:66};await wait(400);assert(!visible);
 await wait(1900);assert(visible);
 context.configureRest(JSON.stringify({...p,desktop:true}));assert(!visible);assert(destroyed);
 console.log('PASS: idle, pointer wake, idle again, disable, image validation, clock sent');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>context.closeRest());
