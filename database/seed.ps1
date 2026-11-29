<#
.SYNOPSIS
  Carga de forma idempotente los datos de prueba extendidos (13_seed_datos_prueba.sql).
.EXAMPLE
  npm run db:seed
  .\database\seed.ps1
#>
param(
  [string]$PgHost = $env:DB_HOST,
  [string]$PgPort = $env:DB_PORT,
  [string]$PgDb   = $env:DB_NAME,
  [string]$PgUser = $env:DB_USER,
  [string]$PgPassword = $env:DB_PASSWORD,
  [switch]$SoftFail
)

$ErrorActionPreference = "Stop"

$dir  = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $dir
$envFile = Join-Path $root "backend\.env"

# Leer credenciales desde backend/.env si no vienen por entorno/parámetro
if (Test-Path $envFile) {
  Get-Content $envFile | ForEach-Object {
    if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$') {
      $k = $matches[1]
      $v = $matches[2].Trim()
      if ($k -eq "DB_HOST" -and -not $PgHost)         { $PgHost = $v }
      if ($k -eq "DB_PORT" -and -not $PgPort)         { $PgPort = $v }
      if ($k -eq "DB_NAME" -and -not $PgDb)           { $PgDb   = $v }
      if ($k -eq "DB_USER" -and -not $PgUser)         { $PgUser = $v }
      if ($k -eq "DB_PASSWORD" -and -not $PgPassword) { $PgPassword = $v }
    }
  }
}

if (-not $PgHost) { $PgHost = "localhost" }
if (-not $PgPort) { $PgPort = "5432" }
if (-not $PgDb)   { $PgDb   = "rutasvenezuela" }
if (-not $PgUser) { $PgUser = "luis_admin" }

$cmd = Get-Command psql -ErrorAction SilentlyContinue
$psql = if ($cmd) { $cmd.Source } else { $null }
if (-not $psql) {
  $psql = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\psql.exe" -ErrorAction SilentlyContinue |
          Sort-Object FullName -Descending |
          Select-Object -First 1 -ExpandProperty FullName
}
if (-not $psql) {
  Write-Warning "No se encontro psql.exe. Omitiendo carga automatica de datos de prueba."
  if ($SoftFail) { exit 0 } else { exit 1 }
}

if ($PgPassword) {
  $env:PGPASSWORD = $PgPassword
}

$seedSql = Join-Path $dir "13_seed_datos_prueba.sql"
if (-not (Test-Path $seedSql)) {
  Write-Error "No se encontro $seedSql"
  exit 1
}

Write-Host "==> Cargando datos de prueba (13_seed_datos_prueba.sql) en '$PgDb'..." -ForegroundColor Cyan
& $psql -v ON_ERROR_STOP=1 -h $PgHost -p $PgPort -U $PgUser -d $PgDb -f $seedSql
if ($LASTEXITCODE -ne 0) {
  if ($SoftFail) {
    Write-Warning "No se pudieron cargar los datos de prueba automaticamente (ejecuta 'npm run db:setup' si la BD aun no existe)."
    exit 0
  }
  exit $LASTEXITCODE
}

Write-Host "Datos de prueba cargados correctamente." -ForegroundColor Green
