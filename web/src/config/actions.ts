import { routes } from "@/i18n/languagePath";

/** Lo que se cuenta al pulsar. En la web se marca con data-cuenta="nombre". Un nombre que no esté aquí no se guarda. */
export const actions = {
  "descargar-cabecera": "Descargar, en la cabecera",
  "descargar-menu": "Descargar, en el menú del móvil",
  "descargar-portada": "Descargar, al principio de la portada",
  "descargar-final": "Descargar, al final de la portada",
  ...Object.fromEntries(Object.entries(routes).filter(([id]) => id !== "hub").map(([id, route]) => [`guia-${id}`, `Descargar desde ${route.es}`])),
  "descargar-guia": "Descargar, en una guía",
  "descargar-instalador": "Bajar el instalador",
  "ensayo-boton": "Botón Ensayar la instalación",
  "ensayo-empezado": "Empiezan el ensayo",
  "ensayo-terminado": "Terminan el ensayo",
  "como-funciona": "Ver cómo funciona",
  "compartir": "Enviarse el enlace al PC",
  "ayuda-guia": "Ir a la ayuda desde una guía",
  "ayuda-descarga": "Ir a la ayuda desde Descargar",
  "ayuda-solucion": "Elegir un problema en la ayuda",
  "probar-pantalla": "Probar si la pantalla sirve",
  "cuenta": "Abrir la cuenta",
  "idioma-es": "Cambiar a español",
  "idioma-en": "Cambiar a inglés",
  "arriba": "Volver arriba",
  ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`duda-${i}`, `Duda ${i + 1}`])),
} as Record<string, string>;
export const devices = ["movil", "tablet", "pc", "tele"] as const;
export type Device = (typeof devices)[number];
export const vitals = ["LCP", "INP", "CLS", "FCP", "TTFB"] as const;
export const ratings = ["good", "needs-improvement", "poor"] as const;
