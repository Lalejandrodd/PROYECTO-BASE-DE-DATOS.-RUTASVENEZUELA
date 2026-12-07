<#
.SYNOPSIS
  Ejecuta en orden los scripts SQL de RutasVenezuela sobre PostgreSQL usando database/.env.
.EXAMPLE
  npm run db:setup
  .\database\run.ps1 -PgUser postgres -PgPort 5432
#>
param(
  [string]$PgHost = $env:DB_HOST,
  [string]$PgPort = $env:DB_PORT,
  [string]$PgDb   = $env:DB_NAME,
  [string]$PgUser = $env:DB_USER,
  [string]$PgPassword = $env:PGPASSWORD
)

$ErrorActionPreference = "Stop"
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$envFile = Join-Path $dir ".env"

# Cargar variables desde database/.env si existe
if (Test-Path $envFile) {
  Get-Content -Path $envFile -Encoding UTF8 | ForEach-Object {
    $line = $_.Trim()
    if (-not $line -or $line.StartsWith("#")) { return }

    $idx = $line.IndexOf("=")
    if ($idx -le 0) { return }

    $key = $line.Substring(0, $idx).Trim()
    $val = $line.Substring($idx + 1).Trim()

    # Quitar comillas envolventes si las tiene
    if (($val.StartsWith('"') -and $val.EndsWith('"')) -or ($val.StartsWith("'") -and $val.EndsWith("'"))) {
      if ($val.Length -ge 2) {
        $val = $val.Substring(1, $val.Length - 2)
      }
    }

    Set-Item -Path "Env:$key" -Value $val
  }
}

# Resolver valores finales (parámetros explícitos > variables de entorno/.env > valores por defecto)
if (-not $PgHost)     { $PgHost     = if ($env:DB_HOST) { $env:DB_HOST } else { "localhost" } }
if (-not $PgPort)     { $PgPort     = if ($env:DB_PORT) { $env:DB_PORT } else { "5432" } }
if (-not $PgDb)       { $PgDb       = if ($env:DB_NAME) { $env:DB_NAME } else { "rutasvenezuela" } }
if (-not $PgUser)     { $PgUser     = if ($env:DB_USER) { $env:DB_USER } else { "postgres" } }
if (-not $PgPassword) { $PgPassword = $env:PGPASSWORD }

if ($PgPassword) {
  $env:PGPASSWORD = $PgPassword
}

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

Write-Host "==> 00_roles_y_bd.sql (superusuarios y BD '$PgDb')..." -ForegroundColor Cyan
& $psql -v ON_ERROR_STOP=1 -h $PgHost -p $PgPort -U $PgUser -d postgres -f (Join-Path $dir "00_roles_y_bd.sql")
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$scripts = Get-ChildItem -Path $dir -Filter "*.sql" |
           Where-Object { $_.Name -match '^(0[1-9]|1[0-5])_.*\.sql$' } |
           Sort-Object Name

foreach ($s in $scripts) {
  Write-Host "==> Ejecutando $($s.Name)..." -ForegroundColor Green
  & $psql -v ON_ERROR_STOP=1 -h $PgHost -p $PgPort -U $PgUser -d $PgDb -f $s.FullName
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

Write-Host "`nBase de datos '$PgDb' inicializada correctamente." -ForegroundColor Cyan
Write-Host "Superusuarios disponibles: luis_admin (1010), lilian_admin (2020), andres_admin (3030), rutas_admin (1010)" -ForegroundColor Yellow