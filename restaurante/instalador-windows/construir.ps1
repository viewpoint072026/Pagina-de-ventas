# Arma Instalar-Casa-Lena.exe. Se corre en Windows con Node 22 e Inno Setup 6, desde restaurante\ y después de "npm ci":
#   powershell -File instalador-windows\construir.ps1
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$raiz = Split-Path $PSScriptRoot
$armado = Join-Path $PSScriptRoot 'armado'
$tmp = Join-Path ([IO.Path]::GetTempPath()) 'casalena-armado'
$postgres = '16.16.0-beta.19'   # paquete npm @embedded-postgres/windows-x64
Remove-Item $armado, $tmp -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory "$armado\programa", "$armado\postgres", $tmp | Out-Null

# API y sitio, con las direcciones locales adentro.
Set-Location $raiz
npm run build -w '@restaurante/api'
$env:NEXT_PUBLIC_API_URL = 'http://localhost:4001'
$env:NEXT_PUBLIC_SITE_URL = 'http://localhost:3001'
npm run build -w '@restaurante/web'
Copy-Item apps\web\.next\standalone "$armado\programa\sitio" -Recurse
Copy-Item apps\web\.next\static "$armado\programa\sitio\apps\web\.next\static" -Recurse

# API con sus dependencias de producción y el motor de Prisma para Windows.
New-Item -ItemType Directory "$tmp\api\apps\api", "$tmp\api\apps\web" | Out-Null
Copy-Item package.json, package-lock.json "$tmp\api"
Copy-Item apps\api\package.json "$tmp\api\apps\api"
Copy-Item apps\web\package.json "$tmp\api\apps\web"
Push-Location "$tmp\api"
npm ci --omit=dev -w '@restaurante/api' --include-workspace-root --ignore-scripts
Pop-Location
Remove-Item "$tmp\api\node_modules\prisma", "$tmp\api\node_modules\typescript", "$tmp\api\node_modules\@restaurante", "$tmp\api\node_modules\.bin" -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory "$armado\programa\api" | Out-Null
Copy-Item "$tmp\api\node_modules" "$armado\programa\api\node_modules" -Recurse
Remove-Item "$armado\programa\api\node_modules\.prisma" -Recurse -Force -ErrorAction SilentlyContinue
Copy-Item node_modules\.prisma "$armado\programa\api\node_modules\.prisma" -Recurse
Get-ChildItem "$armado\programa\api\node_modules" -Recurse -File |
  Where-Object { $_.Name -like 'libquery_engine-*' -or $_.Name -match '\.tmp\d+$' -or ($_.FullName -like '*@prisma*runtime*' -and $_.Name -match 'mysql|sqlite|sqlserver|cockroach') } | Remove-Item -Force
Get-ChildItem "$armado\programa\api\node_modules\argon2\prebuilds" -Directory | Where-Object Name -ne 'win32-x64' | Remove-Item -Recurse -Force
Copy-Item apps\api\dist "$armado\programa\api\dist" -Recurse
Copy-Item apps\api\package.json "$armado\programa\api"
New-Item -ItemType Directory "$armado\programa\api\prisma" | Out-Null
Copy-Item apps\api\prisma\migrations "$armado\programa\api\prisma\migrations" -Recurse

# Programa que abre todo, con su propio Node.
Copy-Item "$PSScriptRoot\archivos\*" "$armado\programa" -Recurse
Push-Location "$armado\programa"
npm ci --omit=dev
Pop-Location
Copy-Item (Get-Command node).Source "$armado\programa\node.exe"

# PostgreSQL portátil: solo lo que se usa.
Push-Location $tmp
npm pack "@embedded-postgres/windows-x64@$postgres" --silent
tar -xzf "embedded-postgres-windows-x64-$postgres.tgz"
Pop-Location
Copy-Item "$tmp\package\native\*" "$armado\postgres" -Recurse
Copy-Item "$tmp\package\LICENSE.md" "$armado\postgres"
Remove-Item "$armado\postgres\bin\wx*.dll", "$armado\postgres\lib\*.lib" -Force

# Bibliotecas de Visual C++ junto a los programas: así no hay que instalarlas en el computador.
$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
$vs = & $vswhere -latest -products * -property installationPath
$crt = Get-ChildItem "$vs\VC\Redist\MSVC\*\x64\Microsoft.VC*.CRT" -Directory | Sort-Object FullName | Select-Object -Last 1
if (-not $crt) { throw 'No se encontraron las bibliotecas redistribuibles de Visual C++' }
foreach ($dll in 'vcruntime140.dll', 'vcruntime140_1.dll', 'msvcp140.dll') {
  Copy-Item "$($crt.FullName)\$dll" "$armado\postgres\bin"
  Copy-Item "$($crt.FullName)\$dll" "$armado\programa"
}

$iscc = "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe"
& $iscc /Q "$PSScriptRoot\casa-lena.iss"
$largo = (Get-ChildItem $armado -Recurse -File | ForEach-Object { $_.FullName.Length - $armado.Length } | Measure-Object -Maximum).Maximum
"Ruta interna más larga: $largo caracteres"
Get-Item "$PSScriptRoot\salida\*.exe" | ForEach-Object { "$($_.Name): {0:N1} MB" -f ($_.Length / 1MB) }
