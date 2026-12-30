'use strict';
const path=require('node:path');
process.env.PLAYWRIGHT_BROWSERS_PATH=path.join(__dirname,'engines');
const pw=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 let input='';for await(const chunk of process.stdin)input+=chunk;
 const {engine,url,pin}=JSON.parse(input);
 assert.match(url,/^http:\/\/127\.0\.0\.1:\d+$/);
 console.error(engine+' startup');const browser=await pw[engine].launch({headless:true,firefoxUserPrefs:{'media.autoplay.default':0,'media.peerconnection.ice.loopback':true}});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844}});const page=await context.newPage();
  page.on('pageerror',e=>console.error(e.message));
  console.error('page');await page.goto(url);console.error('loaded');
  for(const [width,height] of [[320,568],[568,320],[390,844],[1920,1080]]){
   await page.setViewportSize({width,height});await page.waitForTimeout(250);
   const fits=await page.evaluate(()=>[...document.querySelectorAll('#entry h1,#pad button')].every(el=>{
    const r=el.getBoundingClientRect();return r.top>=0&&r.left>=0&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1;
   }));
   if(!fits)throw Error('layout '+width+'x'+height);
  }
  await page.keyboard.type(pin);await page.keyboard.press('Enter');
  console.error('submitted',await page.locator('#error').textContent());try{await page.waitForFunction(()=>v.videoWidth===1920&&v.videoHeight===1080&&v.currentTime>1&&c.connectionState==='connected',null,{timeout:22000})}
  catch(e){console.error(await page.evaluate(()=>[err.textContent,c?.connectionState,v.videoWidth,v.videoHeight,v.currentTime]));throw e}
  if(await page.isVisible('#b'))await page.click('#b');
  async function stats(){
   return page.evaluate(async()=>{
    const s=await c.getStats(),a=[...s.values()].find(x=>x.type==='inbound-rtp'&&x.kind==='audio'),d=[...s.values()].find(x=>x.type==='inbound-rtp'&&x.kind==='video');
    return {t:performance.now(),frames:d.framesDecoded,bytes:d.bytesReceived,audio:a.packetsReceived,codec:s.get(d.codecId)?.mimeType,playing:!v.paused&&!v.muted};
   });
  }
  const first=await stats();await page.waitForTimeout(5000);const last=await stats();
  assert(last.playing&&last.audio>first.audio&&last.frames>first.frames&&last.bytes>first.bytes);
  const seconds=(last.t-first.t)/1000;
  console.log(JSON.stringify({engine,version:browser.version(),codec:last.codec,width:1920,height:1080,fps:+((last.frames-first.frames)/seconds).toFixed(1),audioPackets:last.audio-first.audio,seconds:+seconds.toFixed(2)}));
  await page.waitForFunction(()=>v.videoWidth===1280&&v.videoHeight===720,null,{timeout:8500});
  const low=await stats();await page.waitForTimeout(5000);const final=await stats();
  assert(final.frames>low.frames&&final.audio>low.audio);
  console.log(JSON.stringify({engine,width:1280,height:720,fps:+(1000*(final.frames-low.frames)/(final.t-low.t)).toFixed(1),audioPackets:final.audio-low.audio}));
  await page.mouse.move(100,100);
  await page.waitForSelector('#leave',{timeout:3000});
  if(await page.isVisible('#full')){
   await page.click('#full');
   await page.waitForFunction(()=>!!document.fullscreenElement,null,{timeout:3500});
   await page.click('#full');
   await page.waitForFunction(()=>!document.fullscreenElement,null,{timeout:3500});
   console.error('Fullscreen OK');
  }
  if(engine==='firefox'){
   const notified=page.waitForResponse(r=>r.url().endsWith('/tv/leave'),{timeout:4000});
   await page.click('#leave');assert.equal((await notified).status(),200);await page.waitForSelector('#link',{timeout:2000});
  }
  await page.close();
  await new Promise(resolve=>setTimeout(resolve,750));
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
