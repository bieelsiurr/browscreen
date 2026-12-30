/** Nombres de los enlaces personalizados: browscreen.app/nombre. Los usan el proxy y el servidor. */

/** Páginas de la web, presentes y previsibles, y palabras que harían pasar un enlace por algo oficial. pruebas/web.mjs comprueba que no falta ninguna página. */
const reserved = new Set(`
  miracast-no-funciona miracast-not-working hdmi-miracast-o-chromecast hdmi-vs-miracast-vs-chromecast tercer-monitor-portatil third-monitor-for-laptop llms
  tele-no-abre-la-pagina tv-page-wont-load sonido-con-retraso audio-out-of-sync windows-no-detecta-monitor windows-missing-monitor
  social activar cuenta entrar lista admin help legal privacidad condiciones cambios descargar guias guides
  aviso-legal sign-in activate descarga
  tele-como-segundo-monitor tv-as-second-monitor tablet-como-segundo-monitor tablet-as-second-monitor
  movil-como-segunda-pantalla phone-as-second-screen portatil-como-segundo-monitor laptop-as-second-monitor
  segundo-monitor-inalambrico wireless-second-monitor extender-o-duplicar-pantalla extend-or-duplicate-screen
  sonido-del-pc-en-la-tele pc-sound-on-tv no-existe
  api app apps www web blog mail correo email static public assets brand cdn status estado test demo beta
  pro free gratis premium precio precios price prices pricing plan planes plans pago pagos pay payment payments billing factura facturacion checkout
  login logout signin signup register registro account accounts perfil profile settings ajustes password security seguridad verify verificar
  ayuda soporte support contacto contact about sobre terms terminos conditions privacy cookies download downloads changelog changes guia guide docs
  root system sistema owner staff team equipo oficial official enlace enlaces link links tv windows android null undefined
`.trim().split(/\s+/));

/** Entre 3 y 24 letras sin tilde, números o guiones sueltos. La aplicación comprueba lo mismo. */
export const validName = (name: string) => /^(?!.*--)[a-z0-9][a-z0-9-]{1,22}[a-z0-9]$/.test(name);
export const isReserved = (name: string) => reserved.has(name) || name.includes("browscreen");
