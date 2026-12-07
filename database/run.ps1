<#
.SYNOPSIS
  Ejecuta en orden los scripts SQL de RutasVenezuela (00 a 14) sobre PostgreSQL.
  Lee variables opcionales desde database\.env y pide la clave una sola vez si falta.
.EXAMPLE
  npm run db:setup
  .\database\run.ps1 -PgUser postgres -PgPort 5432
#>
param(
  [string]$PgHost,
  [string]$PgPort,
  [string]$PgDb,
  [string]$PgUser,
  [string]$PgPassword
)

$ErrorActionPreference = "Stop"

$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$envFile = Join-Path $dir ".env"
$dotEnv = @{}

if (Test-Path $envFile) {
  foreach ($line in Get-Content -Path $envFile -Encoding UTF8) {
    $trimmed = $line.Trim()
    if (-not $trimmed -or $trimmed.StartsWith('#')) { continue }
    $idx = $trimmed.IndexOf('=')
    if ($idx -lt 1) { continue }
    $k = $trimmed.Substring(0, $idx).Trim()
    $v = $trimmed.Substring($idx + 1).Trim()
    if (($v.StartsWith('"') -and $v.EndsWith('"')) -or ($v.StartsWith("'") -and $v.EndsWith("'"))) {
      if ($v.Length -ge 2) { $v = $v.Substring(1, $v.Length - 2) }
    }
    $dotEnv[$k] = $v
  }
}

function Resolve-Setting {
  param([string]$CliValue, [string[]]$Keys, [string]$DefaultValue)
  if ($CliValue) { return $CliValue }
  foreach ($k in $Keys) {
    if ($dotEnv.ContainsKey($k) -and $dotEnv[$k]) { return $dotEnv[$k] }
  }
  foreach ($k in $Keys) {
    $envVal = [Environment]::GetEnvironmentVariable($k)
    if ($envVal) { return $envVal }
  }
  return $DefaultValue
}

$PgHost = Resolve-Setting $PgHost @("PGHOST", "DB_HOST") "localhost"
$PgPort = Resolve-Setting $PgPort @("PGPORT", "DB_PORT") "5432"
$PgDb   = Resolve-Setting $PgDb   @("PGDATABASE", "DB_NAME") "rutasvenezuela"
$PgUser = Resolve-Setting $PgUser @("PGUSER") "postgres"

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

$resolvedPassword = Resolve-Setting $PgPassword @("PGPASSWORD", "DB_PASSWORD") ""
if (-not $resolvedPassword) {
  $sec = Read-Host "Contrasena de PostgreSQL para '$PgUser' (se pedira solo una vez)" -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
  try {
    $resolvedPassword = [Runtime.InteropServices.Marshal]::PtrToStringAuto($ptr)
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
  }
}
if ($resolvedPassword) {
  $env:PGPASSWORD = $resolvedPassword
}

Write-Host "==> 00_roles_y_bd.sql (superusuarios y BD '$PgDb')..." -ForegroundColor Cyan
& $psql -v ON_ERROR_STOP=1 -h $PgHost -p $PgPort -U $PgUser -d postgres -f (Join-Path $dir "00_roles_y_bd.sql")
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$scripts = Get-ChildItem -Path $dir -Filter "*.sql" |
           Where-Object { $_.Name -match '^(0[1-9]|1[0-4])_.*\.sql$' } |
           Sort-Object Name

foreach ($s in $scripts) {
  Write-Host "==> Ejecutando $($s.Name)..." -ForegroundColor Green
  & $psql -v ON_ERROR_STOP=1 -h $PgHost -p $PgPort -U $PgUser -d $PgDb -f $s.FullName
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

Write-Host "`nBase de datos '$PgDb' inicializada correctamente." -ForegroundColor Cyan
Write-Host "Superusuarios disponibles: luis_admin (1010), lilian_admin (2020), andres_admin (3030), rutas_admin (1010)" -ForegroundColor Yellow
