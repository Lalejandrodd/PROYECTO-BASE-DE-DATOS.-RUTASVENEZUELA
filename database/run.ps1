<#
.SYNOPSIS
  Ejecuta en orden los scripts SQL de RutasVenezuela (00 a 13) sobre PostgreSQL.
.EXAMPLE
  npm run db:setup
  .\database\run.ps1 -PgUser postgres -PgPort 5432
#>
param(
  [string]$PgHost = $env:DB_HOST,
  [string]$PgPort = $env:DB_PORT,
  [string]$PgDb   = $env:DB_NAME,
  [string]$PgUser = "postgres",
  [string]$PgPassword = $env:PGPASSWORD
)

$ErrorActionPreference = "Stop"

if (-not $PgHost) { $PgHost = "localhost" }
if (-not $PgPort) { $PgPort = "5432" }
if (-not $PgDb)   { $PgDb   = "rutasvenezuela" }

# Localizar psql.exe (PATH o instalacion estandar en Program Files)
$cmd = Get-Command psql -ErrorAction SilentlyContinue
$psql = if ($cmd) { $cmd.Source } else { $null }
if (-not $psql) {
  $psql = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\psql.exe" -ErrorAction SilentlyContinue |
          Sort-Object FullName -Descending |
          Select-Object -First 1 -ExpandProperty FullName
}
if (-not $psql) {
  Write-Error "No se encontro psql.exe. Agrega PostgreSQL\bin al PATH o instalalo."
  exit 1
}

if ($PgPassword) {
  $env:PGPASSWORD = $PgPassword
}

$dir = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "==> 00_roles_y_bd.sql (superusuarios y BD '$PgDb')..." -ForegroundColor Cyan
& $psql -v ON_ERROR_STOP=1 -h $PgHost -p $PgPort -U $PgUser -d postgres -f (Join-Path $dir "00_roles_y_bd.sql")
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$scripts = Get-ChildItem -Path $dir -Filter "*.sql" |
           Where-Object { $_.Name -match '^(0[1-9]|1[0-3])_.*\.sql$' } |
           Sort-Object Name

foreach ($s in $scripts) {
  Write-Host "==> Ejecutando $($s.Name)..." -ForegroundColor Green
  & $psql -v ON_ERROR_STOP=1 -h $PgHost -p $PgPort -U $PgUser -d $PgDb -f $s.FullName
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

Write-Host "`nBase de datos '$PgDb' inicializada correctamente." -ForegroundColor Cyan
Write-Host "Superusuarios disponibles: luis_admin (1010), lilian_admin (2020), andres_admin (3030), rutas_admin (1010)" -ForegroundColor Yellow
