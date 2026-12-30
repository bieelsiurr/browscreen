plugins{id("com.android.application")}
android{
 namespace="app.browscreen.android"
 compileSdk=36
 defaultConfig{applicationId="app.browscreen.android.prototype";minSdk=26;targetSdk=36;versionCode=6;versionName="0.1.5"}
}
dependencies{
 implementation("io.github.webrtc-sdk:android:150.7871.10")
 testImplementation("junit:junit:4.13.2")
 testImplementation("org.json:json:20240303")
}
// El receptor es el mismo archivo que usa la app de Windows. No hay copia en este proyecto.
abstract class Receiver:DefaultTask(){
 @get:InputFiles abstract val from:ConfigurableFileCollection
 @get:OutputDirectory abstract val out:DirectoryProperty
 @TaskAction fun run(){from.forEach{it.copyTo(out.get().file(it.name).asFile,true)}}
}
val receiver=tasks.register<Receiver>("receiver"){from.from("../../windows/app/tv.html","../../windows/app/icon.png")}
// Un solo archivo con los avisos de todo lo que va en la APK. Se abre desde la pantalla de inicio.
abstract class Notices:DefaultTask(){
 @get:InputFiles abstract val from:ConfigurableFileCollection
 @get:OutputDirectory abstract val out:DirectoryProperty
 @TaskAction fun run(){out.get().file("avisos.txt").asFile.writeText(from.joinToString("\n\n"){"==== "+it.nameWithoutExtension+" ====\n\n"+it.readText()})}
}
val notices=tasks.register<Notices>("notices"){from.from("../../windows/licenses/Inter-OFL.txt","../../windows/licenses/Lucide.txt","../licenses/webrtc-sdk.txt","../licenses/Kotlin-Apache-2.0.txt","../licenses/WebRTC.txt")}
androidComponents{onVariants{v->v.sources.assets?.addGeneratedSourceDirectory(receiver){it.out};v.sources.assets?.addGeneratedSourceDirectory(notices){it.out}}}
