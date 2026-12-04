$ErrorActionPreference = 'Stop'
$projectDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$pythonPath = Join-Path $projectDir '.venv\Scripts\python.exe'

if (-not (Test-Path -LiteralPath $pythonPath)) {
    Write-Host 'Preparando el entorno Python por primera vez...'
    python -m venv (Join-Path $projectDir '.venv')
}

Write-Host 'Verificando dependencias de Python...'
& $pythonPath -m pip install --disable-pip-version-check -q -r (Join-Path $projectDir 'backend\requirements.txt')
if ($LASTEXITCODE -ne 0) { throw 'No se pudieron instalar las dependencias de Python.' }

Set-Location -LiteralPath $projectDir
Write-Host 'Compilando WallkiHealth...'
npm run build
if ($LASTEXITCODE -ne 0) { throw 'No se pudo compilar el frontend.' }

Write-Host ''
Write-Host 'WallkiHealth listo: http://localhost:5000'
Write-Host 'Presiona Ctrl+C para detener el servidor.'
Write-Host ''
& $pythonPath (Join-Path $projectDir 'backend\app.py')
