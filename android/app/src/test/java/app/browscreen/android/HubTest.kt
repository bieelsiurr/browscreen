package app.browscreen.android

import org.json.JSONObject
import org.junit.After
import org.junit.Assert.*
import org.junit.Test
import java.net.Socket

class HubTest{
 private var now=1000000L;private val seen=ArrayList<String>()
 private val hub=Hub("127.0.0.1",0,"<html>".toByteArray(),byteArrayOf(1,2),object:Hub.Events{
  override fun pending(){seen+="pending"};override fun ready(id:String){seen+="ready"};override fun answer(sdp:String){seen+="answer"};override fun lost(){seen+="lost"}},{now})
 @After fun close(){hub.close()}
 private fun raw(text:String)=Socket("127.0.0.1",hub.port).use{it.soTimeout=5000;it.getOutputStream().write(text.toByteArray());String(it.getInputStream().readBytes())}
 private fun call(method:String,path:String,body:String="",host:String="127.0.0.1:${hub.port}",extra:String=""):Pair<Int,String>{
  val r=raw("$method $path HTTP/1.1\r\nHost: $host\r\n${extra}Content-Length: ${body.toByteArray().size}\r\n\r\n$body");return Pair(r.split(' ')[1].toInt(),r.substringAfter("\r\n\r\n"))}
 private fun post(k:String,vararg v:Pair<String,Any?>)=call("POST","/tv/$k",JSONObject(v.toMap()).toString())
 private fun pair()=post("pair","pin" to hub.info().pin).also{assertEquals(200,it.first)}.second

 @Test fun paginaYOrigen(){
  assertEquals(Pair(200,"<html>"),call("GET","/"));assertEquals(200,call("GET","/tv").first);assertEquals(404,call("GET","/x").first)
  assertEquals(403,call("GET","/",host="malo.test").first);assertEquals(403,call("GET","/",extra="Origin: http://malo.test\r\n").first)
  assertEquals(400,call("POST","/tv/pair","{").first);assertEquals(413,raw("POST /tv/pair HTTP/1.1\r\nHost: 127.0.0.1:${hub.port}\r\nContent-Length: 70000\r\n\r\n").split(' ')[1].toInt())
 }
 @Test fun sesionCompleta(){
  val sid=pair();assertEquals("",hub.info().pin);assertEquals("wait",post("approval","sid" to sid).second);assertEquals(403,post("ready","sid" to sid).first)
  assertEquals(409,post("pair","pin" to "123456").first);assertFalse(hub.decide("otra",true));assertTrue(hub.decide(hub.info().pending,true))
  assertEquals("ok",post("approval","sid" to sid).second);val id=post("ready","sid" to sid).second;assertEquals(409,post("ready","sid" to sid).first)
  assertEquals("",post("offer","sid" to sid).second);hub.offer("otro","v=0");assertEquals("",post("offer","sid" to sid).second)
  hub.offer(id,"v=0 x");val o=JSONObject(post("offer","sid" to sid).second);assertEquals(id,o.getString("id"));assertEquals("v=0 x",o.getJSONObject("desc").getString("sdp"))
  val desc=mapOf("type" to "answer","sdp" to "v=0")
  assertEquals(400,post("answer","sid" to sid,"id" to id,"nonce" to "malo","desc" to desc).first)
  assertEquals(200,post("answer","sid" to sid,"id" to id,"nonce" to o.getString("nonce"),"desc" to desc).first)
  assertEquals(400,post("answer","sid" to sid,"id" to id,"nonce" to o.getString("nonce"),"desc" to desc).first)
  now+=8000;assertEquals(200,post("status","sid" to sid,"id" to id,"sound" to false).first);assertEquals(403,post("status","sid" to "malo","id" to id,"sound" to false).first)
  for(fps in listOf(0,57,240,-1,241,0.5,"12",null)){
   assertEquals(200,post("status","sid" to sid,"id" to id,"sound" to false,"decodedFps" to fps).first)
   assertEquals((fps as? Int)?.takeIf{it in 0..240},hub.decodedFps())
  }
  post("status","sid" to sid,"id" to id,"sound" to false,"decodedFps" to 30)
  assertEquals(30,hub.decodedFps())
  now+=4100;assertNull(hub.decodedFps())
  now+=5000;assertEquals(403,post("status","sid" to sid,"id" to id,"sound" to false).first)
  assertEquals(listOf("pending","ready","answer","lost"),seen);assertNotEquals("",hub.info().pin)
 }
 @Test fun rechazoYSalida(){
  val old=hub.info().pin;val sid=pair();hub.decide(hub.info().pending,false);assertEquals(Pair(403,"REJECTED"),post("approval","sid" to sid));assertNotEquals(old,hub.info().pin)
  val next=pair();assertEquals(200,post("leave","sid" to next).first);assertEquals(403,post("approval","sid" to next).first)
 }
 @Test fun detenerAvisaYNoAcepta(){
  val sid=pair();hub.decide(hub.info().pending,true);hub.stop();assertEquals(403,post("approval","sid" to sid).first);assertEquals(409,post("pair","pin" to hub.info().pin).first)
 }
 @Test fun caducidad(){
  val sid=pair();val request=hub.info().pending;now+=30000;assertFalse(hub.decide(request,true));assertEquals(403,post("approval","sid" to sid).first)
  val pin=hub.info().pin;now+=300001;assertEquals(401,post("pair","pin" to pin).first)
 }
 @Test fun limiteDeIntentos(){
  repeat(5){assertEquals(401,post("pair","pin" to "x").first)};assertEquals(429,post("pair","pin" to hub.info().pin).first);now+=30001;pair()
 }
}
