using System;
using System.Collections;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net.NetworkInformation;
using System.Reflection;
// Cortafuegos de Windows. Comprobar no necesita permisos. Permitir pide administrador una sola vez.
//   Network.exe check IP   escribe: estado red. Estado: ok, missing, blocked, strict o managed. Red: private, public o domain
//   Network.exe allow IP   0 hecho, 1 cancelado, 2 fallo
// Solo actua sobre el Browscreen.exe de su misma instalacion. No acepta otra ruta.
class Rule {
 public string App="",Service="",Ports="*",From="*",Name="";
 public bool Allow,Enabled=true;
 public int Protocol=256,Profiles=int.MaxValue;
}
static class Firewall {
 public const string Name="Browscreen";
 public static bool Same(string a,string b){
  try{return string.Equals(Path.GetFullPath(Environment.ExpandEnvironmentVariables(a)),Path.GetFullPath(b),StringComparison.OrdinalIgnoreCase);}catch{return false;}
 }
 static bool Local(string from){return from.Split(',').Any(x=>x.Trim()=="*"||x.Trim().Equals("LocalSubnet",StringComparison.OrdinalIgnoreCase));}
 static bool Any(string ports){return string.IsNullOrEmpty(ports)||ports=="*";}
 // En Windows, un bloqueo gana siempre a un permiso. Solo cuenta TCP: sin el no se abre la pagina.
 public static string Decide(IEnumerable<Rule> rules,string app,int profile,bool enabled,bool strict,bool open){
  if(!enabled)return "ok";
  if(strict)return "strict";
  var own=rules.Where(r=>r.Enabled&&(r.Profiles&profile)!=0&&(r.Protocol==6||r.Protocol==256)&&Any(r.Service)&&Same(r.App,app)).ToList();
  if(own.Any(r=>!r.Allow))return "blocked";
  return open||own.Any(r=>r.Allow&&Any(r.Ports)&&Local(r.From))?"ok":"missing";
 }
}
class Network {
 static dynamic Create(string id){return Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid(id)));}
 static string App(){return Path.GetFullPath(Path.Combine(Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location),"..","Browscreen.exe"));}
 // Perfil de la red elegida. Con una VPN activa hay varias redes y cada una puede tener el suyo.
 static int Profile(string ip,int current){
  try{
   string id=NetworkInterface.GetAllNetworkInterfaces().First(n=>n.GetIPProperties().UnicastAddresses.Any(a=>a.Address.ToString()==ip)).Id;
   dynamic manager=Create("DCB00C01-570F-4A9B-8D69-199FDBA5723B");
   foreach(dynamic c in (IEnumerable)manager.GetNetworkConnections()){
    if(new Guid(id)!=(Guid)c.GetAdapterId())continue;
    int kind=(int)c.GetNetwork().GetCategory();
    return kind==2?1:kind==1?2:4;
   }
  }catch{}
  // Una red sin identificar es publica para Windows.
  return current==1||current==2?current:4;
 }
 static List<Rule> Read(dynamic policy){
  var list=new List<Rule>();
  foreach(dynamic r in (IEnumerable)policy.Rules){
   try{
    if((int)r.Direction!=1)continue;
    list.Add(new Rule{Name=(string)r.Name??"",App=(string)r.ApplicationName??"",Service=(string)r.serviceName??"",Allow=(int)r.Action==1,Enabled=(bool)r.Enabled,Protocol=(int)r.Protocol,Profiles=(int)r.Profiles,Ports=(string)r.LocalPorts??"*",From=(string)r.RemoteAddresses??"*"});
   }catch{}
  }
  return list;
 }
 static string Check(string ip,out int profile){
  dynamic policy=Create("E2B3C97F-6AE1-41AC-817A-F6F92166D7DD");
  int p=profile=Profile(ip,(int)policy.CurrentProfileTypes);
  return Firewall.Decide(Read(policy),App(),p,(bool)policy.FirewallEnabled[p],(bool)policy.BlockAllInboundTraffic[p],(int)policy.DefaultInboundAction[p]==1);
 }
 static int Apply(string ip){
  string app=App();if(!File.Exists(app))return 2;
  dynamic policy=Create("E2B3C97F-6AE1-41AC-817A-F6F92166D7DD");
  int profile=Profile(ip,(int)policy.CurrentProfileTypes);
  // Quita solo las reglas de entrada de esta copia: los bloqueos que deja el aviso de Windows y un permiso anterior.
  // El borrado va por nombre, asi que se renombran antes para no llevarse las de otro programa.
  foreach(dynamic r in (IEnumerable)policy.Rules){
   bool mine=false;try{mine=(int)r.Direction==1&&Firewall.Same((string)r.ApplicationName??"",app);}catch{}
   if(!mine)continue;
   string name="Browscreen-"+Guid.NewGuid().ToString("N");
   r.Name=name;policy.Rules.Remove(name);
  }
  dynamic rule=Create("2C5BC43E-3369-4C33-AB0C-BE9469677AF4");
  rule.Name=Firewall.Name;rule.Description="Browscreen: otras pantallas de tu red local. Local network screens only.";
  rule.ApplicationName=app;rule.Direction=1;rule.Action=1;rule.Protocol=256;rule.RemoteAddresses="LocalSubnet";
  // Privada siempre. Publica solo si lo es la red elegida, y el panel lo avisa antes.
  rule.Profiles=2|profile;rule.EdgeTraversal=false;rule.Enabled=true;
  policy.Rules.Add(rule);
  return Check(ip,out profile)=="ok"?0:2;
 }
 static int Main(string[] args){
  try{
   if(args.Length!=2)return 2;
   System.Net.IPAddress address;if(!System.Net.IPAddress.TryParse(args[1],out address))return 2;
   string ip=address.ToString();
   if(args[0]=="check"){int profile;string state=Check(ip,out profile);Console.WriteLine(state+" "+(profile==1?"domain":profile==2?"private":"public"));return 0;}
   if(args[0]=="apply")return Apply(ip);
   if(args[0]!="allow")return 2;
   using(var p=Process.Start(new ProcessStartInfo(Assembly.GetExecutingAssembly().Location,"apply "+ip){UseShellExecute=true,Verb="runas",WindowStyle=ProcessWindowStyle.Hidden})){p.WaitForExit();return p.ExitCode;}
  }catch(Win32Exception e){return e.NativeErrorCode==1223?1:2;
  }catch{return 2;}
 }
}
