#!/bin/sh
# Un solo navegador a la vez. Chromium 68 = webOS 5, 79 = webOS 6.
cd "$(dirname "$0")"
modern=$(ls engines/chromium_headless_shell-*/*/chrome-headless-shell.exe | head -1)
r=0
node legacy.cjs old/555668/chrome-win32/chrome.exe c68 || r=1
node legacy.cjs old/706915/chrome-win/chrome.exe c79 || r=1
node legacy.cjs "$modern" actual || r=1
exit $r
