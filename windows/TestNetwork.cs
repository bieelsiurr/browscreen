using System;
// Decision del cortafuegos con reglas inventadas. No lee ni cambia las del equipo.
static class TestNetwork {
 const string App=@"C:\Users\Ana\AppData\Local\Programs\Browscreen\Browscreen.exe";
 static void Is(string expected,string why,int profile,bool on,bool strict,bool open,params Rule[] rules){
  string got=Firewall.Decide(rules,App,profile,on,strict,open);
  if(got!=expected)throw new Exception(why+": "+got);
 }
 static Rule R(bool allow,int profiles){return new Rule{App=App.ToLower(),Allow=allow,Profiles=profiles};}
 static int Main(){
  try{
   Is("missing","sin reglas",2,true,false,false);
   Is("ok","cortafuegos apagado",2,false,false,false);
   Is("strict","bloquea todo",2,true,true,false,R(true,2));
   Is("ok","entrada abierta",2,true,false,true);
   Is("ok","permiso privado",2,true,false,false,R(true,2));
   Is("missing","permiso privado en red publica",4,true,false,false,R(true,2));
   Is("ok","permiso en las dos",4,true,false,false,R(true,6));
   Is("blocked","el bloqueo gana",2,true,false,false,R(true,2),R(false,2));
   Is("ok","bloqueo en otro perfil",2,true,false,false,R(true,2),R(false,4));
   var off=R(true,2);off.Enabled=false;Is("missing","regla apagada",2,true,false,false,off);
   var udp=R(true,2);udp.Protocol=17;Is("missing","solo UDP",2,true,false,false,udp);
   var noudp=R(false,2);noudp.Protocol=17;Is("ok","bloqueo UDP no cierra la pagina",2,true,false,false,R(true,2),noudp);
   var port=R(true,2);port.Ports="443";Is("missing","solo otro puerto",2,true,false,false,port);
   var far=R(true,2);far.From="8.8.8.8";Is("missing","solo otra direccion",2,true,false,false,far);
   var near=R(true,2);near.From="LocalSubnet";Is("ok","red local",2,true,false,false,near);
   var other=R(true,2);other.App=@"C:\otro\Browscreen.exe";Is("missing","otra copia",2,true,false,false,other);
   Console.WriteLine("PASS: cortafuegos, 16 casos");return 0;
  }catch(Exception e){Console.WriteLine("FALLO "+e.Message);return 1;}
 }
}
