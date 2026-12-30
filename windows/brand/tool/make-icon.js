'use strict';
// Genera app/icon.ico, y app/icon.png para el receptor, los dos con la marca. Ejecutar con Electron: electron.exe brand/tool
const {app,BrowserWindow}=require('electron'),fs=require('node:fs'),path=require('node:path');
const brand=path.join(__dirname,'..'),out=path.join(brand,'../app');
app.setPath('userData',path.join(app.getPath('temp'),'browscreen-icon'));
app.whenReady().then(async()=>{
 const win=new BrowserWindow({show:false});await win.loadURL('about:blank');
 const draw=async(file,size)=>{
  const src='data:image/svg+xml;base64,'+fs.readFileSync(path.join(brand,file)).toString('base64');
  const r=await win.webContents.executeJavaScript(`(async()=>{const i=new Image();i.src=${JSON.stringify(src)};await i.decode();const c=document.createElement('canvas');c.width=c.height=${size};const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(i,0,0,${size},${size});return {png:c.toDataURL().slice(22),px:Array.from(${size}<256?g.getImageData(0,0,${size},${size}).data:[])}})()`);
  return {size,png:Buffer.from(r.png,'base64'),px:r.px}
 };
 // BMP de 32 bits hasta 128 y PNG en 256: lo que esperan Windows, csc y NSIS.
 const bmp=({size,px})=>{
  const row=Math.ceil(size/32)*4,b=Buffer.alloc(40+size*size*4+row*size);
  b.writeUInt32LE(40,0);b.writeInt32LE(size,4);b.writeInt32LE(size*2,8);b.writeUInt16LE(1,12);b.writeUInt16LE(32,14);b.writeUInt32LE(size*size*4+row*size,20);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const s=((size-1-y)*size+x)*4,d=40+(y*size+x)*4;
   b[d]=px[s+2];b[d+1]=px[s+1];b[d+2]=px[s];b[d+3]=px[s+3];
   if(px[s+3]<128)b[40+size*size*4+y*row+(x>>3)]|=128>>(x&7)
  }
  return b
 };
 const images=[];
 for(const size of [16,20,24,32,40,48,64,128,256]){const i=await draw(size<=20?'marca-16.svg':'marca.svg',size);images.push({size,data:size<256?bmp(i):i.png})}
 const head=Buffer.alloc(6+16*images.length);head.writeUInt16LE(1,2);head.writeUInt16LE(images.length,4);
 let at=head.length;images.forEach(({size,data},n)=>{const o=6+16*n;head[o]=head[o+1]=size%256;head.writeUInt16LE(1,o+4);head.writeUInt16LE(32,o+6);head.writeUInt32LE(data.length,o+8);head.writeUInt32LE(at,o+12);at+=data.length});
 fs.writeFileSync(path.join(out,'icon.ico'),Buffer.concat([head,...images.map(i=>i.data)]));
 fs.writeFileSync(path.join(out,'icon.png'),(await draw('marca.svg',192)).png);
 console.log('OK',at,'bytes');app.quit()
}).catch(e=>{console.error(e);app.exit(1)});
