param([string]$Cache=(Join-Path $PSScriptRoot 'build'), [string]$SigningThumbprint, [string]$TimestampServer)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
# La version solo se escribe en app/package.json
$version=(Get-Content app/package.json -Raw | ConvertFrom-Json).version
$setup="..\Browscreen-$version-win-x64-Setup.exe"
function Set-BetaSignature([string]$File) {
 if(!$SigningThumbprint){return}
 $result=Set-AuthenticodeSignature -FilePath $File -Certificate $cert -HashAlgorithm SHA256 -TimestampServer $TimestampServer
 if($result.Status -ne 'Valid' -or !$result.TimeStamperCertificate){throw "Firma no valida: $File"}
}
if($SigningThumbprint){
 if($SigningThumbprint -notmatch '^[0-9a-f]{40}$' -or !$TimestampServer){throw 'Certificado o servidor de sellado no valido'}
 $cert=Get-Item "Cert:\CurrentUser\My\$SigningThumbprint" -ErrorAction Stop
 if(!$cert.HasPrivateKey){throw 'Certificado sin clave privada'}
}else{Write-Warning 'Beta de desarrollo sin firma'}

New-Item -ItemType Directory -Force $Cache | Out-Null
$Cache=(Resolve-Path $Cache).Path
function Get-VerifiedArchive($url,$file,$hash){
 if(!(Test-Path -LiteralPath $file)){
  # Una descarga cortada no llega a ocupar el nombre definitivo.
  & "$env:WINDIR\System32\curl.exe" -fsSL --retry 5 --retry-delay 2 --retry-connrefused -o "$file.tmp" $url
  if($LASTEXITCODE){throw "Descarga: $url"}
  if((Get-FileHash "$file.tmp").Hash -ne $hash){throw "Hash incorrecto: $file.tmp"}
  Move-Item -LiteralPath "$file.tmp" $file
 }
 if((Get-FileHash $file).Hash -ne $hash){throw "Hash incorrecto: $file"}
}
Get-VerifiedArchive 'https://github.com/electron/electron/releases/download/v45.8.2/electron-v45.8.2-win32-x64.zip' "$Cache\electron.zip" '995589212D0DACeb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3'
Get-VerifiedArchive 'https://github.com/electron-userland/electron-builder-binaries/releases/download/nsis-3.0.4.1/nsis-3.0.4.1.7z' "$Cache\nsis.7z" '9877DF902530F96357D13A7A31AE2B9DF67F48B11FFC9A1700A7C961574EC5FA'
if(!(Test-Path "$Cache\nsis\Bin\makensis.exe")){
 npm.cmd install --prefix $Cache --no-audit --no-fund --ignore-scripts 7zip-bin@5.2.0
 $z="$Cache\node_modules\7zip-bin\win\x64\7za.exe"
 if((Get-FileHash $z).Hash -ne 'B0CFDEAF429F5CC53F85123DD8F5A5FEB92C19D31AA34DF257EDF9A26BE05F95'){throw '7zip'}
 & $z x "$Cache\nsis.7z" "-o$Cache\nsis"
}
if(!(Test-Path 'ui\node_modules\esbuild')){
 npm.cmd ci --prefix ui --ignore-scripts --no-audit --no-fund
 if($LASTEXITCODE){throw 'UI dependencies'}
}
node ui/build.cjs
if($LASTEXITCODE){throw 'UI build'}
# Rust propio de la cache, con version fija. No toca el Rust que tenga el equipo.
$rust='1.101.0-x86_64-pc-windows-gnu'
$env:RUSTUP_HOME="$Cache\rustup"
$env:CARGO_HOME="$Cache\cargo"
$env:RUSTUP_TOOLCHAIN=$rust
$env:RUSTUP_INIT_SKIP_PATH_CHECK='yes'
if(!(Test-Path "$Cache\rustup\toolchains\$rust\bin\cargo.exe")){
 Get-VerifiedArchive 'https://static.rust-lang.org/rustup/archive/1.29.4/x86_64-pc-windows-gnu/rustup-init.exe' "$Cache\rustup-init.exe" '3363F8D4543CB7FC4FCCD01ACFD3CAB48D17D6C2243E4FD8E8CC82DB71AD5DEF'
 & "$Cache\rustup-init.exe" -y --no-modify-path --profile minimal --default-host x86_64-pc-windows-gnu --default-toolchain $rust
 if($LASTEXITCODE){throw 'Rust'}
}
# De w64devkit solo hacen falta as y dlltool.
if(!(Test-Path "$Cache\bin\as.exe") -or !(Test-Path "$Cache\bin\dlltool.exe")){
 Get-VerifiedArchive 'https://github.com/skeeto/w64devkit/releases/download/v2.12.1/w64devkit-x64-2.12.1.7z.exe' "$Cache\toolchain.7z.exe" '4B83A2D99084CD47A63D7845CFCF6CB21423A2B941EF59F7B17D152D82E3333A'
 & "$Cache\node_modules\7zip-bin\win\x64\7za.exe" e "$Cache\toolchain.7z.exe" "-o$Cache\bin" 'w64devkit\bin\as.exe' 'w64devkit\bin\dlltool.exe' -y
 if($LASTEXITCODE -gt 1 -or !(Test-Path "$Cache\bin\dlltool.exe")){throw 'w64devkit'}
}
$env:PATH="$Cache\bin;$Cache\cargo\bin;$env:PATH"
$env:CARGO_TARGET_DIR="$Cache\rust-target"
$env:CARGO_ENCODED_RUSTFLAGS="--remap-path-prefix=$env:USERPROFILE=/user"+[char]31+"--remap-path-prefix=$Cache=/build"+[char]31+"--remap-path-prefix=$PSScriptRoot=/source"
cargo build --manifest-path native/Cargo.toml --release --locked
if($LASTEXITCODE){throw 'Rust build'}
$dist=Join-Path $Cache ('pkg-'+[guid]::NewGuid().ToString('N').Substring(0,7))
Expand-Archive "$Cache\electron.zip" $dist
Rename-Item -LiteralPath "$dist\electron.exe" -NewName 'Browscreen.exe'
New-Item -ItemType Directory "$dist\resources\app" | Out-Null
foreach($file in 'main.js','server.js','cast.js','pixels.js','idle.js','obs.js','deck.js','deck.html','cast.json','updates.js','channel.json','license.js','license.json','languages.js','qrcode.js','pc.html','tv.html','icon.ico','icon.png','favicon.ico','touch.png','package.json'){
 Copy-Item "app\$file" "$dist\resources\app"
}
$channel=Get-Content app/channel.json -Raw | ConvertFrom-Json
if(($channel.feed -or $channel.publicKey) -and (!$SigningThumbprint -or !$channel.publicKey -or $channel.feed -notmatch '^https://')){throw 'Canal incompleto o sin firma'}
$license=Get-Content app/license.json -Raw | ConvertFrom-Json
if($SigningThumbprint -and ($license.url -notmatch '^https://' -or !$license.publicKey)){throw 'Una version firmada necesita el servicio de licencias real'}
if($license.url -notmatch '^https://'){Write-Warning "Licencias contra $($license.url). Solo sirve en este equipo"}
Copy-Item "$Cache\rust-target\release\browscreen-engine.exe" "$dist\resources"
Set-BetaSignature "$dist\resources\browscreen-engine.exe"
Copy-Item licenses "$dist\resources" -Recurse
# La biblioteca estandar de Rust va dentro del motor. Sus avisos vienen con la version fijada.
Copy-Item "$Cache\rustup\toolchains\$rust\share\doc\rust\COPYRIGHT-library.html" "$dist\resources\licenses\Rust-standard-library.html"
$csc="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
# Sustituye el icono y el nombre de Electron que muestra Windows. El nombre de salida queda en los datos de version.
New-Item -ItemType Directory -Force "$Cache\brand" | Out-Null
$info=@('using System.Reflection;')+@{AssemblyTitle='Browscreen';AssemblyProduct='Browscreen';AssemblyCompany='Browscreen';AssemblyCopyright='Browscreen';AssemblyFileVersion="$version.0";AssemblyInformationalVersion=$version}.GetEnumerator().ForEach({'[assembly:'+$_.Key+'("'+$_.Value+'")]'})
$info | Set-Content "$Cache\brand\version.cs" -Encoding UTF8
& $csc /nologo /target:exe /platform:x64 /win32icon:app\icon.ico "/out:$Cache\brand\Browscreen.exe" Brand.cs "$Cache\brand\version.cs"
if($LASTEXITCODE){throw 'Brand.cs'}
& "$Cache\brand\Browscreen.exe" "$dist\Browscreen.exe"
if($LASTEXITCODE){throw 'Icono de Browscreen.exe'}
& $csc /nologo /target:exe /platform:x64 "/out:$dist\resources\Audio.exe" Audio.cs
if($LASTEXITCODE){throw 'Audio.cs'}
& $csc /nologo /target:winexe /platform:x64 /win32manifest:driver.manifest /win32icon:app\icon.ico /resource:driver\MttVDD.cat,MttVDD.cat /resource:driver\MttVDD.dll,MttVDD.dll /resource:driver\MttVDD.inf,MttVDD.inf /resource:driver\win10\MttVDD.cat,win10.MttVDD.cat /resource:driver\win10\MttVDD.dll,win10.MttVDD.dll /resource:driver\win10\MttVDD.inf,win10.MttVDD.inf /resource:driver\nefconc.exe,nefconc.exe "/out:$dist\resources\MonitorSetup.exe" Driver.cs
if($LASTEXITCODE){throw 'Driver.cs'}
& $csc /nologo /target:exe /platform:x64 "/out:$dist\resources\Desktop.exe" Desktop.cs
if($LASTEXITCODE){throw 'Desktop.cs'}
& $csc /nologo /target:exe /platform:x64 "/out:$dist\resources\Keys.exe" Keys.cs
if($LASTEXITCODE){throw 'Keys.cs'}
& $csc /nologo /target:exe /platform:x64 /win32icon:app\icon.ico "/out:$dist\resources\Network.exe" Network.cs
if($LASTEXITCODE){throw 'Network.cs'}
Set-BetaSignature "$dist\resources\Desktop.exe"
Set-BetaSignature "$dist\resources\Network.exe"
Set-BetaSignature "$dist\resources\Keys.exe"
Set-BetaSignature "$dist\Browscreen.exe"
Set-BetaSignature "$dist\resources\Audio.exe"
Set-BetaSignature "$dist\resources\MonitorSetup.exe"
$lines=@(Get-ChildItem $dist -Recurse -File | ForEach-Object {'Delete "$INSTDIR\'+$_.FullName.Substring($dist.Length+1)+'"'})
$lines+=@(Get-ChildItem $dist -Recurse -Directory | Sort-Object {$_.FullName.Length} -Descending | ForEach-Object {'RMDir "$INSTDIR\'+$_.FullName.Substring($dist.Length+1)+'"'})
$lines | Set-Content "$Cache\list.nsh" -Encoding ASCII
$dist | Set-Content "$Cache\last.txt"
$nsis="$Cache\nsis\Bin\makensis.exe"
$flags=@('/V2','/INPUTCHARSET','UTF8',"/DVERSION=$version","/DDIST=$dist","/DLIST=$Cache\list.nsh")
if($SigningThumbprint){
 # NSIS 3.0.4.1 no admite !uninstfinalize. La primera pasada solo escribe el desinstalador.
 $stage=New-Item -ItemType Directory -Path (Join-Path $Cache ('uninstaller-'+[guid]::NewGuid()))
 $generator=Join-Path $stage.FullName 'generate.exe'
 $uninstaller=Join-Path $stage.FullName 'Uninstall.exe'
 & $nsis @flags "/DGENERATOR=$generator" setup.nsi
 if($LASTEXITCODE){throw 'NSIS generator'}
 $job=Start-Process -FilePath $generator -ArgumentList '/S' -WindowStyle Hidden -Wait -PassThru
 if($job.ExitCode -or !(Test-Path -LiteralPath $uninstaller)){throw 'Uninstaller generation'}
 Set-BetaSignature $uninstaller
 $flags+="/DSIGNED_UNINSTALLER=$uninstaller"
}
& $nsis @flags setup.nsi
if($LASTEXITCODE){throw 'NSIS'}
Set-BetaSignature (Resolve-Path $setup).Path
(Get-FileHash $setup).Hash | Set-Content ..\SHA256.txt -Encoding ascii
