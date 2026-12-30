Unicode true
CRCCheck force
!include "MUI2.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
!define APP "Browscreen"
!define REG "Software\Microsoft\Windows\CurrentVersion\Uninstall\Browscreen"
Name "${APP}"
!ifdef GENERATOR
 OutFile "${GENERATOR}"
 SilentInstall silent
!else
 OutFile "..\Browscreen-${VERSION}-win-x64-Setup.exe"
!endif
InstallDir "$LOCALAPPDATA\Programs\Browscreen"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 16
ShowInstDetails show
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APP}"
VIAddVersionKey "FileDescription" "Browscreen para Windows x64"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Browscreen · Componentes de terceros según sus licencias"
!define MUI_ICON "app\icon.ico"
!define MUI_UNICON "app\icon.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEFINISHPAGE_BITMAP "setup.bmp"
BrandingText "${APP} ${VERSION}"
!define MUI_WELCOMEPAGE_TITLE "Browscreen"
!define MUI_WELCOMEPAGE_TEXT "$(Text1)"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Browscreen.exe"
!define MUI_FINISHPAGE_RUN_NOTCHECKED
!define MUI_FINISHPAGE_RUN_TEXT "$(Text2)"
!insertmacro MUI_PAGE_FINISH
!ifndef SIGNED_UNINSTALLER
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!endif
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Spanish"
LangString Text1 ${LANG_SPANISH} "Amplía tu escritorio a otra pantalla de tu red local.$\r$\n$\r$\nEl instalador añade la aplicación y sus accesos directos para tu usuario. No inicia ninguna captura.$\r$\n$\r$\nPuedes duplicar una pantalla sin instalar controladores. Para extender, abre la aplicación e instala el monitor virtual opcional con permisos de administrador.$\r$\n$\r$\nSi actualizas, la versión anterior se cerrará automáticamente y se detendrá la transmisión."
LangString Text1 ${LANG_ENGLISH} "Extend your desktop to another screen on your network. Setup adds the app and shortcuts for your account. Sharing stays off.$\r$\n$\r$\nMirroring works without a driver. To extend, install the optional virtual monitor from the app with administrator permission.$\r$\n$\r$\nUpdating closes the previous version and stops sharing."
LangString Text2 ${LANG_SPANISH} "Abrir Browscreen"
LangString Text2 ${LANG_ENGLISH} "Open Browscreen"
LangString Text3 ${LANG_SPANISH} "Se requiere Windows 10 u 11 x64."
LangString Text3 ${LANG_ENGLISH} "Windows 10 or 11 x64 is required."
LangString Text4 ${LANG_SPANISH} "No se ha podido cerrar Browscreen. Ciérrala e inténtalo de nuevo."
LangString Text4 ${LANG_ENGLISH} "Could not close Browscreen. Close it and try again."
LangString Text5 ${LANG_SPANISH} "Retirando la versión con el nombre anterior..."
LangString Text5 ${LANG_ENGLISH} "Removing the previous version…"
LangString Text6 ${LANG_SPANISH} "Cierra Browscreen e inténtalo de nuevo."
LangString Text6 ${LANG_ENGLISH} "Close Browscreen and try again."
LangString Erase ${LANG_SPANISH} "¿Borrar también ajustes, escenas, registros y licencia local? No se puede deshacer. La suscripción y el controlador virtual se mantienen."
LangString Erase ${LANG_ENGLISH} "Also delete settings, scenes, logs and the local license? This cannot be undone. Your subscription and virtual driver will stay unchanged."
LangString Failed ${LANG_SPANISH} "Quedan datos locales sin borrar."
LangString Failed ${LANG_ENGLISH} "Some local data could not be removed."

Function .onInit
 ${IfNot} ${Silent}
  !insertmacro MUI_LANGDLL_DISPLAY
 ${EndIf}
 ${IfNot} ${RunningX64}
 ${OrIfNot} ${AtLeastWin10}
  MessageBox MB_ICONSTOP "$(Text3)" /SD IDOK
  Abort
 ${EndIf}
FunctionEnd
Section
!ifdef GENERATOR
 WriteUninstaller "$EXEDIR\Uninstall.exe"
!else
 SetShellVarContext current
 ; Hasta la 0.3.3 la aplicacion se instalaba como ThirdScreenBeta.
 StrCpy $2 "$LOCALAPPDATA\Programs\ThirdScreenBeta"
 InitPluginsDir
 File "/oname=$PLUGINSDIR\close-app.ps1" "close-app.ps1"
 ; Sysnative: hace falta PowerShell de 64 bits para ver la ruta de procesos de 64 bits.
 nsExec::Exec '"$WINDIR\Sysnative\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$PLUGINSDIR\close-app.ps1" -Dir "$INSTDIR"'
 Pop $1
 IfFileExists "$2\ThirdScreen.exe" 0 current
 nsExec::Exec '"$WINDIR\Sysnative\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$PLUGINSDIR\close-app.ps1" -Dir "$2"'
 Pop $1
 ClearErrors
 FileOpen $0 "$2\ThirdScreen.exe" a
 IfErrors locked 0
 FileClose $0
 current:
 StrCpy $3 "$LOCALAPPDATA\Programs\BrowscreenBeta"
 IfFileExists "$3\Browscreen.exe" 0 latest
 nsExec::Exec '"$WINDIR\Sysnative\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$PLUGINSDIR\close-app.ps1" -Dir "$3"'
 Pop $1
 ClearErrors
 FileOpen $0 "$3\Browscreen.exe" a
 IfErrors locked 0
 FileClose $0
 latest:
 IfFileExists "$INSTDIR\Browscreen.exe" 0 install
 ; Aunque close-app.ps1 haya terminado bien, algo como un antivirus puede volver a ocupar el archivo un momento. Hasta 20 s.
 StrCpy $4 0
 reopen:
 ClearErrors
 FileOpen $0 "$INSTDIR\Browscreen.exe" a
 IfErrors 0 unlocked
 IntOp $4 $4 + 1
 Sleep 500
 IntCmp $4 40 locked reopen locked
 locked:
 MessageBox MB_ICONSTOP "$(Text4)" /SD IDOK
 SetErrorLevel 2
 Abort
 unlocked:
 FileClose $0
 install:
 ; En silencio, NSIS se salta un archivo ocupado sin avisar y mezclaria dos versiones. Se repite la copia y, si no, codigo 3.
 StrCpy $4 0
 copy:
 ClearErrors
 SetOutPath "$INSTDIR"
 File /r "${DIST}\*"
 IfErrors 0 copied
 IfSilent 0 copied
 IntOp $4 $4 + 1
 Sleep 1000
 IntCmp $4 15 0 copy 0
 SetErrorLevel 3
 Abort
 copied:
 !ifdef SIGNED_UNINSTALLER
  File "/oname=Uninstall.exe" "${SIGNED_UNINSTALLER}"
 !else
  WriteUninstaller "$INSTDIR\Uninstall.exe"
 !endif
 CreateShortcut "$DESKTOP\Browscreen.lnk" "$INSTDIR\Browscreen.exe" "" "$INSTDIR\resources\app\icon.ico"
 CreateShortcut "$SMPROGRAMS\Browscreen.lnk" "$INSTDIR\Browscreen.exe" "" "$INSTDIR\resources\app\icon.ico"
 ; Windows guarda en cache el icono anterior. SHCNE_ASSOCCHANGED lo refresca.
 System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
 WriteRegStr HKCU "${REG}" "Language" "$LANGUAGE"
 WriteRegStr HKCU "${REG}" "DisplayName" "${APP}"
 WriteRegStr HKCU "${REG}" "DisplayVersion" "${VERSION}"
 WriteRegStr HKCU "${REG}" "DisplayIcon" "$INSTDIR\resources\app\icon.ico"
 WriteRegStr HKCU "${REG}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
 WriteRegStr HKCU "${REG}" "InstallLocation" "$INSTDIR"
 WriteRegDWORD HKCU "${REG}" "NoModify" 1
 WriteRegDWORD HKCU "${REG}" "NoRepair" 1
 ; Retira la version con el nombre anterior mediante su propio desinstalador. Los datos los mueve la aplicacion.
 IfFileExists "$2\Uninstall.exe" 0 renamed
 DetailPrint "$(Text5)"
 ExecWait '"$2\Uninstall.exe" /S _?=$2'
 Delete "$2\Uninstall.exe"
 RMDir "$2"
 renamed:
 IfFileExists "$3\Uninstall.exe" 0 migrated
 DetailPrint "$(Text5)"
 ExecWait '"$3\Uninstall.exe" /S _?=$3' $1
 StrCmp $1 0 0 migrated
 Delete "$3\Uninstall.exe"
 RMDir "$3"
 migrated:
!endif
SectionEnd
!ifndef SIGNED_UNINSTALLER
Function un.onInit
 ReadRegStr $0 HKCU "${REG}" "Language"
 StrCmp $0 "" +2
 StrCpy $LANGUAGE $0
FunctionEnd
Section "Uninstall"
 SetShellVarContext current
 IfFileExists "$INSTDIR\Browscreen.exe" 0 clean
 ClearErrors
 Delete "$INSTDIR\Browscreen.exe"
 IfErrors 0 clean
 MessageBox MB_ICONSTOP "$(Text6)" /SD IDOK
 Abort
 clean:
 !include "${LIST}"
 Delete "$DESKTOP\Browscreen.lnk"
 Delete "$SMPROGRAMS\Browscreen.lnk"
 IfSilent keepData
 MessageBox MB_YESNO|MB_DEFBUTTON2|MB_ICONQUESTION "$(Erase)" /SD IDNO IDNO keepData
 ClearErrors
 IfFileExists "$APPDATA\Browscreen\*.*" 0 +2
 RMDir /r "$APPDATA\Browscreen"
 ; Si la migracion quedo pendiente, los datos siguen en la carpeta anterior.
 IfFileExists "$APPDATA\BrowscreenBeta\*.*" 0 +2
 RMDir /r "$APPDATA\BrowscreenBeta"
 IfErrors 0 keepData
 MessageBox MB_ICONEXCLAMATION "$(Failed)" /SD IDOK
 keepData:
 DeleteRegKey HKCU "${REG}"
 Delete "$INSTDIR\Uninstall.exe"
 RMDir "$INSTDIR"
SectionEnd
!endif
