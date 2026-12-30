using System;
using System.Runtime.InteropServices;
[ComImport,Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]class AudioEnum{}
[ComImport,Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]interface Devices{
 void Skip(); void GetDefaultAudioEndpoint(int flow,int role,out Device dev);void GetDevice([MarshalAs(UnmanagedType.LPWStr)]string id,out Device dev);}
[ComImport,Guid("D666063F-1587-4E43-81F1-B948E807363F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]interface Device{
 void Activate(ref Guid id,int ctx,IntPtr p,[MarshalAs(UnmanagedType.IUnknown)]out object obj);void Skip();void GetId([MarshalAs(UnmanagedType.LPWStr)]out string id);}
[ComImport,Guid("5CDF2C82-841E-4546-9722-0CF74078229A"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]interface Level{
 void A();void B();void C();void D();void E();void F();void GetMasterVolumeLevelScalar(out float v);void G();void H();void I();void J();void SetMute([MarshalAs(UnmanagedType.Bool)]bool m,ref Guid context);void GetMute([MarshalAs(UnmanagedType.Bool)]out bool m);}
public class SoundTV : IOutput{
 Level level;public string id {get; private set;}
 public SoundTV():this(null){}
 public SoundTV(string known){Device d;var all=(Devices)new AudioEnum();if(known==null)all.GetDefaultAudioEndpoint(0,1,out d);else all.GetDevice(known,out d);string endpoint;d.GetId(out endpoint);id=endpoint;Guid g=typeof(Level).GUID;object o;d.Activate(ref g,23,IntPtr.Zero,out o);level=(Level)o;}
 public bool Muted(){bool m;level.GetMute(out m);return m;}
 public float Volume(){float v;level.GetMasterVolumeLevelScalar(out v);return v;}
 public void Mute(bool yes){Guid g=Guid.Empty;level.SetMute(yes,ref g);}
}
public interface IOutput {
 string id {get;}
 bool Muted();
 void Mute(bool yes);
}
class AudioManager {
 IOutput saved;
 // Salidas silenciadas que desaparecieron, por ejemplo unos auriculares Bluetooth. Recuperan el sonido al volver.
 readonly System.Collections.Generic.List<string> gone=new System.Collections.Generic.List<string>();
 public Func<string,IOutput> Open=id=>new SoundTV(id);
 void Revive(string current){
  foreach(string id in gone.ToArray()){
   if(id==current){gone.Remove(id);continue;}
   try{var o=Open(id);if(o.Muted())o.Mute(false);gone.Remove(id);}catch{}
  }
 }
 // Si la salida anterior ya no existe, no debe impedir que se silencie la nueva.
 void Leave(){
  if(saved==null)return;
  try{if(saved.Muted())saved.Mute(false);}
  catch{if(!gone.Contains(saved.id))gone.Add(saved.id);}
  saved=null;
 }
 public void Restore(){
  Leave();
  Revive(null);
 }
 public void Apply(bool remote,Func<IOutput> getOutput){
  if(!remote){Restore();return;}
  IOutput current;
  try{current=getOutput();}catch{Restore();throw;}
  if(saved!=null&&saved.id!=current.id)Leave();
  // El mismo identificador puede volver con una interfaz de audio nueva.
  // Solo tomamos el control si el silencio anterior era nuestro.
  if(saved!=null||gone.Contains(current.id))saved=current;
  Revive(current.id);
  if(!current.Muted()){current.Mute(true);saved=current;}
 }
 public void Run(System.IO.TextReader input,Func<IOutput> getOutput,int timeout){
  try{
   while(true){
    var read=System.Threading.Tasks.Task.Factory.StartNew(()=>input.ReadLine());
    // Restore while the sender is stalled, without starting a second read.
    while(!read.Wait(timeout)){
     Restore();
    }
    if(read.Result==null)break;
    try{Apply(read.Result=="tv",getOutput);}catch{Console.WriteLine("error");}
   }
  }finally{
   Restore();
   for(int i=0;gone.Count>0&&i<2;i++){
    System.Threading.Thread.Sleep(100);Revive(null);
   }
  }
 }
 static void Main(){
  new AudioManager().Run(Console.In,()=>new SoundTV(),5000);
 }
}
