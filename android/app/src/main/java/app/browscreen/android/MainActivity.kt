package app.browscreen.android

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.content.res.ColorStateList
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.widget.*

class MainActivity:Activity(){
 private val main=Handler(Looper.getMainLooper())
 private lateinit var intro:View;private lateinit var session:View;private lateinit var request:View
 private lateinit var note:TextView;private lateinit var address:TextView;private lateinit var pin:TextView;private lateinit var pinCard:View;private lateinit var status:TextView;private lateinit var stats:TextView;private lateinit var go:TextView
 private lateinit var playback:CheckBox
 private var asked=""
 private fun dp(n:Int)=(n*resources.displayMetrics.density).toInt()
 private fun text(s:String,size:Float,color:Int=Color.WHITE,bold:Boolean=false)=TextView(this).apply{text=s;textSize=size;setTextColor(color);gravity=Gravity.CENTER;if(bold)typeface=Typeface.create("sans-serif-medium",Typeface.BOLD)}
 private fun shape(color:Int,radius:Int=16)=GradientDrawable().apply{setColor(color);cornerRadius=dp(radius).toFloat()}
 private fun button(s:String,back:Int,fore:Int,click:()->Unit)=text(s,17f,fore,true).apply{background=RippleDrawable(ColorStateList.valueOf(0x33000000),shape(back),null);setPadding(dp(20),dp(17),dp(20),dp(17));isClickable=true;isFocusable=true;setOnClickListener{click()}}
 private fun column(vararg views:Pair<View,Int>)=LinearLayout(this).apply{orientation=LinearLayout.VERTICAL;gravity=Gravity.CENTER_HORIZONTAL;for((v,top) in views)addView(v,LinearLayout.LayoutParams(-1,-2).apply{topMargin=dp(top)})}

 override fun onCreate(b:Bundle?){
  super.onCreate(b)
  playback=CheckBox(this).apply{
   text=t("Sonido interno (experimental)","Internal audio (experimental)")
   setTextColor(Color.WHITE);visibility=if(Build.VERSION.SDK_INT>=29)View.VISIBLE else View.GONE
   buttonTintList=ColorStateList.valueOf(MINT)
  }
  note=text("",15f,SOFT)
  intro=column(ImageView(this).apply{setImageResource(R.drawable.logo);layoutParams=LinearLayout.LayoutParams(dp(112),dp(112))}.let{FrameLayout(this).apply{addView(it,FrameLayout.LayoutParams(dp(112),dp(112),Gravity.CENTER))}} to 0,
   text(t("Tu móvil, en otra pantalla","Your phone, on another screen"),26f,Color.WHITE,true) to 24,note to 10,playback to 16,
   text(t("Android pide permiso de audio. Solo se comparte el sonido permitido de juegos y multimedia, nunca el micrófono.","Android asks for audio permission. Only allowed game and media audio is shared, never the microphone."),14f,SOFT).apply{visibility=playback.visibility} to 4,
   text(t("Avisos legales","Legal notices"),13f,SOFT).apply{setPadding(dp(16),dp(16),dp(16),dp(16));isClickable=true;isFocusable=true;setOnClickListener{notices()}} to 14)
  address=text("",21f,MINT,true).apply{setTextIsSelectable(true)}
  pin=text("",44f,Color.WHITE,true).apply{letterSpacing=.14f}
  pinCard=column(text(t("2. Escribe este PIN","2. Enter this PIN"),15f,SOFT) to 0,pin to 6).apply{background=shape(CARD);setPadding(dp(16),dp(20),dp(16),dp(20))}
  status=text("",18f,Color.WHITE,true);stats=text("",13f,SOFT)
  session=column(column(text(t("1. Abre en el navegador de la otra pantalla","1. Open in the other screen’s browser"),15f,SOFT) to 0,address to 8).apply{background=shape(CARD);setPadding(dp(16),dp(20),dp(16),dp(20))} to 0,pinCard to 12,status to 26,stats to 6)
  val choices=LinearLayout(this).apply{
   addView(button(t("Rechazar","Reject"),CARD_HIGH,Color.WHITE){decide(false)},LinearLayout.LayoutParams(0,-2,1f));addView(button(t("Aceptar","Allow"),MINT,DARK){decide(true)},LinearLayout.LayoutParams(0,-2,1f).apply{marginStart=dp(10)})}
  request=column(text(t("Una pantalla quiere conectarse","A screen wants to connect"),20f,Color.WHITE,true) to 0,text(t("Acepta solo si la has vinculado tú.","Only allow it if you paired it yourself."),15f,SOFT) to 6,choices to 18).apply{background=shape(CARD,20);setPadding(dp(18),dp(24),dp(18),dp(18))}
  go=button("",MINT,DARK){if(Live.hub==null)share() else startService(Intent(this,CastService::class.java).setAction(CastService.STOP))}
  val body=column(intro to 0,session to 0,request to 0).apply{gravity=Gravity.CENTER}
  val scroll=ScrollView(this).apply{isFillViewport=true;isVerticalScrollBarEnabled=false;defaultFocusHighlightEnabled=false;addView(body)}
  val root=LinearLayout(this).apply{orientation=LinearLayout.VERTICAL;setBackgroundColor(BACK)
   addView(scroll,LinearLayout.LayoutParams(-1,0,1f));addView(go,LinearLayout.LayoutParams(-1,-2).apply{topMargin=dp(12)})}
  root.setOnApplyWindowInsetsListener{v,i->@Suppress("DEPRECATION") v.setPadding(dp(22)+i.systemWindowInsetLeft,dp(18)+i.systemWindowInsetTop,dp(22)+i.systemWindowInsetRight,dp(18)+i.systemWindowInsetBottom);i}
  setContentView(root)
 }
 /** Archivo propio de la APK: sin red ni JavaScript. */
 private fun notices(){
  val page=android.webkit.WebView(this).apply{settings.defaultTextEncodingName="utf-8";settings.textZoom=80;loadUrl("file:///android_asset/avisos.txt")}
  android.app.AlertDialog.Builder(this).setTitle(t("Avisos legales","Legal notices")).setView(page).setPositiveButton(t("Cerrar","Close"),null).setOnDismissListener{page.destroy()}.show()
 }
 private fun decide(ok:Boolean){Live.hub?.decide(asked,ok);draw()}
 private fun share(){
  Live.ended=""
  if(CastService.address(this)==null){Live.ended=t("Conecta el móvil a la wifi y vuelve a intentarlo.","Connect the phone to wifi and try again.");return draw()}
  if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS),1) else requestAudio()
 }
 // Sin permiso de avisos también se puede compartir: las solicitudes se aceptan desde aquí.
 override fun onRequestPermissionsResult(c:Int,p:Array<out String>,r:IntArray){super.onRequestPermissionsResult(c,p,r)
  when(c){
   1->requestAudio()
   3->{
    if(r.firstOrNull()!=PackageManager.PERMISSION_GRANTED){
     playback.isChecked=false
     Toast.makeText(this,t("Se compartirá sin sonido.","Sharing without audio."),Toast.LENGTH_LONG).show()
    }
    capture()
   }
  }
 }
 private fun requestAudio(){
  if(playback.isChecked&&checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED)
   requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO),3)
  else capture()
 }
 private fun capture(){@Suppress("DEPRECATION") startActivityForResult(getSystemService(MediaProjectionManager::class.java).createScreenCaptureIntent(),2)}
 @Deprecated("Activity sin AndroidX")
 override fun onActivityResult(c:Int,result:Int,data:Intent?){
  if(c!=2)return
  if(result!=RESULT_OK||data==null){Live.ended=t("No se ha compartido nada. Hace falta tu permiso.","Nothing was shared. Your permission is needed.");return draw()}
  startForegroundService(Intent(this,CastService::class.java).setAction(CastService.START).putExtra("code",result).putExtra("data",data).putExtra("audio",playback.isChecked&&Build.VERSION.SDK_INT>=29&&checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED))
 }
 private val tick=object:Runnable{override fun run(){draw();main.postDelayed(this,400)}}
 override fun onResume(){super.onResume();visible=true;main.post(tick)}
 override fun onPause(){visible=false;main.removeCallbacks(tick);super.onPause()}
 private fun show(v:View,on:Boolean){val want=if(on)View.VISIBLE else View.GONE;if(v.visibility!=want)v.visibility=want}
 private fun set(v:TextView,s:String){if(v.text.toString()!=s)v.text=s}
 private fun draw(){
  val hub=Live.hub;val info=hub?.info()
  asked=info?.pending?:""
  show(intro,hub==null);show(request,asked!="");show(session,hub!=null&&asked=="")
  set(note,Live.ended.ifEmpty{t("Abre una dirección en la tele, el ordenador o la tablet. No hay que instalar nada allí.","Open an address on your TV, computer or tablet. Nothing to install there.")})
  if(hub!=null&&info!=null){
   set(address,hub.url.removePrefix("http://"));set(pin,info.pin);show(pinCard,info.pin!="")
   set(status,listOf(Live.status,Live.caster?.audioNote.orEmpty()).filter{it.isNotBlank()}.joinToString("\n"));val s=Live.caster?.statsText?:"";set(stats,s);show(stats,s!="")
  }
  set(go,if(hub==null)t("Compartir pantalla","Share screen") else t("Detener","Stop"))
  if((go.tag as? Boolean)!=(hub==null)){go.tag=hub==null;go.background=RippleDrawable(ColorStateList.valueOf(0x33000000),shape(if(hub==null)MINT else ROSE),null);go.setTextColor(DARK)}
 }
 companion object{
  @Volatile var visible=false
  private val BACK=Color.parseColor("#101213");private val CARD=Color.parseColor("#1B1E20");private val CARD_HIGH=Color.parseColor("#30363A")
  private val MINT=Color.parseColor("#A2E8C8");private val DARK=Color.parseColor("#0B3025");private val SOFT=Color.parseColor("#B5C2BE");private val ROSE=Color.parseColor("#FFCEC8")
 }
}
