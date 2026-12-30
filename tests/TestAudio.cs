using System;
using System.IO;
using System.Threading;
class FakeOutput : IOutput {
 public string id {get;set;}
 public volatile bool muted;
 public int writes;public volatile bool dead;
 public bool Muted(){if(dead)throw new InvalidOperationException();return muted;}
 public void Mute(bool yes){muted=yes;writes++;}
}
class PausedReader : TextReader {
 int calls;
 public readonly ManualResetEvent blocked=new ManualResetEvent(false),resume=new ManualResetEvent(false);
 public override string ReadLine(){
  if(calls++==0)return "tv";
  blocked.Set();resume.WaitOne(3000);return null;
 }
}
class TestAudio {
 static void Check(bool ok){if(!ok)throw new Exception("Audio test failed");}
 static void Main(){
  var a=new FakeOutput{id="A"};var b=new FakeOutput{id="B",muted=true};
  var manager=new AudioManager();
  manager.Apply(true,()=>b);manager.Restore();Check(b.muted&&b.writes==0);
  manager.Apply(true,()=>a);manager.Apply(true,()=>a);Check(a.muted&&a.writes==1);
  b.muted=false;manager.Apply(true,()=>b);Check(!a.muted&&b.muted);
  manager.Apply(false,()=>b);Check(!b.muted);
  manager.Apply(true,()=>a);
  try{manager.Apply(true,()=>{throw new InvalidOperationException();});}catch(InvalidOperationException){}
  Check(!a.muted);
  manager.Run(new StringReader("tv"),()=>a,500);Check(!a.muted);
  var reader=new PausedReader();
  var thread=new Thread(()=>manager.Run(reader,()=>a,100));thread.Start();
  Check(reader.blocked.WaitOne(2000));Check(SpinWait.SpinUntil(()=>!a.muted,2000));
  reader.resume.Set();Check(thread.Join(2000));
  // Auriculares que se apagan en Solo receptor: se silencia la salida nueva y ellos recuperan el sonido al volver.
  var phones=new FakeOutput{id="H"};var box=new FakeOutput{id="S"};
  var m2=new AudioManager{Open=id=>{if(id!="H"||phones.dead)throw new InvalidOperationException();return phones;}};
  m2.Apply(true,()=>phones);Check(phones.muted);phones.dead=true;
  m2.Apply(true,()=>box);Check(box.muted);m2.Apply(true,()=>box);Check(box.writes==1);
  phones.dead=false;m2.Apply(true,()=>box);Check(!phones.muted&&box.muted);
  m2.Apply(false,()=>box);Check(!box.muted);
  // Vuelven como salida elegida: siguen en silencio y se recuperan al detener.
  m2.Apply(true,()=>phones);phones.dead=true;m2.Apply(true,()=>box);phones.dead=false;
  m2.Apply(true,()=>phones);Check(phones.muted&&!box.muted);m2.Apply(false,()=>phones);Check(!phones.muted);
  // Se apagan justo al detener.
  m2.Apply(true,()=>phones);phones.dead=true;m2.Apply(false,()=>box);phones.dead=false;m2.Apply(false,()=>box);Check(!phones.muted);
  // Windows conserva el identificador y el silencio, pero el objeto anterior ya no responde.
  var reconnected=new FakeOutput{id="H",muted=true};
  var m3=new AudioManager{Open=id=>reconnected};
  m3.Apply(true,()=>phones);phones.dead=true;
  m3.Run(new StringReader("tv"),()=>reconnected,500);
  Check(!reconnected.muted&&reconnected.writes==1);
  // Si el usuario ya tenía silencio, no nos pertenece aunque cambie el objeto.
  var quiet=new FakeOutput{id="H",muted=true};var stillQuiet=new FakeOutput{id="H",muted=true};
  m3.Apply(true,()=>quiet);m3.Run(new StringReader("tv"),()=>stillQuiet,500);
  Check(quiet.muted&&quiet.writes==0&&stillQuiet.muted&&stillQuiet.writes==0);
  // Se corta la comunicación antes de recibir otro aviso. Reabrir por identificador.
  var old=new FakeOutput{id="H"};
  m3.Apply(true,()=>old);old.dead=true;reconnected.muted=true;
  m3.Run(new StringReader(""),()=>reconnected,500);
  Check(!reconnected.muted&&reconnected.writes==2);
  Console.WriteLine("PASS: Bluetooth, prior mute, heartbeat, switching, unavailable output, EOF, watchdog");
 }
}
