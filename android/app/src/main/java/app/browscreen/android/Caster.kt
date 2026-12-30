package app.browscreen.android

import android.content.Context
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.projection.MediaProjection
import android.os.SystemClock
import android.util.Log
import org.webrtc.*
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import kotlin.math.max
import kotlin.math.min

/** Captura la pantalla y la envía por WebRTC a un único receptor. */
class Caster(context:Context,private val projection:MediaProjection,width:Int,height:Int,private val density:Int,private val ip:String,private val withAudio:Boolean,private val sendOffer:(String,String)->Unit,private val report:(String)->Unit){
 private val work=Executors.newSingleThreadScheduledExecutor()
 private val egl=EglBase.create()
 private val factory:PeerConnectionFactory
 private val source:VideoSource
 private val track:VideoTrack
 private val helper=SurfaceTextureHelper.create("captura",egl.eglBaseContext)
 private var display:VirtualDisplay?=null
 private var playback:Playback?=null
 @Volatile var audioNote="";private set
 private var pc:PeerConnection?=null
 private var size=fit(width,height)
 @Volatile private var lastFrame=0L
 private var lastBytes=0.0;private var lastAt=0.0

 init{
  PeerConnectionFactory.initialize(PeerConnectionFactory.InitializationOptions.builder(context.applicationContext).createInitializationOptions())
  // Fuera datos móviles, VPN y loopback: el receptor solo llega por la red local.
  factory=PeerConnectionFactory.builder().setOptions(PeerConnectionFactory.Options().apply{networkIgnoreMask=4 or 8 or 16})
   .setVideoEncoderFactory(DefaultVideoEncoderFactory(egl.eglBaseContext,true,true)).setVideoDecoderFactory(DefaultVideoDecoderFactory(egl.eglBaseContext)).createPeerConnectionFactory()
  source=factory.createVideoSource(true);track=factory.createVideoTrack("pantalla",source)
  helper.setTextureSize(size.first,size.second)
  source.capturerObserver.onCapturerStarted(true)
  helper.startListening{lastFrame=SystemClock.elapsedRealtime();source.capturerObserver.onFrameCaptured(it)}
  display=projection.createVirtualDisplay("Browscreen",size.first,size.second,density,DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,android.view.Surface(helper.surfaceTexture),null,null)
  // Android solo entrega cuadros cuando algo cambia. Con la pantalla quieta se repite el último para que el receptor no quede en negro.
  work.scheduleWithFixedDelay({if(pc!=null&&SystemClock.elapsedRealtime()-lastFrame>200)helper.forceFrame()},200,200,TimeUnit.MILLISECONDS)
  work.scheduleWithFixedDelay({stats()},2,2,TimeUnit.SECONDS)
 }

 /** Máximo 1920 × 1080 en cualquier orientación y múltiplos de 16, que es lo que aceptan los codificadores. */
 private fun fit(w:Int,h:Int):Pair<Int,Int>{
  val k=min(1.0,min(1920.0/max(w,h),1080.0/min(w,h)))
  return Pair(max(16,(w*k/16).toInt()*16),max(16,(h*k/16).toInt()*16))
 }
 /** Giro o cambio de tamaño de la app compartida. No se crea otra pantalla: Android 14 solo permite una por permiso. */
 fun resize(w:Int,h:Int)=run{
  val next=fit(w,h);if(next==size||w<=0||h<=0)return@run
  size=next;helper.setTextureSize(next.first,next.second);display?.resize(next.first,next.second,density)
 }
 private fun run(block:()->Unit){try{work.execute{try{block()}catch(e:Exception){Log.e("Browscreen","sesión",e);report("Error: "+(e.message?:e.javaClass.simpleName))}}}catch(_:java.util.concurrent.RejectedExecutionException){}}

 fun connect(id:String)=run{
  drop();report(t("Conectando…","Connecting…"))
  val config=PeerConnection.RTCConfiguration(emptyList()).apply{sdpSemantics=PeerConnection.SdpSemantics.UNIFIED_PLAN}
  var offered=false;var made:PeerConnection?=null
  fun offer(){val c=made?:return;if(offered||pc!==c)return;offered=true;sendOffer(id,own(c.localDescription.description))}
  val c=factory.createPeerConnection(config,object:PeerConnection.Observer{
   override fun onIceConnectionChange(s:PeerConnection.IceConnectionState){run{if(pc!==made)return@run
    when(s){
     PeerConnection.IceConnectionState.CONNECTED,PeerConnection.IceConnectionState.COMPLETED->report(t("En directo","Live"))
     PeerConnection.IceConnectionState.DISCONNECTED->report(t("Recuperando la conexión…","Restoring the connection…"))
     PeerConnection.IceConnectionState.FAILED->report(t("No se pudo conectar. Vuelve a vincular.","Could not connect. Pair again."))
     else->{}
    }}}
   override fun onIceGatheringChange(s:PeerConnection.IceGatheringState){if(s==PeerConnection.IceGatheringState.COMPLETE)run{offer()}}
   override fun onSignalingChange(s:PeerConnection.SignalingState){}
   override fun onIceConnectionReceivingChange(b:Boolean){}
   override fun onIceCandidate(c:IceCandidate){}
   override fun onIceCandidatesRemoved(c:Array<out IceCandidate>){}
   override fun onAddStream(s:MediaStream){}
   override fun onRemoveStream(s:MediaStream){}
   override fun onDataChannel(d:DataChannel){}
   override fun onRenegotiationNeeded(){}
  })?:throw IllegalStateException("WebRTC no disponible")
  made=c;pc=c
  if(withAudio){
   val unavailable=t("Sonido no disponible. El vídeo continúa.","Audio unavailable. Video continues.")
   try{
    val dc=c.createDataChannel("browscreen-pcm-48",DataChannel.Init().apply{ordered=true;maxRetransmits=0})
    playback=Playback(projection,dc){audioNote=unavailable}.also{it.start()}
   }catch(_:Exception){audioNote=unavailable}
  }
  val sender=c.addTrack(track,listOf("pantalla"))
  val codecs=factory.getRtpSenderCapabilities(MediaStreamTrack.MediaType.MEDIA_TYPE_VIDEO).codecs
  c.transceivers.firstOrNull{it.sender.id()==sender.id()}?.setCodecPreferences(codecs.sortedBy{if(it.name.equals("H264",true))0 else 1})
  sender.parameters=sender.parameters.apply{degradationPreference=RtpParameters.DegradationPreference.MAINTAIN_RESOLUTION;encodings.firstOrNull()?.apply{maxBitrateBps=12000000;maxFramerate=60}}
  c.createOffer(sdp{desc->run{
   if(pc!==c)return@run
   val text=desc.description.replace(Regex("(a=fmtp:\\d+ [^\\r\\n]*profile-level-id=[^\\r\\n]*)"),"$1;x-google-start-bitrate=6000;x-google-max-bitrate=12000")
   c.setLocalDescription(sdp{work.schedule({offer()},1400,TimeUnit.MILLISECONDS)},SessionDescription(desc.type,text))
  }},MediaConstraints())
 }
 fun answer(text:String)=run{pc?.setRemoteDescription(sdp{},SessionDescription(SessionDescription.Type.ANSWER,text))}
 fun disconnect()=run{drop()}
 private fun drop(){playback?.close();playback=null;audioNote="";val c=pc;pc=null;lastBytes=0.0;c?.dispose()}

 /** Igual que ownNetwork en renderer.js: solo la dirección de la red elegida. */
 private fun own(sdp:String):String{
  val lines=sdp.split("\r\n")
  fun candidate(l:String)=l.startsWith("a=candidate:")
  fun mine(l:String)=l.split(' ').getOrNull(4)==ip
  return if(lines.any{candidate(it)&&mine(it)})lines.filter{!candidate(it)||mine(it)}.joinToString("\r\n") else sdp
 }
 private fun sdp(ok:(SessionDescription)->Unit)=object:SdpObserver{
  override fun onCreateSuccess(d:SessionDescription){ok(d)}
  override fun onSetSuccess(){ok(SessionDescription(SessionDescription.Type.OFFER,""))}
  override fun onCreateFailure(e:String?){report("Error: $e")}
  override fun onSetFailure(e:String?){report("Error: $e")}
 }
 var statsText="";private set
 private fun stats(){
  val c=pc
  if(c==null){statsText="";return}
  c.getStats(RTCStatsCollectorCallback{r->r.statsMap.values.firstOrNull{it.type=="outbound-rtp"&&it.members["kind"]=="video"}?.let{
   val bytes=(it.members["bytesSent"] as? Number)?.toDouble()?:0.0;val rate=if(lastBytes>0&&it.timestampUs>lastAt)8*(bytes-lastBytes)/(it.timestampUs-lastAt) else 0.0
   lastBytes=bytes;lastAt=it.timestampUs
   val codec=r.statsMap[it.members["codecId"]]?.members?.get("mimeType")
   statsText="${it.members["frameWidth"]} × ${it.members["frameHeight"]} · ${(it.members["framesPerSecond"] as? Number)?.toInt()?:0} fps · %.1f Mb/s · $codec".format(rate)
   Log.i("Browscreen",statsText+" · "+it.members["encoderImplementation"]+" · captura "+r.statsMap.values.firstOrNull{s->s.type=="media-source"}?.members?.get("framesPerSecond")+" fps")
  }})
 }
 fun close(){
  run{drop();display?.release();display=null;helper.stopListening();source.capturerObserver.onCapturerStopped();track.dispose();source.dispose();helper.dispose();factory.dispose();egl.release()}
  work.shutdown()
 }
}
