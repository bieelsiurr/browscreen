# Tests

They use invented screens, sound and services on this computer. They never capture your real screen.

```powershell
npm ci --prefix windows/ui --ignore-scripts
npm ci --prefix tests/browser-test
npm ci --prefix web
$env:PLAYWRIGHT_BROWSERS_PATH="$pwd\tests\browser-test\engines"
npx --prefix tests/browser-test playwright install chromium firefox webkit

node tests/probar.cjs rapidas    # server, account, port, network, languages. Seconds
node tests/probar.cjs receptor   # panel, receiver and phone page in browsers
node tests/probar.cjs app        # the real app with hidden windows
node tests/probar.cjs paquete    # an installer that is already built. Installs nothing
```

- `app` needs Electron 45.8.2 for Windows x64 unzipped in `tests/test-runtime`, and the engine that `Build.ps1 -Cache ..\tests` compiles.
- `receptor` also runs Chromium 68 and 79, like old TVs. Put the snapshots 555668 and 706915 in `tests/browser-test/old`.
- `paquete` needs an installer built with `.\Build.ps1 -Cache ..\tests`.
- `node tests/idiomas.cjs` checks the downloadable languages and tells you what is missing.
