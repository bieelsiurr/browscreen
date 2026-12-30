package app.browscreen.android

import java.util.Locale

/** Español o inglés, según el idioma del móvil. La misma regla que ui/lang.js en Windows. */
val lang get()=if(Locale.getDefault().language in setOf("es","ca","gl","eu"))"es" else "en"
fun t(es:String,en:String)=if(lang=="es")es else en
