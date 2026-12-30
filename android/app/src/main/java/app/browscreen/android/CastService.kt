package app.browscreen.android

import android.app.*
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.content.res.Configuration
import android.graphics.Point
import android.hardware.display.DisplayManager
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.util.Log
import android.view.Display
import java.net.Inet4Address
import java.net.NetworkInterface

/** Estado que la pantalla de la app consulta. */
object Live{
 @Volatile var hub:Hub?=null
 @Volatile var caster:Caster?=null
 @Volatile var status=""
 @Volatile var ended=""
}

class CastService:Service(){
 private val main=Handler(Looper.getMainLooper())
 private var projection:MediaProjection?=null
 private var wake:PowerManager.WakeLock?=null
 private var wifi:WifiManager.WifiLock?=null
 private var stopping=false
 override fun onBind(i:Intent?):IBinder?=null

 override fun onStartCommand(i:Intent?,flags:Int,id:Int):Int{
  when(i?.action){
   STOP->finish("")
   ALLOW,DENY->{Live.hub?.decide(i.getStringExtra("request")?:"",i.action==ALLOW)}
   START->if(projection==null)begin(i) else Unit
   else->if(projection==null)stopSelf()
  }
  return START_NOT_STICKY
 }
 private fun notes()=getSystemService(NotificationManager::class.java)
 private fun intent(action:String,code:Int,request:String="")=PendingIntent.getService(this,code,Intent(this,CastService::class.java).setAction(action).putExtra("request",request),PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
 private fun home()=PendingIntent.getActivity(this,0,Intent(this,MainActivity::class.java),PendingIntent.FLAG_IMMUTABLE)

 private fun begin(i:Intent){
  Live.ended="";Live.status=t("Preparando…","Getting ready…")
  notes().createNotificationChannel(NotificationChannel("sesion",t("Transmisión en curso","Sharing in progress"),NotificationManager.IMPORTANCE_LOW))
  notes().createNotificationChannel(NotificationChannel("solicitud",t("Solicitudes de conexión","Connection requests"),NotificationManager.IMPORTANCE_HIGH))
  post(session())
  try{
   val ip=address(this)?:return finish(t("Conecta el móvil a la wifi y vuelve a intentarlo.","Connect the phone to wifi and try again."))
   @Suppress("DEPRECATION") val data:Intent=i.getParcelableExtra("data")!!
   val p=getSystemService(MediaProjectionManager::class.java).getMediaProjection(i.getIntExtra("code",0),data)!!
   projection=p
   p.registerCallback(object:MediaProjection.Callback(){
    override fun onStop(){finish(t("Android ha detenido la captura. Pasa al bloquear el móvil o al pararla desde los ajustes rápidos.","Android stopped the capture. This happens when you lock the phone or stop it from quick settings."))}
    override fun onCapturedContentResize(w:Int,h:Int){Live.caster?.resize(w,h)}
   },main)
   closing?.close();closing=null // libera el puerto si se acaba de detener
   val (w,h)=screen()
   val caster=Caster(this,p,w,h,resources.displayMetrics.densityDpi,ip,i.getBooleanExtra("audio",false),{id,sdp->Live.hub?.offer(id,sdp)},{Live.status=it})
   Live.caster=caster
   val prefs=getSharedPreferences("ajustes",Context.MODE_PRIVATE)
   val port=prefs.getInt("port",0).takeIf{it>0}?:(7000+java.security.SecureRandom().nextInt(2900)).also{prefs.edit().putInt("port",it).apply()}
   Live.hub=Hub(ip,port,assets.open("tv.html").use{it.readBytes()}.decodeToString().replace("__LANG__",lang).encodeToByteArray(),assets.open("icon.png").use{it.readBytes()},object:Hub.Events{
    override fun pending(){main.post{ask()}}
    override fun ready(id:String){caster.connect(id)}
    override fun answer(sdp:String){caster.answer(sdp)}
    override fun lost(){caster.disconnect();Live.status=WAITING;asked()}
    override fun decided(){asked()}
   })
   Live.status=WAITING
   watch(ip)
   // Si la pantalla se apaga, Android bloquea el móvil y corta la captura.
   @Suppress("DEPRECATION")
   wake=getSystemService(PowerManager::class.java).newWakeLock(PowerManager.SCREEN_DIM_WAKE_LOCK,"browscreen:compartir").apply{acquire(6*3600*1000L)}
   @Suppress("DEPRECATION")
   wifi=(applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager).createWifiLock(if(Build.VERSION.SDK_INT>=29)WifiManager.WIFI_MODE_FULL_LOW_LATENCY else WifiManager.WIFI_MODE_FULL_HIGH_PERF,"browscreen").apply{acquire()}
  }catch(e:Exception){Log.e("Browscreen","inicio",e);finish(t("No se ha podido compartir: ","Could not share: ")+(e.message?:e.javaClass.simpleName))}
 }
 // Sin wifi, o en otra, la dirección mostrada ya no existe. Tres faltas seguidas, para no cortar por un salto entre repetidores.
 private fun watch(ip:String,misses:Int=0){main.postDelayed({
  if(!stopping){
   val here=try{NetworkInterface.getByInetAddress(java.net.InetAddress.getByName(ip))!=null}catch(_:Exception){false}
   if(!here&&misses>=2)finish(t("Se ha perdido la wifi. Cuando vuelva, comparte de nuevo.","The wifi connection was lost. When it is back, share again.")) else watch(ip,if(here)0 else misses+1)
  }
 },2000)}
 private fun session()=Notification.Builder(this,"sesion").setSmallIcon(R.drawable.ic_cast).setContentTitle(t("Compartiendo la pantalla","Sharing the screen")).setContentIntent(home()).setOngoing(true).addAction(Notification.Action.Builder(null,t("Detener","Stop"),intent(STOP,1)).build()).build()
 private fun post(n:Notification){if(Build.VERSION.SDK_INT>=29)startForeground(SESSION,n,ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION) else startForeground(SESSION,n)}
 // Al compartir, Android 15 y posteriores ocultan el contenido de los avisos, salvo el del propio servicio de captura. Por eso la solicitud ocupa ese aviso y no uno aparte.
 private var asking=false
 private fun ask(){
  val request=Live.hub?.info()?.pending?:"";if(request==""||MainActivity.visible||stopping)return
  asking=true
  post(Notification.Builder(this,"solicitud").setSmallIcon(R.drawable.ic_cast).setContentTitle(t("Una pantalla quiere conectarse","A screen wants to connect")).setContentText(t("Acepta solo si la has vinculado tú.","Only allow it if you paired it yourself.")).setContentIntent(home()).setOngoing(true)
   .addAction(Notification.Action.Builder(null,t("Rechazar","Reject"),intent(DENY,2,request)).build()).addAction(Notification.Action.Builder(null,t("Aceptar","Allow"),intent(ALLOW,3,request)).build()).build())
 }
 private fun asked(){main.post{if(asking&&!stopping){asking=false;post(session())}}}
 private fun screen():Pair<Int,Int>{val p=Point();@Suppress("DEPRECATION") getSystemService(DisplayManager::class.java).getDisplay(Display.DEFAULT_DISPLAY).getRealSize(p);return Pair(p.x,p.y)}
 // Desde Android 14 avisa onCapturedContentResize.
 override fun onConfigurationChanged(c:Configuration){super.onConfigurationChanged(c);if(Build.VERSION.SDK_INT<34){val (w,h)=screen();Live.caster?.resize(w,h)}}

 private fun finish(reason:String){
  if(stopping)return;stopping=true
  Live.ended=reason;Live.status=""
  Live.hub?.let{it.stop();closing=it};Live.hub=null;Live.caster?.close();Live.caster=null
  try{projection?.stop()}catch(_:Exception){}
  wake?.let{if(it.isHeld)it.release()};wifi?.let{if(it.isHeld)it.release()}
  stopForeground(STOP_FOREGROUND_REMOVE);stopSelf()
 }
 override fun onDestroy(){finish(Live.ended);super.onDestroy()}

 companion object{
  private var closing:Hub?=null
  const val START="start";const val STOP="stop";const val ALLOW="allow";const val DENY="deny";val WAITING get()=t("Esperando una pantalla","Waiting for a screen")
  private const val SESSION=1
  /** Dirección de la wifi o el cable, nunca la de una VPN o los datos móviles. Si no hay, la del punto de acceso del propio móvil. */
  fun address(context:Context):String?{
   val cm=context.getSystemService(ConnectivityManager::class.java)
   @Suppress("DEPRECATION")
   for(n in cm.allNetworks){
    val k=cm.getNetworkCapabilities(n)?:continue
    if(k.hasTransport(NetworkCapabilities.TRANSPORT_VPN)||!(k.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)||k.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)))continue
    cm.getLinkProperties(n)?.linkAddresses?.map{it.address}?.firstOrNull{it is Inet4Address&&it.isSiteLocalAddress}?.let{return it.hostAddress}
   }
   return NetworkInterface.getNetworkInterfaces()?.toList().orEmpty().filter{Regex("^(ap|swlan|wlan|softap)").containsMatchIn(it.name)}.flatMap{it.inetAddresses.toList()}.firstOrNull{it is Inet4Address&&it.isSiteLocalAddress}?.hostAddress
  }
 }
}
