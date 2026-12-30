'use strict';
const assert=require('node:assert/strict'),pixels=require('./app/pixels.js');
let n=0;
// Peor caso de Electron: el rectángulo entero que envuelve al real, con cualquier origen.
for(const [w,h] of [[1920,1080],[1080,1920],[2560,1440],[3840,2160],[1366,768],[1024,768],[1680,1050],[3440,1440]])
 for(const s of [1,1.25,1.5,1.75,2,2.25,3])for(const x of [0,1024,1366,1920,-1920,1537]){
  const dip=(o,l)=>Math.ceil((o+l)/s)-Math.floor(o/s);
  assert.deepEqual(pixels({bounds:{width:s===1?w:dip(x,w),height:dip(0,h)},scaleFactor:s}),{width:w,height:h},[w,h,s,x].join());n++;
 }
assert.deepEqual(pixels({bounds:{width:1281,height:720},scaleFactor:1.5}),{width:1920,height:1080});
assert.deepEqual(pixels({bounds:{width:683,height:512},scaleFactor:1.5}),{width:1024,height:768});
console.log('PASS: tamaño real de pantalla con escala de Windows, '+n+' casos');
