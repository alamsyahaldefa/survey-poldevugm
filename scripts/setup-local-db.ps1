# Creates the local development database and app role on a native PostgreSQL install,
# then writes DATABASE_URL to .env. Run from the repo root:
#   powershell -ExecutionPolicy Bypass -File scripts\setup-local-db.ps1
# Prompts for the `postgres` superuser password (via psql) and a new password for the app role.

param(
  [string]$PgBin = 'C:\Program Files\PostgreSQL\19\bin',
  [string]$DbName = 'survei_kementrans',
  [string]$AppUser = 'survei',
  [int]$Port = 5432
)

$ErrorActionPreference = 'Stop'
$psql = Join-Path $PgBin 'psql.exe'
if (-not (Test-Path $psql)) { throw "psql not found at $psql" }

$secure = Read-Host "New password for role '$AppUser' (letters/digits only)" -AsSecureString
$plain = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
  [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
if ($plain -notmatch '^[A-Za-z0-9]{12,}$') { throw 'Use at least 12 letters/digits.' }

$sql = @"
DO `$`$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '$AppUser') THEN
    CREATE ROLE $AppUser LOGIN PASSWORD '$plain' CREATEDB;
  ELSE
    ALTER ROLE $AppUser WITH LOGIN PASSWORD '$plain' CREATEDB;
  END IF;
END `$`$;
SELECT 'CREATE DATABASE $DbName OWNER $AppUser'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '$DbName')\gexec
"@

Write-Host "Connecting as 'postgres' (enter its password when asked)..."
$sql | & $psql -U postgres -h localhost -p $Port -d postgres -v ON_ERROR_STOP=1 -q
if ($LASTEXITCODE -ne 0) { throw 'psql failed' }

$url = "postgresql://${AppUser}:${plain}@localhost:${Port}/${DbName}?schema=public"
$envPath = Join-Path (Get-Location) '.env'
$lines = @()
if (Test-Path $envPath) { $lines = Get-Content $envPath | Where-Object { $_ -notmatch '^DATABASE_URL=' } }
$lines += "DATABASE_URL=`"$url`""
[IO.File]::WriteAllLines($envPath, [string[]]$lines, (New-Object Text.UTF8Encoding $false))
Write-Host "Done. Database '$DbName' and role '$AppUser' ready; DATABASE_URL written to .env"
