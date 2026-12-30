<p align="center">
  <a href="https://browscreen.app/en"><img src="docs/banner-en.png" alt="Browscreen: another screen for your PC" width="100%"></a>
</p>

<h1 align="center">Browscreen</h1>

<p align="center">
  <b>Your old TV, your tablet or your phone, as another monitor for your Windows PC.</b><br>
  Nothing to install on it. If it has a browser, it works as a screen.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-GPL--3.0-00ff99?style=flat-square&labelColor=3b1d9a" alt="Licence: GPL-3.0"></a>
  <img src="https://img.shields.io/badge/Windows-10%20%7C%2011-00ff99?style=flat-square&labelColor=3b1d9a" alt="Windows 10 and 11">
  <img src="https://img.shields.io/badge/languages-14-00ff99?style=flat-square&labelColor=3b1d9a" alt="14 languages">
  <img src="https://img.shields.io/badge/price-free-00ff99?style=flat-square&labelColor=3b1d9a" alt="Free">
</p>

<p align="center">
  <a href="https://browscreen.app/en/download"><b>Download</b></a> ·
  <a href="../../releases/latest">Releases</a> ·
  <a href="https://browscreen.app/en">Website</a> ·
  <a href="https://browscreen.app/en/help">Help</a> ·
  <a href="README.es.md">Español</a>
</p>

<p align="center">
  <img src="web/marketing/prensa/en-app.png" alt="The Browscreen panel on the PC, with the screen to share, the sound, the QR code and the PIN" width="860">
</p>

## Three steps

1. **Share from the PC.** Add a new screen, or mirror one you already have.
2. **Open the address on the other device.** Scan the QR code or type it, then enter the PIN.
3. **Say yes on the PC.** No screen gets in until you accept it.

## What you get

| | |
| --- | --- |
| 🖥️ **A real extra monitor** | Extend the desktop with a virtual display, or mirror a physical one |
| 🔊 **Sound where you want it** | On the PC, on the TV or on both, with a delay you can adjust |
| ⚡ **Turbo mode** | A small capture engine in Rust, for video and games |
| 🎛️ **Deck** | Your phone as a set of buttons: media, shortcuts, programs, scenes and OBS Studio |
| 🕐 **Scenes** | A clock, a picture, a note or a countdown while the desktop is hidden |
| 📺 **Old TVs welcome** | The receiver page runs from Chromium 68 |
| 🏠 **It stays at home** | The picture and the sound go straight from the PC to the screen, over your network |

Everything is free. You only need an account for a custom link, such as `browscreen.app/living-room`.

<p align="center">
  <img src="web/marketing/prensa/en-receptor.png" alt="The page on the other screen, asking for the PIN with a keypad for the remote" width="640">
</p>

## How it works

```mermaid
flowchart LR
  A["Your PC<br>captures the screen and the sound"] -- "WebRTC, encrypted" --> B["Browser on the TV,<br>tablet or phone"]
  B -- "address, PIN and your OK" --> A
```

The app is an Electron panel with a small local server. The other screen opens a page from that server and pairs with the PIN. Then WebRTC carries the video and the sound directly between the two.

**Good to know.** The video is encrypted, but the PIN and the pairing travel over plain HTTP inside your network, so use it on networks you trust. Smoothness depends on your PC, your network and the other device: sustained 60 fps, 4K and 120 Hz are not promised.

## What is in here

| Folder | What it is | State |
| --- | --- | --- |
| [`windows`](windows) | The app: Electron, React, Rust and C# | In use, on Windows 10 and 11 |
| [`web`](web) | [browscreen.app](https://browscreen.app): Next.js, Three.js and PostgreSQL | Online |
| [`android`](android) | Shares a phone screen: Kotlin | Prototype, tested in an emulator only |
| [`tests`](tests) | Tests with a real Electron, old browsers and made-up video | |

## Build it

You need Windows x64, Node.js 24 or later and an internet connection. The script downloads the rest and checks every hash.

```powershell
cd windows
.\Build.ps1 -Cache ..\tests
```

The installer appears in the root of the repository. It is not signed, so Windows shows a blue warning when you open it.

## Join in

Bugs, ideas and translations are welcome, in English or Spanish. Start with [CONTRIBUTING.md](CONTRIBUTING.md). The comments in the code are in Spanish.

Found a security problem? Write to hey@browscreen.app instead of opening an issue.

## Licence

Copyright (C) 2026 The Browscreen authors. Free software under the [GNU General Public License, version 3](LICENSE) only: use it, study it, change it and share it. If you distribute a modified version, share its source code under the same licence. It comes with no warranty.

Third-party parts keep their own licences, in [windows/licenses](windows/licenses) and [android/licenses](android/licenses). `windows/driver` holds unmodified binaries of [Virtual Display Driver](https://github.com/VirtualDrivers/Virtual-Display-Driver) and [nefcon](https://github.com/nefarius/nefcon), both under the MIT licence.
