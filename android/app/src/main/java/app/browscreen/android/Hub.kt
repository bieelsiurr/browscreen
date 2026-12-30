package app.browscreen.android

import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.IOException
import java.io.InputStream
import java.net.BindException
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.security.SecureRandom
import java.util.concurrent.Executors
import java.util.concurrent.SynchronousQueue
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit

/** Mismo protocolo y límites que source/app/server.js. Si cambia uno, cambiar el otro. Sin dependencias de Android para poder probarlo en el PC. */
class Hub(val ip:String,firstPort:Int,private val html:ByteArray,private val icon:ByteArray,private val events:Events,private val clock:()->Long={System.nanoTime()/1000000}){
 interface Events{fun pending(){};fun ready(id:String){};fun answer(sdp:String){};fun lost(){};fun decided(){}}
 private class Guess{var n=0;var until=0L}
 private val random=SecureRandom()
 private val guesses=HashMap<String,Guess>();private val total=Guess();private val open=HashMap<String,Int>()
 private var code="";private var sid="";private var owner="";private var pending="";private var denied=""
 private var ready="";private var offer="";private var nonce="";private var answered=false
 private var decoded:Int?=null
 private var expiry=0L;private var last=0L;private var deadline=0L;private var deniedUntil=0L
 private val server:ServerSocket
 private val pool=ThreadPoolExecutor(2,48,20,TimeUnit.SECONDS,SynchronousQueue())
 private val timer=Executors.newSingleThreadScheduledExecutor()
 @Volatile private var closed=false
 private var enabled=true
 val port:Int
 val url get()="http://$ip:$port"

 init{
  var bound:ServerSocket?=null;var p=firstPort
  while(bound==null){
   val s=ServerSocket()
   try{s.reuseAddress=true;s.bind(InetSocketAddress(InetAddress.getByName(ip),p),64);bound=s}
   catch(e:BindException){s.close();if(firstPort==0||++p>firstPort+10)throw e}
  }
  server=bound;port=bound.localPort;reset()
  Thread({accept()},"receptor").apply{isDaemon=true;start()}
  timer.scheduleWithFixedDelay({tick()},1,1,TimeUnit.SECONDS)
 }

 private fun token():String{val b=ByteArray(24);random.nextBytes(b);return b.joinToString(""){"%02x".format(it)}}
 private fun reset(){pending="";deadline=0;code=(100000+random.nextInt(900000)).toString();sid="";owner="";ready="";offer="";nonce="";answered=false;decoded=null;last=0;expiry=clock()+300000}
 private fun expired(now:Long)=if(pending!="")now>=deadline else now-last>(if(answered)9000 else 18000)
 private fun tick(){
  val gone=synchronized(this){val now=clock();if(owner!=""&&expired(now)||owner==""&&now>expiry){val had=owner!="";reset();had}else false}
  if(gone)events.lost()
 }

 data class Info(val pin:String,val pending:String,val connected:Boolean)
 @Synchronized fun info()=Info(if(owner=="")code else "",pending,owner!=""&&pending=="")
 @Synchronized fun decodedFps()=decoded?.takeIf{enabled&&clock()-last<4000}
 fun decide(request:String,allow:Boolean)=judge(request,allow).also{if(it)events.decided()}
 @Synchronized private fun judge(request:String,allow:Boolean):Boolean{
  if(pending==""||pending!=request||expired(clock()))return false
  if(!allow){denied=sid;deniedUntil=clock()+32000;reset();return true}
  pending="";last=clock();return true
 }
 @Synchronized fun offer(id:String,sdp:String){
  if(ready==""||id!=ready)return
  nonce=token();offer=JSONObject().put("id",id).put("nonce",nonce).put("desc",JSONObject().put("type","offer").put("sdp",sdp)).toString()
 }
 fun renew(){synchronized(this){reset()};events.lost()}
 /** Deja de aceptar pantallas y sigue respondiendo unos segundos, para que el receptor sepa que ha terminado y no lo tome por un corte. */
 fun stop(){synchronized(this){enabled=false;reset()};try{timer.schedule({close()},4,TimeUnit.SECONDS)}catch(_:java.util.concurrent.RejectedExecutionException){}}
 fun close(){closed=true;timer.shutdownNow();try{server.close()}catch(_:IOException){};pool.shutdownNow()}

 private class Reply(val status:Int,val body:ByteArray=ByteArray(0),val type:String="text/plain; charset=utf-8"){constructor(status:Int,text:String):this(status,text.toByteArray())}

 private fun accept(){
  while(!closed){
   val s=try{server.accept()}catch(e:IOException){if(closed)return;continue}
   val from=s.inetAddress.hostAddress?:""
   val n=synchronized(open){val n=(open[from]?:0)+1;open[from]=n;n}
   val done={synchronized(open){val left=(open[from]?:1)-1;if(left>0)open[from]=left else open.remove(from)};try{s.close()}catch(_:IOException){}}
   if(n>12){done();continue}
   try{pool.execute{try{serve(s,from)}catch(_:Exception){}finally{done()}}}catch(e:Exception){done()}
  }
 }

 private fun line(input:InputStream,budget:IntArray):String?{
  val b=StringBuilder()
  while(true){val c=input.read();if(c<0)return null;if(--budget[0]<0)throw IOException("cabecera");if(c=='\n'.code)return b.toString().trimEnd('\r');b.append(c.toChar())}
 }
 private fun serve(s:Socket,from:String){
  s.soTimeout=8000;s.tcpNoDelay=true
  val input=BufferedInputStream(s.getInputStream());val budget=intArrayOf(8192)
  val first=line(input,budget)?.split(' ')?:return
  val headers=HashMap<String,String>()
  while(true){val l=line(input,budget)?:return;if(l=="")break;val i=l.indexOf(':');if(i>0)headers[l.substring(0,i).trim().lowercase()]=l.substring(i+1).trim()}
  val r=if(first.size<2)Reply(400) else try{route(first[0],first[1],headers,input,from)}catch(e:org.json.JSONException){Reply(400)}
  val head="HTTP/1.1 ${r.status} X\r\nContent-Type: ${r.type}\r\nContent-Length: ${r.body.size}\r\nConnection: close\r\nCache-Control: no-store\r\nX-Frame-Options: DENY\r\nReferrer-Policy: same-origin\r\nContent-Security-Policy: default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src 'self'; media-src blob:; connect-src 'self'; frame-ancestors 'none'\r\n\r\n"
  s.getOutputStream().apply{write(head.toByteArray());write(r.body);flush()}
 }
 private fun route(method:String,path:String,headers:Map<String,String>,input:InputStream,from:String):Reply{
  val host="$ip:$port"
  if(headers["host"]!=host||headers["origin"]!=null&&headers["origin"]!="http://$host")return Reply(403)
  if(method=="GET"&&(path=="/"||path=="/tv"||path=="/tv/"))return Reply(200,html,"text/html; charset=utf-8")
  if(method=="GET"&&(path=="/icon.png"||path=="/touch.png"))return Reply(200,icon,"image/png")
  if(method!="POST"||!path.startsWith("/tv/"))return Reply(404)
  val length=headers["content-length"]?.toIntOrNull()?:return Reply(413)
  if(length<0||length>64000)return Reply(413)
  val body=ByteArray(length);var at=0
  while(at<length){val n=input.read(body,at,length-at);if(n<0)return Reply(400);at+=n}
  val data=JSONObject(String(body));val after=ArrayList<()->Unit>()
  val r=synchronized(this){handle(path,data,from,after)}
  after.forEach{it()};return r
 }
 private fun handle(p:String,data:JSONObject,from:String,after:MutableList<()->Unit>):Reply{
  val now=clock();val given=data.opt("sid") as? String?:""
  if(p=="/tv/pair"){
   if(!enabled)return Reply(409,"Pulsa Compartir en el emisor y vuelve a intentarlo.")
   if(now<total.until||now<(guesses[from]?.until?:0))return Reply(429,"Espera 30 segundos y vuelve a intentarlo.")
   if(owner!="")return Reply(409,"Ya hay una pantalla conectada.")
   if(now>expiry||data.opt("pin")!=code){
    if(guesses.size>512)guesses.clear()
    val g=guesses.getOrPut(from){Guess()}
    if(++g.n>=5){g.n=0;g.until=now+30000};if(++total.n>=40){total.n=0;total.until=now+30000}
    return Reply(401,"PIN incorrecto o caducado. Mira el que muestra ahora el emisor.")
   }
   reset();owner=from;sid=token();last=now;guesses.remove(from);pending=token();deadline=now+30000
   after+={events.pending()};return Reply(200,sid)
  }
  if(p=="/tv/approval"&&denied!=""&&given==denied&&now<deniedUntil)return Reply(403,"REJECTED")
  if(sid==""||given!=sid||owner!=from)return Reply(403)
  if(expired(now)){reset();after+={events.lost()};return Reply(403)}
  if(p=="/tv/leave"){reset();after+={events.lost()};return Reply(200,"ok")}
  if(p=="/tv/approval")return Reply(200,if(pending!="")"wait" else "ok")
  if(pending!="")return Reply(403)
  val id=data.opt("id") as? String?:""
  when(p){
   "/tv/ready"->{if(ready!="")return Reply(409);last=now;val made=token();ready=made;after+={events.ready(made)};return Reply(200,made)}
   "/tv/offer"->return Reply(200,offer)
   "/tv/answer"->{
    val d=data.optJSONObject("desc");val sdp=d?.opt("sdp") as? String?:""
    if(answered||offer==""||id!=ready||data.opt("nonce")!=nonce||d?.opt("type")!="answer"||!sdp.startsWith("v=0"))return Reply(400)
    last=now;answered=true;after+={events.answer(sdp)};return Reply(200,"ok")
   }
   "/tv/status"->{
    if(!answered||id!=ready||data.opt("sound") !is Boolean)return Reply(403)
    last=now
    decoded=(data.opt("decodedFps") as? Number)?.toDouble()?.takeIf{it in 0.0..240.0&&it%1.0==0.0}?.toInt()
    return Reply(200,"ok")
   }
  }
  return Reply(404)
 }
}
