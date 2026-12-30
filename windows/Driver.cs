using System;
using System.IO;
using System.Diagnostics;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;
using System.Security.AccessControl;
using System.Security.Principal;
class Driver {
 static string T(string es,string en){
  return System.Globalization.CultureInfo.CurrentUICulture.TwoLetterISOLanguageName=="es"?es:en;
 }
 static bool Exists(){
  using(var root=Registry.LocalMachine.OpenSubKey(@"SYSTEM\CurrentControlSet\Enum\ROOT\DISPLAY")){
   if(root==null)return false;
   foreach(string s in root.GetSubKeyNames())using(var k=root.OpenSubKey(s)){
    foreach(string id in (k.GetValue("HardwareID") as string[]??new string[0]))
     if(id.Equals(@"Root\MttVDD",StringComparison.OrdinalIgnoreCase)||id.Equals("MttVDD",StringComparison.OrdinalIgnoreCase))return true;
   }
  }
  return false;
 }
 // Windows estrena el monitor a 800 x 600 y 30 Hz. Se deja en 1080p a 60 solo al instalarlo: despues manda el usuario.
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] struct Device{
  public int cb;[MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)]public string Name;[MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)]public string Text;public int Flags;
  [MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)]public string Id;[MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)]public string Key;
 }
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] struct Mode{
  [MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)]public string Name;public ushort Spec,Driver,Size,Extra;public uint Fields;public int X,Y;public uint Orientation,Output;
  public short Color,Duplex,YResolution,TrueType,Collate;[MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)]public string Form;public ushort Pixels;
  public uint Bits,Width,Height,Flags,Hertz,IcmMethod,IcmIntent,Media,Dither,Reserved1,Reserved2,PanningWidth,PanningHeight;
 }
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern bool EnumDisplayDevicesW(string device,uint index,ref Device info,uint flags);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern bool EnumDisplaySettingsW(string device,int index,ref Mode mode);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int ChangeDisplaySettingsExW(string device,ref Mode mode,IntPtr window,uint flags,IntPtr data);
 [DllImport("user32.dll")] static extern int SetDisplayConfig(uint paths,IntPtr path,uint modes,IntPtr mode,uint flags);
 // Nombre del monitor virtual si tiene su propio sitio en el escritorio. Duplicado, comparte posicion con otro.
 static string Extended(){
  string name=null;int x=0,y=0;var others=new System.Collections.Generic.List<string>();
  var d=new Device{cb=Marshal.SizeOf(typeof(Device))};
  for(uint i=0;EnumDisplayDevicesW(null,i,ref d,0);i++,d.cb=Marshal.SizeOf(typeof(Device))){
   // 1: forma parte del escritorio. 8: copia interna de Windows.
   if((d.Flags&1)==0||(d.Flags&8)!=0)continue;
   var m=new Mode{Size=(ushort)Marshal.SizeOf(typeof(Mode))};
   if(!EnumDisplaySettingsW(d.Name,-1,ref m))continue;
   if((d.Id??"").IndexOf("MttVDD",StringComparison.OrdinalIgnoreCase)>=0){name=d.Name;x=m.X;y=m.Y;}else others.Add(m.X+","+m.Y);
  }
  return name==null||others.Contains(x+","+y)?null:name;
 }
 // Windows 11 lo estrena en Extender. Windows 10, en Duplicar: ahi no sirve como pantalla nueva. 0x84: aplicar Extender.
 static string Extend(){
  string name=null;
  for(int n=0;n<24&&(name=Extended())==null;n++){if(n==6||n==14)SetDisplayConfig(0,IntPtr.Zero,0,IntPtr.Zero,0x84);Thread.Sleep(500);}
  return name;
 }
 static bool FullHd(){
  string name=Extend();if(name==null)return false;
  var m=new Mode{Size=(ushort)Marshal.SizeOf(typeof(Mode))};
  if(EnumDisplaySettingsW(name,-1,ref m)){
   // Ancho, alto y frecuencia. La posicion no se toca. 1: guardar para la proxima vez.
   m.Width=1920;m.Height=1080;m.Hertz=60;m.Fields=0x80000|0x100000|0x400000;
   ChangeDisplaySettingsExW(name,ref m,IntPtr.Zero,1,IntPtr.Zero);
  }
  return true;
 }
 // Windows 10 rechaza sin avisar los controladores de pantalla con version 21 o mayor: queda instalado, pero sin monitor.
 // https://github.com/VirtualDrivers/Virtual-Display-Driver/issues/486
 static bool Windows10(){
  int build;return int.TryParse(Registry.GetValue(@"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Windows NT\CurrentVersion","CurrentBuildNumber",null) as string,out build)&&build<22000;
 }
 static void Run(string file,string args,string dir){
  using(var p=Process.Start(new ProcessStartInfo(file,args){WorkingDirectory=dir,UseShellExecute=false,CreateNoWindow=true})){
   p.WaitForExit();
   // 0xE0000243: en el aviso de Windows se ha elegido No instalar.
   if(p.ExitCode==unchecked((int)0xE0000243))throw new OperationCanceledException();
   if(p.ExitCode!=0&&p.ExitCode!=3010)throw new Exception(Path.GetFileName(file)+" ("+p.ExitCode+")");
  }
 }
 [STAThread] static int Main(){
  string title="Browscreen · "+T("Monitor virtual","Virtual monitor");
  string dir=null;
  try{
   string done=T("Listo. Elige Pantalla nueva en Browscreen.","Done. Choose New screen in Browscreen."),manual=T("Si no ves Pantalla nueva en Browscreen, selecciona Extender en Configuración de pantalla.","If you do not see New screen in Browscreen, choose Extend in Display settings.");
   if(Exists()){
    if(Extended()!=null){MessageBox.Show(T("El monitor virtual ya está instalado y activo. Se conserva sin cambios. Elige Pantalla nueva en Browscreen.","The virtual monitor is already installed and active. It will remain unchanged. Choose New screen in Browscreen."),title);return 0;}
    if(MessageBox.Show(T("El monitor virtual ya está instalado, pero no aparece como otra pantalla. ¿Activar Extender? La imagen puede parpadear.","The virtual monitor is already installed, but it is not showing as another screen. Turn on Extend? The screen may flicker."),title,MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes)return 1;
    MessageBox.Show(Extend()!=null?done:manual,title);return 0;
   }
   bool old=Windows10();string version=old?"24.12.24":"26.12.3";
   if(MessageBox.Show(T("¿Instalar Virtual Display Driver "+version+" para añadir un monitor? La imagen puede parpadear. El controlador seguirá instalado si desinstalas la aplicación.","Install Virtual Display Driver "+version+" to add a monitor? The screen may flicker. The driver will remain installed if you uninstall the app."),title,MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes)return 1;
   var acl=new DirectorySecurity();acl.SetAccessRuleProtection(true,false);
   foreach(string id in new[]{"S-1-5-32-544","S-1-5-18"})acl.AddAccessRule(new FileSystemAccessRule(new SecurityIdentifier(id),FileSystemRights.FullControl,InheritanceFlags.ContainerInherit|InheritanceFlags.ObjectInherit,PropagationFlags.None,AccessControlType.Allow));
   var tmp=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows),"Temp","Browscreen-"+Guid.NewGuid().ToString("N"));
   Directory.CreateDirectory(tmp,acl);dir=tmp;
   foreach(string name in new[]{"MttVDD.inf","MttVDD.cat","MttVDD.dll","nefconc.exe"}){
    using(var src=Assembly.GetExecutingAssembly().GetManifestResourceStream((old&&name!="nefconc.exe"?"win10.":"")+name))using(var dst=File.Create(Path.Combine(dir,name)))src.CopyTo(dst);
   }
   string pnputil=Path.Combine(Environment.SystemDirectory,"pnputil.exe");
   Run(pnputil,"/add-driver MttVDD.inf",dir);
   Run(Path.Combine(dir,"nefconc.exe"),@"--create-device-node --hardware-id Root\MttVDD --class-name Display --class-guid {4D36E968-E325-11CE-BFC1-08002BE10318} --no-duplicates",dir);
   Run(pnputil,"/add-driver MttVDD.inf /install",dir);
   if(!Exists())throw new Exception(T("No se detectó el dispositivo.","Device not detected."));
   MessageBox.Show(FullHd()?done:T("Instalado. ","Installed. ")+manual,title);return 0;
  }catch(OperationCanceledException){MessageBox.Show(T("No se ha instalado nada. El monitor virtual necesita que elijas Instalar en el aviso de Windows.","Nothing was installed. The virtual monitor needs you to choose Install in the Windows prompt."),title);return 1;
  }catch(Exception e){MessageBox.Show(T("No se completó la instalación. ","Installation did not finish. ")+e.Message+T(" Comprueba el Administrador de dispositivos."," Check Device Manager."),title);return 2;}
  finally{if(dir!=null)try{Directory.Delete(dir,true);}catch{}}
 }
}
