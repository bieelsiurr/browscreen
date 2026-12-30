package app.browscreen.android

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioPlaybackCaptureConfiguration
import android.media.AudioRecord
import android.media.projection.MediaProjection
import android.os.Build
import org.webrtc.DataChannel
import java.nio.ByteBuffer
import java.util.concurrent.atomic.AtomicBoolean

/** Audio interno exclusivamente. PCM16 mono a 48 kHz, paquetes de 10 ms sin retransmisión. */
class Playback(private val projection:MediaProjection,private val channel:DataChannel,private val failed:()->Unit){
 private val stopped=AtomicBoolean(false)
 private val thread=Thread({capture()},"Browscreen playback")
 fun start(){thread.start()}
 fun close(){
  stopped.set(true)
  thread.interrupt()
  thread.join()
  channel.close()
  channel.dispose()
 }
 private fun capture(){
  if(Build.VERSION.SDK_INT<29)return
  var record:AudioRecord?=null
  try{
   while(!stopped.get()&&channel.state()==DataChannel.State.CONNECTING)Thread.sleep(40)
   if(stopped.get()||channel.state()!=DataChannel.State.OPEN)return
   val playback=AudioPlaybackCaptureConfiguration.Builder(projection)
    .addMatchingUsage(AudioAttributes.USAGE_MEDIA).addMatchingUsage(AudioAttributes.USAGE_GAME).build()
   val format=AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT)
    .setSampleRate(48000).setChannelMask(AudioFormat.CHANNEL_IN_MONO).build()
   val input=AudioRecord.Builder().setAudioFormat(format).setAudioPlaybackCaptureConfig(playback)
    .setBufferSizeInBytes(maxOf(9600,AudioRecord.getMinBufferSize(48000,AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT))).build()
   record=input
   input.startRecording()
   check(input.recordingState==AudioRecord.RECORDSTATE_RECORDING)
   val data=ByteArray(960)
   var used=0
   while(!stopped.get()&&channel.state()==DataChannel.State.OPEN){
    val n=input.read(data,used,data.size-used,AudioRecord.READ_NON_BLOCKING)
    check(n>=0)
    if(n==0){Thread.sleep(4);continue}
    used+=n
    if(used==data.size){
     if(!stopped.get()&&channel.bufferedAmount()<9600)channel.send(DataChannel.Buffer(ByteBuffer.wrap(data),true))
     used=0
    }
   }
  }catch(_:Exception){if(!stopped.get())failed()}
  finally{record?.release()}
 }
}
