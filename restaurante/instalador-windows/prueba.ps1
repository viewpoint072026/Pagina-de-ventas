# Instala, abre, cierra, vuelve a abrir, actualiza y desinstala, sin Node, Docker ni PostgreSQL en el PATH.
$ErrorActionPreference = 'Stop'
$node = (Get-Command node).Source
$instalador = Get-Item "$PSScriptRoot\salida\Instalar-Casa-Lena.exe"
# Con un espacio en la ruta, como una cuenta de Windows llamada «Ana Prueba».
$destino = Join-Path $env:LOCALAPPDATA 'Ana Prueba\CasaLena'
$env:CASALENA_SIN_NAVEGADOR = '1'
$pathOriginal = $env:Path

function Instalar {
  $p = Start-Process $instalador.FullName "/VERYSILENT /SUPPRESSMSGBOXES /DIR=`"$destino`" /LOG=`"$env:TEMP\instalar.log`"" -PassThru -Wait
  if ($p.ExitCode -ne 0) { Get-Content "$env:TEMP\instalar.log" -Tail 40; throw "El instalador termino con $($p.ExitCode)" }
}
function Mostrar-Registros { Get-ChildItem "$destino\datos\registros" -ErrorAction SilentlyContinue | ForEach-Object { "--- $($_.Name)"; Get-Content $_.FullName -Tail 40 } }
function Abrir {
  $env:Path = "$env:SystemRoot\System32;$env:SystemRoot"
  $reloj = [Diagnostics.Stopwatch]::StartNew()
  $script:abierta = Start-Process "$destino\programa\node.exe" "`"$destino\programa\iniciar.js`"" -WorkingDirectory "$destino\programa" -PassThru
  $env:Path = $pathOriginal
  while ($reloj.Elapsed.TotalSeconds -lt 180) {
    if ($script:abierta.HasExited) { Mostrar-Registros; throw 'La pagina se cerro sola' }
    try { if ((Invoke-WebRequest 'http://127.0.0.1:3001/menu' -UseBasicParsing -TimeoutSec 5).Content -match 'Hamburguesa Le') { "Abierta en {0:N0} s" -f $reloj.Elapsed.TotalSeconds; return } } catch {}
    Start-Sleep 1
  }
  Mostrar-Registros; throw 'La pagina no abrio en 3 minutos'
}
function Cerrada {
  Start-Sleep 2
  $quedan = Get-Process node, postgres -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$destino*" }
  if ($quedan) { $quedan | Format-Table Id, Path; throw 'Quedaron programas abiertos' }
  'Se cerro completa'
}
function Cerrar { Start-Process "$destino\programa\node.exe" "`"$destino\programa\iniciar.js`" --cerrar" -Wait; Cerrada }

Instalar
if (-not (Test-Path (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Casa Le*.lnk'))) { throw 'Falta el acceso directo en el escritorio' }
Abrir

# Usa sus propias bibliotecas y no escucha fuera del computador.
$dll = Get-Process postgres | Where-Object { $_.Path -like "$destino*" } | Select-Object -First 1 | ForEach-Object { $_.Modules } | Where-Object ModuleName -eq 'VCRUNTIME140.dll'
if ($dll.FileName -notlike "$destino*") { throw "PostgreSQL usa $($dll.FileName)" }
$ids = (Get-Process node, postgres | Where-Object { $_.Path -like "$destino*" }).Id
$fuera = Get-NetTCPConnection -State Listen | Where-Object { $ids -contains $_.OwningProcess -and $_.LocalAddress -notin '127.0.0.1', '::1' }
if ($fuera) { $fuera | Format-Table; throw 'Hay puertos abiertos a la red' }

& $node "$PSScriptRoot\prueba.mjs"
if ($LASTEXITCODE -ne 0) { Mostrar-Registros; throw 'Fallo la prueba en el navegador' }

Cerrar
Abrir            # segunda vez, con los datos ya creados
# Cierre brusco (como apagar el computador) y vuelta a abrir.
Get-Process node, postgres | Where-Object { $_.Path -like "$destino*" } | Stop-Process -Force
Start-Sleep 2
Abrir
Instalar         # actualizar con la pagina abierta
Cerrada
if (-not (Test-Path "$destino\datos\base\PG_VERSION")) { throw 'La actualizacion borro los datos' }
Abrir
Start-Process "$destino\unins000.exe" '/VERYSILENT /SUPPRESSMSGBOXES' -Wait
Start-Sleep 5
Cerrada
if (Test-Path "$destino\programa") { throw 'La desinstalacion dejo el programa' }
'Todo bien'
