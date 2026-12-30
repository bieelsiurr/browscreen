const path=require('path'),assert=require('assert/strict');
process.env.PLAYWRIGHT_BROWSERS_PATH=path.join(__dirname,'engines');
const pw=require('playwright');
const {launch}=require('../../windows/app/server');
(async()=>{
 const hub=await launch('127.0.0.1',{port:0});hub.start();
 const browser=await pw.chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:1920,height:1080}});
 await page.goto(hub.url);
 const shot=async n=>{await page.waitForTimeout(430);await page.screenshot({path:path.join(__dirname,n+'.png')})};
 const press=k=>page.keyboard.press(k);
 await page.waitForTimeout(500);const size=await page.locator('#pad button').first().boundingBox();assert.equal(size.width,150);assert.equal(size.height,150);
 await shot('teclado');
 await press('ArrowRight');await press('ArrowDown');await press('Enter');
 assert.equal(await page.inputValue('#link input'),'5');
 await press('Backspace');await page.evaluate(()=>document.dispatchEvent(new KeyboardEvent('keydown',{keyCode:96})));
 assert.equal(await page.inputValue('#link input'),'0');await press('Backspace');
 async function connect(){
  await page.keyboard.type(hub.info().pin);await press('Enter');
  await page.waitForFunction(()=>document.querySelector('#headline').textContent==='¡Solicitud enviada!');
 }
 await connect();await shot('enviada');assert(hub.decide(hub.info().pending,false));
 await page.waitForSelector('#retry');await shot('rechazada');await press('Enter');
 await connect();assert(hub.decide(hub.info().pending,true));
 await page.waitForFunction(()=>document.querySelector('#headline').textContent==='¡Aceptado!');
 await shot('aceptada');console.log('PASS: keypad, 150px squares, remote arrows, zero, erase, Enter, reject, retry, accept');
 }finally{await browser.close();hub.close()}
})().catch(err=>{console.error(err);process.exitCode=1});