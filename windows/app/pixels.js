'use strict';
// Electron da el tamaño de cada pantalla ya dividido por la escala de Windows y redondeado hacia arriba.
// A 150 %, 1920 x 1080 llega como 1281 x 720. Aquí se recupera el tamaño real.
const common=[[1920,1080],[2560,1440],[3840,2160],[1366,768],[1360,768],[1280,720],[1280,800],[1280,1024],[1440,900],[1600,900],[1680,1050],[1920,1200],[2560,1080],[2560,1600],[2880,1800],[3440,1440],[3840,1600],[1024,768],[800,600]];
module.exports=({bounds:b,scaleFactor:s})=>{
 if(!(s>0)||s===1)return {width:b.width,height:b.height};
 const w=b.width*s,h=b.height*s,near=(real,seen)=>real<=seen+.5&&seen-real<2*s;
 const hit=common.flatMap(([a,c])=>[[a,c],[c,a]]).filter(([a,c])=>near(a,w)&&near(c,h)).sort((x,y)=>w-x[0]+h-x[1]-(w-y[0]+h-y[1]))[0];
 return hit?{width:hit[0],height:hit[1]}:{width:Math.floor(w/2)*2,height:Math.floor(h/2)*2};
};
