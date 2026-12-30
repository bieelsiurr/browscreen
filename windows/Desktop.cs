using System;
using System.Runtime.InteropServices;
using System.Text;
class Desktop {
 [StructLayout(LayoutKind.Sequential)] struct Rect {public int left,top,right,bottom;}
 delegate bool Visitor(IntPtr w,IntPtr p);
 [DllImport("user32.dll")] static extern bool EnumWindows(Visitor cb,IntPtr p);
 [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr w);
 [DllImport("user32.dll")] static extern bool IsIconic(IntPtr w);
 [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr w,out Rect r);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr w,StringBuilder name,int n);
 [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr c);
 [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr w,int a,out int val,int len);
 static int Main(string[] args){
  if(args.Length!=5)return 1;
  SetProcessDpiAwarenessContext(new IntPtr(-4));
  int x=int.Parse(args[0]),y=int.Parse(args[1]),width=int.Parse(args[2]),height=int.Parse(args[3]);
  var own=new IntPtr(long.Parse(args[4]));
  Visitor check=delegate(IntPtr w,IntPtr unused){
   Rect r;int hidden;
   if(w==own||!IsWindowVisible(w)||IsIconic(w)||!GetWindowRect(w,out r))return true;
   if(Math.Min(x+width,r.right)-Math.Max(x,r.left)<24||Math.Min(y+height,r.bottom)-Math.Max(y,r.top)<24)return true;
   if(DwmGetWindowAttribute(w,14,out hidden,4)==0&&hidden!=0)return true;
   var name=new StringBuilder(128);GetClassName(w,name,128);
   switch(name.ToString()){
    case "WorkerW":case "Progman":case "Shell_TrayWnd":case "Shell_SecondaryTrayWnd":case "Windows.UI.Core.CoreWindow.hidden": return true;
   }
   return false;
  };
  while(Console.ReadLine()!=null)Console.WriteLine(EnumWindows(check,IntPtr.Zero)?"empty":"busy");
  return 0;
 }
}
