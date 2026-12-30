using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;
// Teclas de los botones del móvil. Lee códigos de tecla de Windows por la entrada, un atajo por línea: 17 16 120
// Con + y milisegundos delante las deja pulsadas, como mucho ese tiempo: +10000 17 120. Con - las suelta: -17 120
// Escribe ok, o blocked si Windows no lo permite. Solo pulsa, no lee el teclado. Se cierra con Browscreen.
class Keys {
 [StructLayout(LayoutKind.Sequential)] struct Key {public ushort vk;public ushort scan;public uint flags;public uint time;public IntPtr extra;}
 // La unión de Windows mide lo que su parte mayor, la del ratón: 32 bytes en 64 bits.
 [StructLayout(LayoutKind.Explicit,Size=40)] struct Input {[FieldOffset(0)]public uint type;[FieldOffset(8)]public Key key;}
 [DllImport("user32.dll",SetLastError=true)] static extern uint SendInput(uint n,Input[] list,int size);
 [DllImport("user32.dll")] static extern uint MapVirtualKey(uint code,uint kind);
 static bool Extended(int vk){return vk>=33&&vk<=46&&vk!=41&&vk!=42&&vk!=43||vk==91||vk==92||vk==93||vk==111||vk==144||vk==163||vk==165||vk>=166&&vk<=183;}
 static bool Send(int vk,bool up){
  var i=new Input{type=1,key=new Key{vk=(ushort)vk,scan=(ushort)MapVirtualKey((uint)vk,0),flags=(Extended(vk)?1u:0u)|(up?2u:0u)}};
  return SendInput(1,new[]{i},Marshal.SizeOf(typeof(Input)))==1;
 }
 // Teclas pulsadas ahora: cuántos botones la sujetan y hasta cuándo como mucho.
 static readonly object gate=new object();
 static readonly Dictionary<int,int> uses=new Dictionary<int,int>();
 static readonly Dictionary<int,long> until=new Dictionary<int,long>();
 static readonly Stopwatch clock=Stopwatch.StartNew();
 static void Up(int vk,bool all){
  int n;if(!uses.TryGetValue(vk,out n))return;
  if(n>1&&!all){uses[vk]=n-1;return;}
  uses.Remove(vk);until.Remove(vk);Send(vk,true);
 }
 static bool Down(List<int> keys,long ms){
  var down=new Stack<int>();
  foreach(int vk in keys){
   int n;uses.TryGetValue(vk,out n);
   if(n==0&&!Send(vk,false)){while(down.Count>0)Up(down.Pop(),false);return false;}
   long old;until.TryGetValue(vk,out old);
   uses[vk]=n+1;until[vk]=Math.Max(old,clock.ElapsedMilliseconds+ms);down.Push(vk);
  }
  return true;
 }
 static void Free(bool all){
  lock(gate){foreach(int vk in new List<int>(uses.Keys))if(all||until[vk]<=clock.ElapsedMilliseconds)Up(vk,true);}
 }
 static bool Press(List<int> keys){
  bool ok;
  lock(gate)ok=Down(keys,1000);
  // OBS y muchos juegos miran el teclado cada pocos milisegundos: una pulsación instantánea se les escapa.
  if(ok){Thread.Sleep(60);lock(gate){for(int i=keys.Count-1;i>=0;i--)Up(keys[i],false);}}
  return ok;
 }
 static int Main(){
  string line;
  // Aunque Browscreen se quede parado, ninguna tecla pasa de su tiempo.
  var timer=new Timer(x=>Free(false),null,100,100);
  try{
  while((line=Console.ReadLine())!=null){
   var keys=new List<int>();bool valid=true;int ms=0;char way=line.Length>0?line[0]:' ';
   if(way=='+'){
    int cut=line.IndexOf(' ');
    valid=cut>1&&int.TryParse(line.Substring(1,cut-1),out ms)&&ms>0&&ms<=300000;
    line=cut>0?line.Substring(cut):"";
   }else if(way=='-')line=line.Substring(1);
   foreach(string part in line.Split(new[]{' '},StringSplitOptions.RemoveEmptyEntries)){
    int vk;if(!int.TryParse(part,out vk)||vk<8||vk>254||keys.Count>=5){valid=false;break;}
    keys.Add(vk);
   }
   valid=valid&&keys.Count>0;
   if(valid){
    if(way=='+')lock(gate)valid=Down(keys,ms);
    else if(way=='-')lock(gate){for(int i=keys.Count-1;i>=0;i--)Up(keys[i],false);}
    else valid=Press(keys);
   }
   Console.WriteLine(valid?"ok":"blocked");
  }
  }finally{timer.Dispose();Free(true);}
  return 0;
 }
}
