# Cierra la beta instalada en -Dir antes de actualizar. Solo toca procesos cuyo ejecutable esta en esa carpeta.
param([Parameter(Mandatory)][string]$Dir)
$root=[IO.Path]::GetFullPath($Dir).TrimEnd('\')+'\'
function Get-Own { @(Get-Process | Where-Object { $_.Path -and $_.Path.StartsWith($root,[StringComparison]::OrdinalIgnoreCase) }) }
function Wait-Exit([int]$Seconds,[scriptblock]$Each) {
 $end=(Get-Date).AddSeconds($Seconds)
 while(($own=Get-Own).Count -and (Get-Date) -lt $end){ if($Each){& $Each $own}; Start-Sleep -Milliseconds 400 }
 return !(Get-Own).Count
}
# Windows puede retener los binarios un momento tras salir el ultimo proceso. Sin esta espera la instalacion falla.
function Exit-Unlocked {
 $end=(Get-Date).AddSeconds(15)
 $files=@(Get-ChildItem -LiteralPath $root -Recurse -File -ErrorAction SilentlyContinue | Where-Object { $_.Extension -in '.exe','.dll' })
 foreach($file in $files){
  while($true){
   try{ $s=[IO.File]::Open($file.FullName,'Open','ReadWrite','None'); $s.Close(); break }
   catch{ if((Get-Date) -ge $end){exit 1}; Start-Sleep -Milliseconds 150 }
  }
 }
 exit 0
}
# Cierre normal: detiene la transmision y restaura el sonido.
if(Wait-Exit 10 { param($own) $own | Where-Object { $_.MainWindowHandle -ne 0 } | ForEach-Object { [void]$_.CloseMainWindow() } }){Exit-Unlocked}
# Sin respuesta. Audio.exe se deja para el final: al perder la aplicacion restaura el sonido y sale solo.
Get-Own | Where-Object { $_.ProcessName -ne 'Audio' } | Stop-Process -Force -ErrorAction SilentlyContinue
if(Wait-Exit 6){Exit-Unlocked}
Get-Own | Stop-Process -Force -ErrorAction SilentlyContinue
if(Wait-Exit 4){Exit-Unlocked}
exit 1
