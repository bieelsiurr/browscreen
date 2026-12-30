<p align="center">
  <a href="https://browscreen.app/es"><img src="docs/banner-es.png" alt="Browscreen: otra pantalla para tu PC" width="100%"></a>
</p>

<h1 align="center">Browscreen</h1>

<p align="center">
  <b>Tu tele vieja, tu tablet o tu móvil, como otro monitor de tu PC con Windows.</b><br>
  Sin instalar nada en ellos. Si tiene navegador, sirve de pantalla.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licencia-GPL--3.0-00ff99?style=flat-square&labelColor=3b1d9a" alt="Licencia: GPL-3.0"></a>
  <img src="https://img.shields.io/badge/Windows-10%20%7C%2011-00ff99?style=flat-square&labelColor=3b1d9a" alt="Windows 10 y 11">
  <img src="https://img.shields.io/badge/idiomas-14-00ff99?style=flat-square&labelColor=3b1d9a" alt="14 idiomas">
  <img src="https://img.shields.io/badge/precio-gratis-00ff99?style=flat-square&labelColor=3b1d9a" alt="Gratis">
</p>

<p align="center">
  <a href="https://browscreen.app/es/descargar"><b>Descargar</b></a> ·
  <a href="../../releases/latest">Versiones</a> ·
  <a href="https://browscreen.app/es">Web</a> ·
  <a href="https://browscreen.app/es/ayuda">Ayuda</a> ·
  <a href="README.md">English</a>
</p>

<p align="center">
  <img src="web/marketing/prensa/es-app.png" alt="El panel de Browscreen en el PC, con la pantalla que se comparte, el sonido, el código QR y el PIN" width="860">
</p>

## Tres pasos

1. **Comparte desde el PC.** Añade una pantalla nueva o duplica una que ya tengas.
2. **Abre la dirección en el otro aparato.** Escanea el código QR o escríbela, y pon el PIN.
3. **Di que sí en el PC.** Ninguna pantalla entra hasta que la aceptas.

## Qué tienes

| | |
| --- | --- |
| 🖥️ **Un monitor más, de verdad** | Extiende el escritorio con una pantalla virtual o duplica una física |
| 🔊 **El sonido donde quieras** | En el PC, en la tele o en los dos, con un retardo que puedes ajustar |
| ⚡ **Modo Turbo** | Un pequeño motor de captura en Rust, para vídeo y juegos |
| 🎛️ **Deck** | Tu móvil como mando de botones: música, atajos, programas, escenas y OBS Studio |
| 🕐 **Escenas** | Un reloj, una imagen, una nota o una cuenta atrás mientras el escritorio está oculto |
| 📺 **Para teles antiguas** | La página de la otra pantalla funciona desde Chromium 68 |
| 🏠 **Todo queda en casa** | La imagen y el sonido van directos del PC a la pantalla, por tu red |

Todo es gratis. La cuenta solo hace falta para un enlace personalizado, como `browscreen.app/salon`.

<p align="center">
  <img src="web/marketing/prensa/es-receptor.png" alt="La página de la otra pantalla pide el PIN, con un teclado para el mando" width="640">
</p>

## Cómo funciona

```mermaid
flowchart LR
  A["Tu PC<br>captura la pantalla y el sonido"] -- "WebRTC, cifrado" --> B["Navegador de la tele,<br>la tablet o el móvil"]
  B -- "dirección, PIN y tu permiso" --> A
```

La aplicación es un panel de Electron con un pequeño servidor local. La otra pantalla abre una página de ese servidor y se vincula con el PIN. Después, WebRTC lleva el vídeo y el sonido directamente entre las dos.

**Conviene saberlo.** El vídeo va cifrado, pero el PIN y la vinculación viajan por HTTP dentro de tu red, así que úsalo en redes de confianza. La fluidez depende de tu PC, tu red y el otro aparato: no se prometen 60 fps sostenidos, 4K ni 120 Hz.

## Qué hay aquí

| Carpeta | Qué es | Estado |
| --- | --- | --- |
| [`windows`](windows) | La aplicación: Electron, React, Rust y C# | En uso, en Windows 10 y 11 |
| [`web`](web) | [browscreen.app](https://browscreen.app): Next.js, Three.js y PostgreSQL | En línea |
| [`android`](android) | Comparte la pantalla del móvil: Kotlin | Prototipo, probado solo en emulador |
| [`tests`](tests) | Pruebas con Electron real, navegadores antiguos y vídeo inventado | |

## Compílalo

Hacen falta Windows x64, Node.js 24 o posterior y conexión a internet. El script descarga lo demás y comprueba cada huella.

```powershell
cd windows
.\Build.ps1 -Cache ..\tests
```

El instalador aparece en la raíz del repositorio. No va firmado, así que Windows enseña un aviso azul al abrirlo.

## Participa

Se agradecen fallos, ideas y traducciones, en español o en inglés. Empieza por [CONTRIBUTING.md](CONTRIBUTING.md).

¿Has encontrado un problema de seguridad? Escribe a hola@browscreen.app en lugar de abrir un aviso público.

## Licencia

Copyright (C) 2026 los autores de Browscreen. Software libre con la [GNU General Public License, versión 3](LICENSE) únicamente: úsalo, estúdialo, cámbialo y compártelo. Si repartes una versión modificada, comparte su código con la misma licencia. No tiene garantía.

Las partes de terceros conservan sus licencias, en [windows/licenses](windows/licenses) y [android/licenses](android/licenses). `windows/driver` contiene binarios sin modificar de [Virtual Display Driver](https://github.com/VirtualDrivers/Virtual-Display-Driver) y [nefcon](https://github.com/nefarius/nefcon), ambos con licencia MIT.
