'use strict';
// App de prueba para e2e.cjs: un tono de 600 Hz marcado como multimedia. Chrome prohibe capturar su sonido y no sirve.
const {execFileSync}=require('child_process'),fs=require('fs'),path=require('path');
module.exports=()=>{
 const dir=path.join(__dirname,'build/tono'),out=path.join(dir,'tono.apk');
 if(fs.existsSync(out)&&fs.statSync(out).mtimeMs>fs.statSync(__filename).mtimeMs)return out;
 const tools=path.join(__dirname,'sdk/build-tools/36.0.0'),jar=path.join(__dirname,'sdk/platforms/android-36/android.jar'),java=path.join(process.env.JAVA_HOME||'C:/Program Files/Eclipse Adoptium/jdk-21.0.13.10002-hotspot','bin');
 const run=(exe,...a)=>execFileSync(exe,a,{cwd:dir,stdio:['ignore','ignore','inherit'],windowsHide:true}),lib=(name,...a)=>run(path.join(java,'java.exe'),'-cp',path.join(tools,'lib',name+'.jar'),...a);
 fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,'AndroidManifest.xml'),'<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="app.browscreen.tono"><uses-sdk android:minSdkVersion="29" android:targetSdkVersion="36"/><application android:label="Tono"><activity android:name=".Tono" android:exported="true"/></application></manifest>');
 fs.writeFileSync(path.join(dir,'Tono.java'),`package app.browscreen.tono;
import android.media.*;
public class Tono extends android.app.Activity{
 private AudioTrack track;
 @Override public void onCreate(android.os.Bundle b){
  super.onCreate(b);
  short[] s=new short[48000];for(int i=0;i<s.length;i++)s[i]=(short)(12000*Math.sin(2*Math.PI*600*i/48000));
  track=new AudioTrack.Builder().setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build())
   .setAudioFormat(new AudioFormat.Builder().setSampleRate(48000).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
   .setTransferMode(AudioTrack.MODE_STATIC).setBufferSizeInBytes(s.length*2).build();
  track.write(s,0,s.length);track.setLoopPoints(0,s.length,-1);track.play();
 }
 @Override public void onDestroy(){track.release();super.onDestroy();}
}`);
 run(path.join(tools,'aapt2.exe'),'link','-o','base.apk','--manifest','AndroidManifest.xml','-I',jar);
 run(path.join(java,'javac.exe'),'--release','11','-cp',jar,'-d','.','Tono.java');
 lib('d8','com.android.tools.r8.D8','--lib',jar,'--min-api','29','--output','.','app/browscreen/tono/Tono.class');
 run(path.join(java,'jar.exe'),'uf','base.apk','classes.dex');
 run(path.join(tools,'zipalign.exe'),'-f','4','base.apk','aligned.apk');
 lib('apksigner','com.android.apksigner.ApkSignerTool','sign','--ks',path.join(__dirname,'user/debug.keystore'),'--ks-pass','pass:android','--out','tono.apk','aligned.apk');
 return out
};
