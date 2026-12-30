import type { Kind } from "@/features/toys/show";
import type { Tone } from "@/components/PageShell";
import type { Locale } from "@/i18n/config";
import type { GuideId } from "@/i18n/languagePath";

type Text = { title: string; search: string; description: string; intro: string; line: string; steps: [string, string][]; sections: { title: string; text: string[] }[]; faq: { q: string; a: string }[] };
type Guide = { toy: Kind; tone: Tone; related: Id[] } & Record<Locale, Text>;
type Id = Exclude<GuideId, "hub">;
export const helpTopic: Record<Id, string> = {
  miracast: "no-abre", compare: "tirones", third: "monitor-virtual",
  connection: "no-abre", delay: "sonido", monitor: "monitor-virtual",
  tv: "mando", tablet: "no-abre", laptop: "monitor-virtual", wireless: "tirones",
  extend: "monitor-virtual", phone: "no-abre", sound: "sonido",
};

/** Última revisión de los textos. Cámbiala al editarlos: va al sitemap. */
export const reviewed = "2026-12-27";
export const guideIds: Id[] = ["compare", "tv", "tablet", "phone", "laptop", "third", "wireless", "extend", "miracast", "sound", "connection", "delay", "monitor"];

export const common = {
  es: { hub: "Guías", hubSearch: "Guías para añadir una pantalla a tu PC", hubText: "Aprende a usar tu tele, tablet o móvil como segunda pantalla de Windows. Sigue los pasos para conectar, extender el escritorio y ajustar el sonido.", hubLine: "¿Por cuál empezamos?", steps: "Cómo hacerlo", faq: "Preguntas frecuentes", related: "Sigue por aquí", home: "Inicio", all: "Todas las guías", start: "Empieza con lo que ya tienes", startText: "Browscreen va en el PC con Windows. En la otra pantalla solo abres el navegador." },
  en: { hub: "Guides", hubSearch: "Guides to add a screen to your PC", hubText: "Use your TV, tablet or phone as a second screen for Windows. Follow the steps to connect, extend your desktop and get audio in sync.", hubLine: "Which one first?", steps: "How to do it", faq: "Common questions", related: "Keep reading", home: "Home", all: "All the guides", start: "Start with what you already have", startText: "Browscreen runs on your Windows PC. On the other screen you only open the browser." },
} satisfies Record<Locale, Record<string, string>>;

export const guides: Record<Id, Guide> = {
  miracast: {
    toy: "tv", tone: "red", related: ["compare", "tv", "wireless"],
    es: {
      title: "Miracast no funciona o tu PC no lo admite", search: "Miracast no funciona: qué comprobar",
      description: "Averigua si falla el PC, la wifi o la tele cuando Windows dice que no admite Miracast, y cómo usar la tele de pantalla aunque no lo tenga.",
      intro: "Miracast necesita que se entiendan tres piezas: la gráfica, la wifi del PC y la tele. Si una no lo admite, no hay ajuste que lo arregle, pero sí otra forma de llegar.", line: "No eres tú, es Miracast.",
      steps: [["Pregunta a Windows", "Abre Terminal y escribe netsh wlan show drivers. Casi al final, una línea dice si admite pantalla inalámbrica y cuál de los dos controladores falla: el de gráficos o el de wifi."], ["Actualiza ese controlador", "Bájalo de la web del fabricante del PC o de la gráfica. Reinicia y repite la consulta. Si el equipo no tiene wifi, la respuesta no va a cambiar."], ["Prueba por el navegador", "Si sigue sin admitirlo, comprueba si la tele tiene navegador. Con eso basta para recibir la pantalla por la red de casa."]],
      sections: [
        { title: "Si el PC lo admite y la tele no aparece", text: ["En la tele, busca una opción llamada Screen Mirroring, Duplicar pantalla o parecida, y déjala abierta. Muchos modelos solo se dejan ver mientras está en marcha.", "En Windows, pulsa la tecla de Windows y K para volver a buscar. Una VPN o una wifi forzada a una sola banda también puede estorbar."] },
        { title: "Por qué el navegador llega donde Miracast no", text: ["Miracast depende de la gráfica y de la wifi del PC. Browscreen envía la pantalla por la red local, así que el PC puede ir por cable y la tele, por wifi.", "En la tele solo hace falta un navegador que pueda recibir vídeo. Que vaya bien depende de su modelo: pruébalo antes de contar con ello."] },
        { title: "Cuándo quedarte con Miracast", text: ["Si tu PC y tu tele lo admiten y va fluido, ya lo tienes en Windows y no necesitas instalar nada."] },
      ],
      faq: [{ q: "¿Puedo añadir Miracast a un PC que no lo tiene?", a: "A veces, con un adaptador wifi y controladores que lo admitan. Compruébalo en la ficha del adaptador antes de comprarlo." }, { q: "¿Browscreen usa Miracast?", a: "No. Usa la red local y el navegador de la otra pantalla." }],
    },
    en: {
      title: "Miracast is not working or your PC does not support it", search: "Miracast not working: what to check",
      description: "Find out whether the PC, the Wi-Fi or the TV is to blame when Windows says it does not support Miracast, and how to use your TV as a screen without it.",
      intro: "Miracast needs three parts to agree: the graphics card, the PC's Wi-Fi and the TV. If one does not support it, no setting will fix that, but there is another way to get there.", line: "It's not you, it's Miracast.",
      steps: [["Ask Windows", "Open Terminal and type netsh wlan show drivers. Near the end, a line says whether wireless display is supported and which driver falls short: graphics or Wi-Fi."], ["Update that driver", "Get it from the PC or graphics card maker. Restart and run the check again. If the PC has no Wi-Fi, the answer will not change."], ["Try the browser", "If it still says no, check whether the TV has a browser. That is enough to receive your screen over the home network."]],
      sections: [
        { title: "If the PC supports it but the TV does not show up", text: ["On the TV, look for an option called Screen Mirroring or similar and leave it open. Many models can only be found while it is running.", "On Windows, press the Windows key and K to search again. A VPN, or Wi-Fi forced to a single band, can also get in the way."] },
        { title: "Why the browser gets where Miracast cannot", text: ["Miracast depends on the PC's graphics card and Wi-Fi. Browscreen sends the screen over the local network, so the PC can be wired while the TV is on Wi-Fi.", "The TV only needs a browser that can receive video. How well it runs depends on the model, so try it before relying on it."] },
        { title: "When to stay with Miracast", text: ["If your PC and TV both support it and it runs smoothly, it is already part of Windows and there is nothing to install."] },
      ],
      faq: [{ q: "Can I add Miracast to a PC that lacks it?", a: "Sometimes, with a Wi-Fi adapter whose drivers support it. Check the adapter's specifications before buying." }, { q: "Does Browscreen use Miracast?", a: "No. It uses your local network and the browser on the other screen." }],
    },
  },
  compare: {
    toy: "tv", tone: "green", related: ["tv", "miracast", "sound"],
    es: {
      title: "HDMI, Miracast, Chromecast o navegador: cuál te conviene", search: "HDMI, Miracast o Chromecast: cuál elegir",
      description: "Cuatro formas de llevar la pantalla del PC a la tele, con lo que necesita cada una, para qué va mejor y en qué falla. Elige sin comprar nada de más.",
      intro: "No hay una mejor para todo. Depende de lo lejos que esté la tele, de lo que ya tengas en casa y de si vas a jugar o a tener algo a la vista.", line: "Elige, que yo me adapto.",
      steps: [["¿Está cerca y vas a jugar?", "Cable HDMI. No depende de la red y es lo que menos retraso tiene. Necesitas una salida de vídeo libre y un cable que llegue."], ["¿Tu PC y tu tele admiten Miracast?", "Ya viene con Windows. Pulsa la tecla de Windows y K, elige la tele y decide si duplicas o extiendes."], ["¿Lejos, sin salidas o sin Miracast?", "Usa el navegador de la tele con Browscreen. Se instala en el PC y va por la red de casa."]],
      sections: [
        { title: "Cable HDMI", text: ["A favor: imagen estable, sonido y casi nada de retraso.", "En contra: la distancia, el cable a la vista y las salidas del equipo. Muchos portátiles solo tienen una."] },
        { title: "Miracast", text: ["A favor: viene con Windows y puede extender el escritorio.", "En contra: tienen que admitirlo la gráfica, la wifi del PC y la tele. Si el PC no tiene wifi, normalmente no es una opción."] },
        { title: "Chromecast o Google Cast", text: ["A favor: desde Chrome puedes enviar una pestaña o la pantalla entera a una tele compatible.", "En contra: hace falta un Chromecast o una tele con Google Cast en la misma wifi. Según la ayuda de Google, al enviar la pantalla entera el sonido puede quedarse en el PC."] },
        { title: "Navegador, con Browscreen", text: ["A favor: la otra pantalla no instala nada y puede ser una tele, una tablet, un móvil u otro PC. Duplica o extiende, y eliges dónde suena.", "En contra: depende de tu red y del navegador de la tele, tiene más retraso que un cable y envía a una sola pantalla a la vez."] },
      ],
      faq: [{ q: "¿Cuál es mejor para ver vídeo?", a: "El cable, si llega. Sin él, cualquiera de las otras puede servir. Algunas plataformas protegen sus vídeos y pueden verse en negro al enviar la pantalla." }, { q: "¿Y para trabajar?", a: "Cualquiera que permita extender el escritorio: HDMI, Miracast o Browscreen. El retraso se nota menos con documentos que con juegos." }],
    },
    en: {
      title: "HDMI, Miracast, Chromecast or a browser: which one suits you", search: "HDMI vs Miracast vs Chromecast",
      description: "Four ways to put your PC screen on the TV: what each one needs, what it does best and where it falls short. Choose without buying anything you do not need.",
      intro: "None of them is best at everything. It depends on how far away the TV is, what you already own and whether you want to play games or keep something in view.", line: "You choose, I'll adapt.",
      steps: [["Is it close and are you gaming?", "HDMI cable. It does not depend on the network and has the least delay. You need a free video output and a cable that reaches."], ["Do your PC and TV support Miracast?", "It is already part of Windows. Press the Windows key and K, pick the TV and choose to duplicate or extend."], ["Far away, no outputs or no Miracast?", "Use the TV browser with Browscreen. It installs on the PC and runs over your home network."]],
      sections: [
        { title: "HDMI cable", text: ["For: a steady picture, sound and hardly any delay.", "Against: distance, a visible cable and the outputs on your computer. Many laptops only have one."] },
        { title: "Miracast", text: ["For: it comes with Windows and can extend your desktop.", "Against: the graphics card, the PC's Wi-Fi and the TV must all support it. If the PC has no Wi-Fi, it is usually not an option."] },
        { title: "Chromecast or Google Cast", text: ["For: from Chrome you can send a tab or your whole screen to a compatible TV.", "Against: you need a Chromecast or a TV with Google Cast on the same Wi-Fi. According to Google's help pages, sound may stay on the PC when you cast the whole screen."] },
        { title: "A browser, with Browscreen", text: ["For: nothing to install on the other screen, which can be a TV, tablet, phone or another PC. It duplicates or extends, and you choose where sound plays.", "Against: it depends on your network and the TV browser, has more delay than a cable and sends to one screen at a time."] },
      ],
      faq: [{ q: "Which is best for video?", a: "The cable, if it reaches. Without it, any of the others can do. Some platforms protect their videos, which may show as black when you send your screen." }, { q: "And for work?", a: "Any that can extend the desktop: HDMI, Miracast or Browscreen. Delay is less noticeable with documents than with games." }],
    },
  },
  third: {
    toy: "tablet", tone: "blue", related: ["laptop", "tablet", "extend"],
    es: {
      title: "Añade un tercer monitor a tu portátil", search: "Añadir un tercer monitor a un portátil",
      description: "Tu portátil, un monitor por cable y una tele o tablet por la red: tres pantallas en Windows aunque te hayas quedado sin salidas de vídeo.",
      intro: "Muchos portátiles tienen una sola salida de vídeo. La tercera pantalla puede llegar por la red y ser algo que ya tienes.", line: "¿Hay sitio para una más?",
      steps: [["Deja la primera por cable", "Conecta tu monitor como siempre. Es la mejor pantalla para lo que más usas."], ["Crea otra pantalla", "En Browscreen, elige Pantalla nueva y abre la dirección en la tele o la tablet. Windows la tratará como un monitor más."], ["Colócalas como en la mesa", "En Configuración, Sistema, Pantalla, mueve los rectángulos hasta que coincidan con el sitio de cada una."]],
      sections: [
        { title: "Qué poner en cada una", text: ["En el monitor grande, el trabajo. En la del portátil, el correo o la llamada. En la tercera, lo que solo miras: documentación, chat, un panel o la música."] },
        { title: "Cuando se han acabado las salidas", text: ["La pantalla nueva es virtual. No ocupa un puerto del portátil ni necesita una base de conexiones, solo que las dos partes estén en la misma red.", "Browscreen envía a una pantalla a la vez, así que suma una a las que ya tengas por cable."] },
        { title: "Si el portátil va justo", text: ["Preparar el vídeo también da trabajo al equipo. Si se calienta o pierde fluidez, baja la resolución o los fotogramas en Personalizar."] },
      ],
      faq: [{ q: "¿Necesito una base USB-C?", a: "Para esta tercera pantalla, no. Una base puede venir mejor si quieres varias por cable y con el mínimo retraso." }, { q: "¿Puedo cerrar la tapa del portátil?", a: "Depende de cómo tengas la energía en Windows. Si se suspende al cerrarla, la transmisión se detiene." }],
    },
    en: {
      title: "Add a third monitor to your laptop", search: "Add a third monitor to a laptop",
      description: "Your laptop, a wired monitor and a TV or tablet over the network: three screens on Windows even when you have run out of video outputs.",
      intro: "Many laptops have a single video output. The third screen can arrive over the network and be something you already own.", line: "Room for one more?",
      steps: [["Keep the first one wired", "Connect your monitor as usual. It is the best screen for what you use most."], ["Create another screen", "In Browscreen, choose New screen and open the address on the TV or tablet. Windows will treat it as one more monitor."], ["Arrange them like your desk", "In Settings, System, Display, move the rectangles until they match where each screen sits."]],
      sections: [
        { title: "What to put on each one", text: ["Work goes on the large monitor. Email or a call on the laptop. On the third, things you only look at: documentation, chat, a dashboard or music."] },
        { title: "When you have run out of outputs", text: ["The new screen is virtual. It does not use a port on the laptop or need a dock. Both sides just have to be on the same network.", "Browscreen sends to one screen at a time, so it adds one to those you already have wired."] },
        { title: "If the laptop is struggling", text: ["Preparing the video is work for the computer too. If it heats up or stutters, lower the resolution or frame rate under Customise."] },
      ],
      faq: [{ q: "Do I need a USB-C dock?", a: "Not for this third screen. A dock may suit you better if you want several wired monitors with the least delay." }, { q: "Can I close the laptop lid?", a: "It depends on your Windows power settings. If the laptop sleeps when you close it, sharing stops." }],
    },
  },
  connection: {
    toy: "tv", tone: "violet", related: ["tv", "miracast"],
    es: {
      title: "La tele no abre la página del PC", search: "La tele no abre la página de Browscreen",
      description: "Comprueba la dirección del panel, el puerto y la red de la tele. Una prueba con el móvil te ayuda a localizar dónde se corta la conexión.",
      intro: "Si todavía no ves el teclado del PIN, empieza por la dirección. No hace falta cambiar la calidad del vídeo.", line: "¿Me llega la señal?",
      steps: [["Mira el panel", "Inicia Compartir y deja el panel abierto. Usa la dirección actual, aunque ayer funcionara un favorito."], ["Escribe la dirección", "En la barra del navegador de la tele, incluye http:// y el número tras los dos puntos. Evita el cuadro de búsqueda."], ["Prueba con el móvil", "Conéctalo a la misma wifi que la tele y abre esa dirección. Basta con llegar al teclado, sin introducir el PIN."]],
      sections: [{ title: "Si el móvil llega al teclado", text: ["Revisa la red de la tele y vuelve a escribir la dirección. Si sale un aviso de navegador incompatible, comprueba si hay una actualización para la tele."] }, { title: "Si ninguno llega", text: ["Evita la wifi de invitados. En Ajustes de Browscreen, comprueba que Red usa el adaptador conectado al router. Desde la versión 0.4.31, si el puerto estaba ocupado, Browscreen lo cambia. Comprueba el número final de la dirección y actualiza el favorito."] }],
      faq: [{ q: "¿Y si ya veo el teclado?", a: "La página ha cargado. Usa el PIN actual y acepta la solicitud en el PC si reconoces la pantalla." }],
    },
    en: {
      title: "The PC page won’t open on my TV", search: "Browscreen won’t load on my TV",
      description: "Check the address, port and network on your TV. A quick test on your phone helps narrow down why the Browscreen page won’t load.",
      intro: "If the PIN keypad hasn’t appeared yet, start with the address. Video quality settings can wait.", line: "Can you reach me?",
      steps: [["Check the panel", "Start sharing and keep the panel open. Use the current address even if a bookmark worked yesterday."], ["Enter the address", "Use the address bar in the TV browser, including http:// and the number after the colon. Skip the search box."], ["Try your phone", "Connect it to the same Wi-Fi as the TV and open that address. Stop at the keypad without entering a PIN."]],
      sections: [{ title: "If the phone shows the keypad", text: ["Check the TV network and type the address again. If the browser reports that it’s incompatible, check for a TV update."] }, { title: "If neither device gets there", text: ["Avoid guest Wi-Fi. Under Network in Browscreen settings, select the adapter connected to your router. Starting with version 0.4.31, Browscreen changes the port if it was in use. Check the number at the end of the address and update your bookmark."] }],
      faq: [{ q: "What if I see the keypad?", a: "The page has loaded. Enter the current PIN and approve the request on the PC if you recognise the screen." }],
    },
  },
  delay: {
    toy: "tv", tone: "green", related: ["sound", "wireless"],
    es: {
      title: "El sonido de la tele llega tarde", search: "Cómo ajustar el retardo de sonido en la tele",
      description: "Distingue el eco entre el PC y la tele del retraso respecto a la imagen. Prueba los modos de sonido y ajusta el retardo en Browscreen.",
      intro: "Reproduce una escena con diálogo. Una frase corta basta para distinguir dos voces de una voz fuera de tiempo.", line: "¿Oyes dos voces?",
      steps: [["Aísla la tele", "Elige Solo receptor. Si no oyes nada, activa el sonido desde la tele con OK o con el puntero."], ["Compara con la imagen", "Mira los labios. Si coinciden con la voz y el eco vuelve al elegir Ambos, estás oyendo dos altavoces a destiempo."], ["Ajusta en Ambos", "Empieza con Automático. Si la tele se adelanta, aumenta el retardo en pasos pequeños y repite la misma frase."]],
      sections: [{ title: "Si la voz ya llega tarde", text: ["Añadir más retardo a la tele empeora el desfase. Vuelve a Automático y compara de nuevo con Solo receptor. Si la imagen también se para, prueba a bajar a 720p o 30 fps."] }],
      faq: [{ q: "¿Necesito que suenen los dos?", a: "No. Si solo escuchas desde el sofá, deja Solo receptor para evitar el eco entre habitaciones." }],
    },
    en: {
      title: "TV audio is out of sync", search: "How to adjust TV audio delay in Browscreen",
      description: "Tell speaker echo apart from lip sync issues. Compare the sound modes on your PC and TV and adjust the delay in Browscreen.",
      intro: "Play a scene with dialogue. A short line is enough to tell a doubled voice from a late one.", line: "Do you hear me twice?",
      steps: [["Isolate the TV", "Select receiver only. If it’s silent, enable audio on the TV with OK or the pointer."], ["Compare lips and voice", "If they match and the echo returns when you select Both, the two speakers are out of sync."], ["Adjust in Both", "Start with Automatic. If the TV plays first, increase the delay in small steps and replay the same line."]],
      sections: [{ title: "If the voice is already late", text: ["Adding delay to the TV makes it worse. Switch back to Automatic and compare with receiver only. If video also stutters, try 720p or 30 fps."] }],
      faq: [{ q: "Do I need both speakers?", a: "No. If you’re listening from the sofa, use receiver only to avoid echo between rooms." }],
    },
  },
  monitor: {
    toy: "pc", tone: "blue", related: ["extend", "laptop"],
    es: {
      title: "Windows no detecta la pantalla nueva", search: "Windows no detecta el monitor virtual",
      description: "Comprueba el monitor virtual de Browscreen, el modo Extender y la posición de las pantallas si Windows solo muestra un escritorio.",
      intro: "Abrir el navegador en la tele permite recibir imagen. Para tener más escritorio, Windows necesita otra pantalla.", line: "¿Dónde pongo la ventana?",
      steps: [["Revisa el panel", "Detén la transmisión. Si aparece Instalar monitor virtual para extender, aún falta ese paso. Requiere permiso de administrador."], ["Elige Pantalla nueva", "Abre Configuración de Windows, Sistema, Pantalla. Usa Identificar para distinguir el monitor principal."], ["Comprueba Extender", "Con dos pantallas visibles, elige Extender y coloca los rectángulos como están en tu mesa. Vuelve a compartir y arrastra una ventana por ese borde."]],
      sections: [{ title: "Si solo aparece un rectángulo", text: ["Si el panel ya ofrece Pantalla nueva y Windows sigue mostrando un solo monitor, apunta el aviso exacto del panel y la versión de Windows para soporte. Mientras tanto puedes compartir una pantalla existente."] }],
      faq: [{ q: "¿Tengo que instalar el monitor para duplicar?", a: "No. Selecciona la pantalla que quieres enseñar y confirma antes de compartirla." }],
    },
    en: {
      title: "Windows can’t find the new display", search: "Windows can’t find the virtual monitor",
      description: "Check the Browscreen virtual monitor, Extend mode and screen arrangement if Windows only shows one desktop on your PC.",
      intro: "Opening the TV browser lets it receive video. For extra desktop space, Windows needs a second display.", line: "Where does this window go?",
      steps: [["Check the panel", "Stop sharing. If you see Install a virtual monitor to extend, that step is still pending. It requires administrator approval."], ["Select New screen", "Open Settings, System, Display in Windows. Use Identify to locate your main display."], ["Check Extend", "Once two displays appear, choose Extend and arrange the rectangles to match your desk. Share again and drag a window across that edge."]],
      sections: [{ title: "If you only see one rectangle", text: ["If the panel offers New screen but Windows still shows one monitor, note the exact panel message and your Windows version for support. You can share an existing screen in the meantime."] }],
      faq: [{ q: "Do I need a virtual monitor to mirror?", a: "No. Select the screen you want to show and confirm before sharing it." }],
    },
  },
  tv: {
    toy: "tv", tone: "violet", related: ["wireless", "extend", "sound"],
    es: {
      title: "Usa la tele como segundo monitor del PC", search: "Tele como segundo monitor del PC sin cables", description: "Convierte tu Smart TV en otra pantalla de tu PC con Windows desde su navegador, sin cable HDMI y sin instalar nada en la tele.",
      intro: "Si tu tele tiene navegador, puede ser otra pantalla de tu PC. Sin cable y sin instalar nada en ella.", line: "Llevo años esperando esto.",
      steps: [["Prepara el PC", "Abre Browscreen y elige Pantalla nueva para ganar espacio, o una pantalla que ya tengas para duplicarla."], ["Abre el navegador de la tele", "Escribe la dirección que ves en el PC, con el número del final, y pon el PIN de seis cifras con el mando."], ["Acepta en el PC", "Browscreen te avisa de que una pantalla quiere entrar. Al aceptarla, aparece la imagen."]],
      sections: [
        { title: "Qué necesita la tele", text: ["Un navegador y estar en la misma red local que el PC, por cable o por wifi. No hace falta una cuenta ni que la red tenga internet.", "Que funcione depende del modelo y de su navegador. La forma más rápida de saberlo es probar: si la página abre y ves el teclado del PIN, vas por buen camino."] },
        { title: "Para qué viene bien", text: ["Para tener a la vista algo que consultas: documentación, una emisión, un panel o una presentación mientras tus notas siguen en el PC.", "También para ver vídeo. Algunas plataformas protegen el suyo y puede salir en negro."] },
        { title: "¿Y con un cable HDMI?", text: ["Si la tele está junto al PC, el cable siempre tendrá menos retardo. Para juegos rápidos es la mejor opción.", "Browscreen tiene sentido cuando la tele está lejos, no quedan salidas de vídeo o no quieres un cable cruzando el salón."] },
      ],
      faq: [{ q: "¿Tengo que instalar una aplicación en la tele?", a: "No. Solo se instala en el PC. En la tele abres una dirección en el navegador." }, { q: "¿Se oye el sonido en la tele?", a: "Sí. Puedes elegir que suene en el PC, en la tele o en los dos." }, { q: "La página no abre en la tele, ¿qué miro?", a: "Que los dos estén en la misma red y no en la de invitados, y que la dirección empiece por http:// y lleve el número del final." }],
    },
    en: {
      title: "Use your TV as a second monitor for your PC", search: "Use your TV as a second monitor without cables", description: "Turn your smart TV into another screen for your Windows PC through its browser, with no HDMI cable and nothing to install on the TV.",
      intro: "If your TV has a browser, it can be another screen for your PC. No cable and nothing to install on it.", line: "I have waited years for this.",
      steps: [["Get the PC ready", "Open Browscreen and choose New screen to gain space, or a screen you already have to duplicate it."], ["Open the browser on the TV", "Type the address shown on the PC, including the number at the end, and enter the six-digit PIN with the remote."], ["Accept on the PC", "Browscreen tells you that a screen wants to join. Once you accept, the picture appears."]],
      sections: [
        { title: "What the TV needs", text: ["A browser and the same local network as the PC, wired or over Wi-Fi. You need no account, and the network does not need internet.", "Whether it works depends on the model and its browser. The quickest way to find out is to try: if the page opens and you see the PIN keypad, you are on the right track."] },
        { title: "What it is good for", text: ["Keeping something in sight: documentation, a stream, a dashboard or a presentation while your notes stay on the PC.", "It works for video too. Some platforms protect theirs, and it may show as black."] },
        { title: "What about an HDMI cable?", text: ["If the TV is next to the PC, a cable will always have less delay. For fast games it is the best choice.", "Browscreen makes sense when the TV is far away, you have no video outputs left or you do not want a cable across the living room."] },
      ],
      faq: [{ q: "Do I need to install an app on the TV?", a: "No. You only install it on the PC. On the TV you open an address in the browser." }, { q: "Does the sound play on the TV?", a: "Yes. You can choose the PC, the TV or both." }, { q: "The page does not open on the TV. What should I check?", a: "That both are on the same network and not the guest one, and that the address starts with http:// and includes the number at the end." }],
    },
  },
  tablet: {
    toy: "tablet", tone: "red", related: ["phone", "extend", "wireless"],
    es: {
      title: "Usa la tablet como segundo monitor", search: "Usar una tablet como segundo monitor en Windows", description: "Pon tu tablet junto al teclado y úsala como otra pantalla de tu PC con Windows. Se conecta por wifi desde el navegador, sin instalar una app en ella.",
      intro: "Esa tablet que está en un cajón puede sujetarte los apuntes, el chat o la música junto al teclado.", line: "¿Me sacas del cajón?",
      steps: [["Prepara el PC", "En Browscreen elige Pantalla nueva. Windows la tratará como otro monitor y podrás llevar ventanas a ella."], ["Escanea el código QR", "Hazlo con la cámara de la tablet y se abrirá la dirección en su navegador. Después pon el PIN."], ["Acepta y colócala", "Acepta la conexión en el PC y, en las pantallas de Windows, sitúa la nueva en el lado en el que está la tablet."]],
      sections: [
        { title: "Qué poner en ella", text: ["Lo que miras a menudo y tocas poco: apuntes, un PDF, el chat de una emisión, la lista de reproducción o el correo.", "La tablet enseña la imagen, pero no controla el PC. Sigues usando el ratón y el teclado de siempre."] },
        { title: "Trucos para que esté cómoda", text: ["Ponla en horizontal, sobre un soporte y conectada al cargador si la sesión va a ser larga.", "Sube en sus ajustes el tiempo que tarda en apagarse la pantalla. Si el texto se ve pequeño, aumenta la escala de ese monitor en Windows."] },
        { title: "¿Sirve una tablet antigua?", text: ["Es un buen uso para ella, porque todo el trabajo lo hace el PC y la tablet solo muestra vídeo. Necesita un navegador que pueda recibirlo. Cuanto más reciente, mejor."] },
      ],
      faq: [{ q: "¿Funciona con un iPad o una tablet Android?", a: "Browscreen usa el navegador, así que no depende de una app para cada sistema. Que vaya bien depende de la versión del navegador de tu tablet." }, { q: "¿Puedo dibujar o tocar la pantalla para manejar el PC?", a: "No. La tablet recibe la imagen y el sonido. El control sigue en el PC." }, { q: "¿Hace falta un cable USB?", a: "No. Van por la red local. El cable solo hace falta para cargarla." }],
    },
    en: {
      title: "Use your tablet as a second monitor", search: "Use a tablet as a second monitor on Windows", description: "Put your tablet next to the keyboard and use it as another screen for your Windows PC. It connects over Wi-Fi in the browser, with no app to install on it.",
      intro: "That tablet in a drawer can hold your notes, the chat or your music right next to the keyboard.", line: "Can I leave the drawer?",
      steps: [["Get the PC ready", "In Browscreen choose New screen. Windows will treat it as another monitor and you can move windows to it."], ["Scan the QR code", "Use the tablet's camera and the address opens in its browser. Then enter the PIN."], ["Accept and place it", "Accept the connection on the PC and, in the Windows display settings, put the new screen on the side where the tablet is."]],
      sections: [
        { title: "What to put on it", text: ["Things you look at often and rarely touch: notes, a PDF, the chat of a stream, a playlist or your email.", "The tablet shows the picture but does not control the PC. You keep using your usual mouse and keyboard."] },
        { title: "Tips to make it comfortable", text: ["Place it in landscape, on a stand and plugged in if the session will be long.", "Increase its screen timeout in its settings. If text looks small, raise the scale of that monitor in Windows."] },
        { title: "Will an old tablet do?", text: ["It is a good use for one, because the PC does all the work and the tablet only shows video. It needs a browser that can receive it. The more recent, the better."] },
      ],
      faq: [{ q: "Does it work with an iPad or an Android tablet?", a: "Browscreen uses the browser, so it does not depend on an app for each system. How well it runs depends on your tablet's browser version." }, { q: "Can I draw or touch the screen to control the PC?", a: "No. The tablet receives picture and sound. Control stays on the PC." }, { q: "Do I need a USB cable?", a: "No. Everything travels over the local network. You only need the cable to charge it." }],
    },
  },
  phone: {
    toy: "phone", tone: "blue", related: ["tablet", "wireless", "extend"],
    es: {
      title: "Usa el móvil como segunda pantalla del PC", search: "Usar el móvil como segunda pantalla del PC", description: "Deja el chat, la música o un cronómetro en el móvil mientras trabajas o juegas en el PC. Por wifi, con un código QR y sin instalar una app en el móvil.",
      intro: "Es pequeño, pero siempre está a mano. Perfecto para lo que no merece una ventana en tu monitor.", line: "Yo me encargo del chat.",
      steps: [["Comparte desde el PC", "Abre Browscreen, elige qué pantalla enviar y pulsa Compartir."], ["Escanea el QR con el móvil", "Se abre en el navegador. Tiene que usar la misma wifi que el PC, no los datos móviles."], ["Pon el PIN y acepta", "El PIN sale en el PC, dura cinco minutos y sirve una vez. Acepta la conexión y listo."]],
      sections: [
        { title: "Ideas que caben en un móvil", text: ["El chat mientras juegas a pantalla completa, los controles de la música, un temporizador o el estado de una descarga.", "En horizontal se aprovecha mejor, porque la imagen tiene la forma de un monitor."] },
        { title: "Que se lea bien", text: ["Un monitor entero en una pantalla de seis pulgadas queda diminuto. Aumenta la escala de la pantalla nueva en Windows y deja en ella una sola ventana grande."] },
        { title: "Batería y calor", text: ["Recibir vídeo gasta. Para más de un rato, conéctalo al cargador y evita que le dé el sol."] },
      ],
      faq: [{ q: "¿Gasta datos móviles?", a: "No. La imagen va por tu red local. De hecho, el móvil tiene que estar en la wifi para poder conectarse." }, { q: "¿Puedo ver las notificaciones del PC en el móvil?", a: "Verás todo lo que salga en la pantalla que compartes, también las notificaciones que aparezcan en ella." }, { q: "¿Y al revés, ver el móvil en el PC?", a: "No es lo que hace Browscreen para Windows. Envía una pantalla del PC a otro dispositivo." }],
    },
    en: {
      title: "Use your phone as a second screen for your PC", search: "Use your phone as a second screen for your PC", description: "Keep the chat, your music or a timer on your phone while you work or play on the PC. Over Wi-Fi, with a QR code and no app to install on the phone.",
      intro: "It is small, but always at hand. Perfect for things that do not deserve a window on your monitor.", line: "I will handle the chat.",
      steps: [["Share from the PC", "Open Browscreen, choose which screen to send and press Share."], ["Scan the QR with your phone", "It opens in the browser. The phone must use the same Wi-Fi as the PC, not mobile data."], ["Enter the PIN and accept", "The PIN shows on the PC, lasts five minutes and works once. Accept the connection and you are done."]],
      sections: [
        { title: "Ideas that fit on a phone", text: ["The chat while you play in full screen, music controls, a timer or the progress of a download.", "Landscape makes better use of it, because the picture has the shape of a monitor."] },
        { title: "Keep it readable", text: ["A whole monitor on a six-inch screen looks tiny. Raise the scale of the new screen in Windows and leave a single large window on it."] },
        { title: "Battery and heat", text: ["Receiving video uses power. For more than a short while, plug it in and keep it out of the sun."] },
      ],
      faq: [{ q: "Does it use mobile data?", a: "No. The picture travels over your local network. In fact, the phone must be on the Wi-Fi to connect." }, { q: "Can I see the PC's notifications on my phone?", a: "You will see everything that shows on the screen you share, including notifications that appear on it." }, { q: "What about the other way round, my phone on the PC?", a: "That is not what Browscreen for Windows does. It sends a PC screen to another device." }],
    },
  },
  laptop: {
    toy: "pc", tone: "green", related: ["extend", "wireless", "tablet"],
    es: {
      title: "Usa un portátil viejo como segundo monitor", search: "Un portátil como segundo monitor del PC", description: "Aprovecha un portátil antiguo como pantalla extra de tu PC con Windows. Solo necesita un navegador actual y estar en la misma red.",
      intro: "El HDMI de un portátil casi siempre es de salida, así que no puedes enchufarle otro PC. Su navegador sí puede recibir la imagen.", line: "Aún me queda cuerda.",
      steps: [["Instala Browscreen en el PC principal", "Es el que comparte y tiene que usar Windows 10 u 11 de 64 bits. En el portátil no instalas nada."], ["Abre la dirección en el portátil", "Usa un navegador actual, escribe la dirección que ves en el PC principal y pon el PIN."], ["Acepta y ponlo a pantalla completa", "Acepta la conexión y elige pantalla completa en el portátil para que parezca un monitor más."]],
      sections: [
        { title: "Qué portátil sirve", text: ["Uno que pueda ver vídeo en un navegador actual sin atascarse. Da igual que no pueda con tus programas: esos siguen en el PC principal.", "El sistema del portátil importa menos que su navegador, porque no se instala nada en él."] },
        { title: "Mejor por cable de red", text: ["Los portátiles suelen tener toma de red o admiten un adaptador. Con cable, la imagen es más estable que por wifi."] },
        { title: "Dos teclados, un solo control", text: ["El portátil funciona como pantalla. Para mover ventanas en ella usas el ratón y el teclado del PC principal."] },
      ],
      faq: [{ q: "¿El portátil puede tener Linux o ser un Mac?", a: "El que recibe solo necesita un navegador compatible. El que comparte tiene que ser un PC con Windows." }, { q: "¿Por qué no puedo usar el HDMI del portátil?", a: "Porque en casi todos es una salida: envía la imagen, no la recibe." }, { q: "¿Puedo usar dos portátiles a la vez?", a: "Por ahora se conecta una pantalla cada vez." }],
    },
    en: {
      title: "Use an old laptop as a second monitor", search: "Use a laptop as a second monitor", description: "Give an old laptop a new job as an extra screen for your Windows PC. It only needs an up-to-date browser and the same network.",
      intro: "The HDMI port on a laptop is almost always an output, so you cannot plug another PC into it. Its browser can receive the picture.", line: "There is life in me yet.",
      steps: [["Install Browscreen on the main PC", "It is the one that shares, and it needs 64-bit Windows 10 or 11. You install nothing on the laptop."], ["Open the address on the laptop", "Use an up-to-date browser, type the address shown on the main PC and enter the PIN."], ["Accept and go full screen", "Accept the connection and choose full screen on the laptop so it feels like one more monitor."]],
      sections: [
        { title: "Which laptop will do", text: ["One that can play video in a current browser without stuttering. It does not matter if it cannot run your programs: those stay on the main PC.", "The laptop's system matters less than its browser, because nothing is installed on it."] },
        { title: "Better with a network cable", text: ["Laptops often have a network port or accept an adapter. With a cable, the picture is steadier than over Wi-Fi."] },
        { title: "Two keyboards, one in control", text: ["The laptop works as a screen. To move windows on it you use the mouse and keyboard of the main PC."] },
      ],
      faq: [{ q: "Can the laptop run Linux or be a Mac?", a: "The one that receives only needs a compatible browser. The one that shares must be a Windows PC." }, { q: "Why can't I use the laptop's HDMI port?", a: "Because on almost all of them it is an output: it sends the picture, it does not receive it." }, { q: "Can I use two laptops at once?", a: "For now you connect one screen at a time." }],
    },
  },
  wireless: {
    toy: "tv", tone: "blue", related: ["tv", "extend", "sound"],
    es: {
      title: "Un segundo monitor inalámbrico, por tu wifi", search: "Segundo monitor inalámbrico por wifi en Windows", description: "Opciones para tener un segundo monitor sin cables en Windows 10 y 11, cuándo elegir cada una y cómo conseguir que la imagen vaya fluida.",
      intro: "Se puede tener otra pantalla sin cable de vídeo. Estas son las opciones, para qué sirve cada una y cómo hacer que vaya bien.", line: "¿Cables? Qué antiguo.",
      steps: [["Pon los dos en la misma red", "PC y pantalla, en el mismo router. La wifi de invitados suele impedir que se vean entre ellos."], ["Abre la dirección en la otra pantalla", "Browscreen te da un código QR y una dirección que no cambia. Vale cualquier navegador compatible."], ["Pon el PIN y ajusta la calidad", "Empieza con 1080p. Si va a tirones, baja a 720p o a 30 fps."]],
      sections: [
        { title: "Miracast o el navegador", text: ["Windows ya puede conectarse a pantallas inalámbricas: pulsa Windows y K. Hace falta que la tele y el PC admitan Miracast.", "Browscreen va por el navegador. Sirve cuando la pantalla no admite Miracast o no aparece en la lista, y también con tablets, móviles y otros ordenadores."] },
        { title: "Que vaya fluido", text: ["Lo que más se nota es la red. Conecta el PC al router con cable si puedes y usa la wifi de 5 GHz en la otra pantalla.", "Si usas una VPN, puede impedir que se encuentren. Apágala o permite el acceso a la red local."] },
        { title: "Lo que un cable hace mejor", text: ["Por la red siempre hay algo de retardo. Para leer, ver vídeo o vigilar algo no molesta. Para juegos rápidos, deja el juego en el monitor con cable."] },
      ],
      faq: [{ q: "¿Necesito conexión a internet?", a: "Para transmitir, no. Basta con que los dos estén en la misma red local." }, { q: "¿Es seguro?", a: "El vídeo va cifrado y cada conexión pide un PIN y tu permiso. La vinculación usa HTTP local, así que úsalo en redes de confianza y nunca en una wifi pública." }, { q: "¿Va mejor por cable de red?", a: "Sí. Aunque la pantalla use wifi, conectar el PC al router por cable suele ayudar." }],
    },
    en: {
      title: "A wireless second monitor over your Wi-Fi", search: "Wireless second monitor over Wi-Fi on Windows", description: "Ways to get a second monitor without cables on Windows 10 and 11, when to choose each one and how to keep the picture smooth.",
      intro: "You can have another screen without a video cable. These are the options, what each one is good for and how to make it run well.", line: "Cables? How old-fashioned.",
      steps: [["Put both on the same network", "PC and screen on the same router. Guest Wi-Fi usually stops them from seeing each other."], ["Open the address on the other screen", "Browscreen gives you a QR code and an address that does not change. Any compatible browser will do."], ["Enter the PIN and adjust the quality", "Start with 1080p. If it stutters, go down to 720p or 30 fps."]],
      sections: [
        { title: "Miracast or the browser", text: ["Windows can already connect to wireless displays: press Windows and K. Both the TV and the PC must support Miracast.", "Browscreen goes through the browser. It helps when the screen does not support Miracast or is missing from the list, and it also works with tablets, phones and other computers."] },
        { title: "Keeping it smooth", text: ["The network matters most. Connect the PC to the router with a cable if you can, and use 5 GHz Wi-Fi on the other screen.", "A VPN may stop them from finding each other. Turn it off or allow access to the local network."] },
        { title: "What a cable does better", text: ["Over a network there is always some delay. It does not get in the way when reading, watching video or keeping an eye on something. For fast games, leave the game on the wired monitor."] },
      ],
      faq: [{ q: "Do I need an internet connection?", a: "Not to stream. Both devices just need to be on the same local network." }, { q: "Is it safe?", a: "Video is encrypted and every connection asks for a PIN and your permission. Pairing uses local HTTP, so use it on networks you trust and never on public Wi-Fi." }, { q: "Is a network cable better?", a: "Yes. Even if the screen uses Wi-Fi, connecting the PC to the router by cable usually helps." }],
    },
  },
  extend: {
    toy: "pc", tone: "violet", related: ["tv", "tablet", "wireless"],
    es: {
      title: "¿Extender o duplicar la pantalla?", search: "Extender o duplicar pantalla en Windows 10 y 11", description: "Diferencias entre extender y duplicar la pantalla en Windows, cuándo usar cada modo, cómo cambiarlo con Windows + P y cómo hacerlo sin otro monitor.",
      intro: "Extender te da más sitio. Duplicar enseña lo mismo en dos pantallas. Elegir bien cambia lo útil que resulta la segunda.", line: "Yo prefiero que me extiendas.",
      steps: [["Pulsa Windows y P", "Se abren los modos de Windows: solo pantalla de PC, duplicar, extender y solo segunda pantalla."], ["Elige el modo", "Extender para trabajar con más ventanas. Duplicar para que alguien vea lo mismo que tú."], ["Coloca las pantallas", "En Configuración, Sistema, Pantalla, arrastra cada monitor al lado en el que está de verdad. Así el ratón pasa por donde esperas."]],
      sections: [
        { title: "Cuándo extender", text: ["Para tener apuntes, documentación o un chat a un lado mientras trabajas en el otro. Cada pantalla enseña cosas distintas y puede tener su propia resolución y escala."] },
        { title: "Cuándo duplicar", text: ["Para presentar, enseñar fotos o dar una explicación. Todo lo que hagas se ve en las dos, también las notificaciones, así que conviene silenciarlas antes."] },
        { title: "Extender sin tener otro monitor", text: ["Windows solo extiende hacia un monitor que detecta. Para usar una tele o una tablet por wifi hace falta uno virtual.", "Browscreen puede instalarlo. Es opcional y pide permiso de administrador. Si solo quieres duplicar, no hace falta."] },
      ],
      faq: [{ q: "¿Por qué no me deja extender?", a: "Porque Windows no detecta un segundo monitor. Revisa el cable o, si usas Browscreen, instala el monitor virtual y elige Pantalla nueva." }, { q: "¿Cómo paso una ventana a la otra pantalla?", a: "Arrástrala hasta el borde o pulsa Windows, Mayús y una flecha hacia el lado en el que está la otra pantalla." }, { q: "¿Duplicar baja la calidad?", a: "Las dos pantallas suelen compartir resolución, así que una puede verse peor. Al extender, cada una usa la suya." }],
    },
    en: {
      title: "Extend or duplicate your screen?", search: "Extend or duplicate a display in Windows", description: "Extend or duplicate your screen on Windows: when to use each mode, how to switch with Windows + P and how to do it without another monitor.",
      intro: "Extending gives you more room. Duplicating shows the same thing on two screens. Choosing well decides how useful the second one is.", line: "I would rather be extended.",
      steps: [["Press Windows and P", "The Windows modes appear: PC screen only, duplicate, extend and second screen only."], ["Choose the mode", "Extend to work with more windows. Duplicate so that someone sees the same as you."], ["Arrange the screens", "In Settings, System, Display, drag each monitor to the side where it really is. The mouse will then cross where you expect."]],
      sections: [
        { title: "When to extend", text: ["To keep notes, documentation or a chat on one side while you work on the other. Each screen shows different things and can have its own resolution and scale."] },
        { title: "When to duplicate", text: ["To present, show photos or explain something. Everything you do shows on both, notifications included, so silence them first."] },
        { title: "Extending without another monitor", text: ["Windows only extends to a monitor it detects. To use a TV or a tablet over Wi-Fi you need a virtual one.", "Browscreen can install it. It is optional and asks for administrator permission. If you only want to duplicate, you do not need it."] },
      ],
      faq: [{ q: "Why can't I extend?", a: "Because Windows does not detect a second monitor. Check the cable or, if you use Browscreen, install the virtual monitor and choose New screen." }, { q: "How do I move a window to the other screen?", a: "Drag it past the edge, or press Windows, Shift and an arrow towards the side where the other screen is." }, { q: "Does duplicating lower the quality?", a: "Both screens usually share a resolution, so one may look worse. When you extend, each one uses its own." }],
    },
  },
  sound: {
    toy: "phone", tone: "red", related: ["tv", "wireless", "extend"],
    es: {
      title: "Escucha el PC en la tele", search: "Escuchar el sonido del PC en la tele sin cables", description: "Envía el sonido de tu PC con Windows a la tele o a otra pantalla por la red local. Elige dónde suena y corrige el retardo si no va a la vez.",
      intro: "Con la imagen en la tele, lo normal es querer allí también el sonido. Tú decides dónde suena.", line: "¡Sube el volumen!",
      steps: [["Conecta la pantalla", "Comparte desde Browscreen y abre la dirección en la tele, la tablet o el otro ordenador."], ["Elige dónde suena", "En «¿Dónde suena?» puedes dejarlo en el PC, llevarlo a la otra pantalla o usar los dos."], ["Actívalo en la otra pantalla", "Si no se oye nada, toca la pantalla o pulsa OK. Los navegadores bloquean el sonido hasta que haces algo."]],
      sections: [
        { title: "Que suenen a la vez", text: ["Con los dos sonando, unos altavoces pueden ir por delante. El modo automático intenta corregirlo y, si aún se nota, puedes ajustar el retardo a mano.", "Cambia poco a poco y prueba con una voz: es donde más se nota el eco."] },
        { title: "Solo en la otra pantalla", text: ["El PC se queda en silencio mientras la otra pantalla reproduce el sonido. Es lo más cómodo para ver una película."] },
        { title: "Qué sonido se envía", text: ["El del sistema, es decir, todo lo que suena en Windows, también los avisos. El micrófono no se usa."] },
      ],
      faq: [{ q: "¿Puedo usar los auriculares en el PC y que suene la tele?", a: "Sí. Elige que suene en los dos y cada uno usa su propia salida." }, { q: "La tele va por delante del PC, ¿qué hago?", a: "Aumenta el retardo poco a poco hasta que coincidan." }, { q: "¿Se puede enviar solo el sonido?", a: "No. El sonido acompaña a la pantalla que compartes." }],
    },
    en: {
      title: "Hear your PC on the TV", search: "Play your PC's sound on the TV without cables", description: "Send the sound of your Windows PC to the TV or another screen over your local network. Choose where it plays and fix the delay if it is out of sync.",
      intro: "With the picture on the TV, you usually want the sound there too. You decide where it plays.", line: "Turn it up!",
      steps: [["Connect the screen", "Share from Browscreen and open the address on the TV, the tablet or the other computer."], ["Choose where it plays", "Leave the sound on the PC, move it to the other screen or use both."], ["Turn it on at the other screen", "If you hear nothing, tap the screen or press OK. Browsers block sound until you do something."]],
      sections: [
        { title: "Playing in sync", text: ["With both playing, one set of speakers can run ahead. Automatic mode tries to correct it and, if you still notice it, you can adjust the delay by hand.", "Change it little by little and test with a voice: that is where an echo stands out."] },
        { title: "Only on the other screen", text: ["The PC stays silent while the other screen plays the sound. It is the most comfortable way to watch a film."] },
        { title: "Which sound is sent", text: ["The system sound, meaning everything that plays in Windows, alerts included. The microphone is not used."] },
      ],
      faq: [{ q: "Can I use headphones on the PC while the TV plays?", a: "Yes. Choose both, and each one uses its own output." }, { q: "The TV runs ahead of the PC. What do I do?", a: "Increase the delay little by little until they match." }, { q: "Can I send only the sound?", a: "No. The sound goes with the screen you share." }],
    },
  },
};
