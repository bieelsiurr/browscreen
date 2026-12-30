// Copia su icono y sus datos de version al ejecutable indicado. Solo se usa al compilar.
using System;using System.Collections.Generic;using System.IO;using System.Runtime.InteropServices;
static class Brand{
 delegate bool NameProc(IntPtr m,IntPtr type,IntPtr name,IntPtr p);
 delegate bool LangProc(IntPtr m,IntPtr type,IntPtr name,ushort lang,IntPtr p);
 [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)]static extern IntPtr LoadLibraryEx(string f,IntPtr z,uint flags);
 [DllImport("kernel32")]static extern bool FreeLibrary(IntPtr m);
 [DllImport("kernel32",SetLastError=true)]static extern bool EnumResourceNames(IntPtr m,IntPtr type,NameProc f,IntPtr p);
 [DllImport("kernel32",SetLastError=true)]static extern bool EnumResourceLanguages(IntPtr m,IntPtr type,IntPtr name,LangProc f,IntPtr p);
 [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)]static extern IntPtr BeginUpdateResource(string f,bool clear);
 [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)]static extern bool UpdateResource(IntPtr h,IntPtr type,string name,ushort lang,byte[] data,uint n);
 [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)]static extern bool UpdateResource(IntPtr h,IntPtr type,IntPtr name,ushort lang,byte[] data,uint n);
 [DllImport("kernel32",SetLastError=true)]static extern bool EndUpdateResource(IntPtr h,bool discard);
 [DllImport("kernel32")]static extern IntPtr FindResourceEx(IntPtr m,IntPtr type,IntPtr name,ushort lang);
 [DllImport("kernel32")]static extern IntPtr LoadResource(IntPtr m,IntPtr r);
 [DllImport("kernel32")]static extern IntPtr LockResource(IntPtr r);
 [DllImport("kernel32")]static extern uint SizeofResource(IntPtr m,IntPtr r);
 class Item{public int Type;public string Name;public int Id;public ushort Lang;public byte[] Data;}
 const int ICON=3,GROUP=14,VERSION=16;
 static List<Item> Read(string file){
  var list=new List<Item>();IntPtr m=LoadLibraryEx(file,IntPtr.Zero,2);if(m==IntPtr.Zero)throw new Exception("No se abre "+file);
  foreach(int type in new[]{ICON,GROUP,VERSION}){int t=type;
   EnumResourceNames(m,(IntPtr)t,(a,b,name,d)=>{
    bool number=((ulong)name.ToInt64()>>16)==0;string text=number?null:Marshal.PtrToStringUni(name);int id=number?(int)name.ToInt64():0;
    EnumResourceLanguages(m,(IntPtr)t,name,(e,f,g,lang,h)=>{
     IntPtr r=FindResourceEx(m,(IntPtr)t,name,lang);var data=new byte[SizeofResource(m,r)];Marshal.Copy(LockResource(LoadResource(m,r)),data,0,data.Length);
     list.Add(new Item{Type=t,Name=text,Id=id,Lang=lang,Data=data});return true;},IntPtr.Zero);
    return true;},IntPtr.Zero);}
  FreeLibrary(m);return list;
 }
 static void Put(IntPtr h,Item where,byte[] data){
  uint n=data==null?0:(uint)data.Length;
  bool ok=where.Name!=null?UpdateResource(h,(IntPtr)where.Type,where.Name,where.Lang,data,n):UpdateResource(h,(IntPtr)where.Type,(IntPtr)where.Id,where.Lang,data,n);
  if(!ok)throw new Exception("UpdateResource "+Marshal.GetLastWin32Error());
 }
 // Apaga los modos de desarrollo de Electron: hacer de Node (0), NODE_OPTIONS (2) y --inspect (3). Va antes de firmar.
 static void Lock(string file){
  var data=File.ReadAllBytes(file);var mark=System.Text.Encoding.ASCII.GetBytes("dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX");int at=-1;
  for(int i=Array.IndexOf(data,mark[0]);i>=0&&i<data.Length-mark.Length-16;i=Array.IndexOf(data,mark[0],i+1)){
   int n=1;while(n<mark.Length&&data[i+n]==mark[n])n++;
   if(n<mark.Length)continue;if(at>=0)throw new Exception("Interruptores repetidos");at=i+n;
  }
  if(at<0||data[at]!=1||data[at+1]<4)throw new Exception("Interruptores de Electron desconocidos");
  using(var f=File.OpenWrite(file))foreach(int k in new[]{0,2,3}){f.Position=at+2+k;f.WriteByte((byte)'0');}
 }
 static int Main(string[] args){
  try{
   var mine=Read(System.Reflection.Assembly.GetExecutingAssembly().Location);var old=Read(args[0]);
   var icons=mine.FindAll(i=>i.Type==ICON);var group=mine.Find(i=>i.Type==GROUP);var version=mine.Find(i=>i.Type==VERSION);
   if(icons.Count==0||group==null||version==null||!old.Exists(i=>i.Type==GROUP)||!old.Exists(i=>i.Type==VERSION))throw new Exception("Faltan recursos");
   IntPtr h=BeginUpdateResource(args[0],false);if(h==IntPtr.Zero)throw new Exception("BeginUpdateResource "+Marshal.GetLastWin32Error());
   foreach(var i in old)if(i.Type==ICON)Put(h,i,null);
   ushort lang=old.Find(i=>i.Type==GROUP).Lang;
   foreach(var i in icons){i.Lang=lang;Put(h,i,i.Data);}
   foreach(var i in old)if(i.Type==GROUP)Put(h,i,group.Data);else if(i.Type==VERSION)Put(h,i,version.Data);
   if(!EndUpdateResource(h,false))throw new Exception("EndUpdateResource "+Marshal.GetLastWin32Error());
   Lock(args[0]);return 0;
  }catch(Exception e){Console.Error.WriteLine(e.Message);return 1;}
 }
}
