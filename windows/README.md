# Browscreen for Windows

Electron app with a React panel, a plain HTML receiver, a Rust capture engine and small C# helpers.

| Path | What it is |
| --- | --- |
| `app/main.js` | Main process: window, capture, sound, network, settings |
| `app/server.js` | Local server for the receiver: PIN, session and signalling |
| `app/deck.js`, `app/obs.js` | Phone buttons and OBS Studio over its local WebSocket |
| `app/license.js` | Optional account. Only the custom link needs it |
| `app/idle.js`, `app/cast.js` | Waiting scenes and Chromecast, which is hidden until `cast.json` has an app ID |
| `ui` | Source of the panel, the receiver and the phone page. `node ui/build.cjs` writes them to `app` |
| `native` | Turbo mode engine, in Rust |
| `Audio.cs`, `Desktop.cs`, `Network.cs`, `Keys.cs`, `Driver.cs`, `Brand.cs` | Helpers, built with the compiler that comes with Windows |
| `driver` | Virtual Display Driver and nefcon, unmodified |
| `setup.nsi`, `Build.ps1` | Installer and build |

Build it with `.\Build.ps1 -Cache ..\tests`. The version is only written in `app/package.json`.

`app/license.json` points to browscreen.app. If you run your own website, put its address and public key there. `app/channel.json` is empty: there is no automatic update channel.
