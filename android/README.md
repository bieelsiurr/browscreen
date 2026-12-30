# Browscreen for Android · Prototype

Shares the phone screen with any browser in the same network. It mirrors the screen, it does not add one. From Android 10 it can also send the sound of games and media, off by default and without the microphone. Tested in an emulator only.

- `Hub.kt`: local server, PIN and session. Same protocol and limits as `windows/app/server.js`.
- `Caster.kt`: capture, rotation and WebRTC.
- `Playback.kt`: optional internal sound over a WebRTC data channel.
- `CastService.kt`: permission, foreground service and network.
- `MainActivity.kt` and `Lang.kt`: interface and language.

The receiver is `windows/app/tv.html`, copied by Gradle. You need JDK 21, the Android SDK 36 and Gradle 9:

```
gradle assembleDebug testDebugUnitTest
```

`tests/android/e2e.cjs` runs the whole path in an emulator with the APK installed.
