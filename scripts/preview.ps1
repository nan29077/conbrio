param([switch]$Stop, [switch]$Mobile)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $projectRoot
$port = 3096
$base = "http://127.0.0.1:$port"
$runtime = Join-Path $projectRoot 'var'
$ownerFile = Join-Path $runtime 'preview.token'
function Get-PreviewHealth {
  try { return Invoke-RestMethod "$base/health" -TimeoutSec 2 -ErrorAction Stop } catch { return $null }
}
if ($Stop) {
  $health = Get-PreviewHealth
  if (-not $health) { Write-Host 'Preview is already stopped.'; exit 0 }
  if ($health.service -ne 'conbrio' -or !(Test-Path -LiteralPath $ownerFile)) { throw 'Port 3096 belongs to another process. No process was stopped.' }
  $previewProcess = Get-Process -Id ([int]$health.pid) -ErrorAction Stop
  $headers = @{ 'X-Conbrio-Stop' = (Get-Content -Raw -LiteralPath $ownerFile).Trim() }
  Invoke-RestMethod "$base/internal/stop" -Method Post -Headers $headers -TimeoutSec 5 | Out-Null
  if ($previewProcess.WaitForExit(10000)) { Write-Host 'Conbrio preview stopped.'; exit 0 }
  throw 'Shutdown did not finish within the timeout.'
}
$health = Get-PreviewHealth
if ($Mobile) {
  $lanAddress = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway } |
    Sort-Object { $_.NetIPv4Interface.InterfaceMetric } |
    ForEach-Object { $_.IPv4Address.IPAddress } |
    Where-Object { $_ -match '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)' } | Select-Object -First 1
  if (!$lanAddress) { throw 'No private LAN interface with a default gateway was found.' }
  $mobileOrigin = "http://${lanAddress}:$port"
  if ($health -and $health.mobileOrigin -ne $mobileOrigin) {
    & $PSCommandPath -Stop
    if ($LASTEXITCODE -ne 0) { throw 'Could not stop the existing preview.' }
    $health = $null
  }
  $env:CONBRIO_MOBILE_HOST = $lanAddress
}
if (!$health) {
  $node = (Get-Command node -ErrorAction Stop).Source
  $nodeVersion = [Version]((& $node -p 'process.versions.node').Trim())
  if ($nodeVersion -lt [Version]'24.12.0') { throw 'Install Node.js 24.12 or newer.' }
  if (!(Test-Path -LiteralPath (Join-Path $projectRoot 'node_modules/qrcode/package.json'))) {
    & npm.cmd ci --omit=dev
    if ($LASTEXITCODE -ne 0) { throw 'npm ci failed.' }
  }
  [void][IO.Directory]::CreateDirectory($runtime)
  $secret = [Guid]::NewGuid().ToString('N') + [Guid]::NewGuid().ToString('N')
  $env:CONBRIO_STOP_TOKEN = $secret
  $env:PORT = "$port"
  $env:HOST = '127.0.0.1'
  $child = Start-Process -FilePath $node -ArgumentList '--env-file-if-exists=.env','src/server.ts' -WorkingDirectory $projectRoot -WindowStyle Hidden -RedirectStandardOutput (Join-Path $runtime 'preview.log') -RedirectStandardError (Join-Path $runtime 'preview-error.log') -PassThru
  for ($i=0; $i -lt 45; $i++) {
    if ($child.HasExited) { throw "Preview failed to start. See var/preview-error.log." }
    $health = Get-PreviewHealth
    if ($health.service -eq 'conbrio' -and $health.pid -eq $child.Id) { break }
    Start-Sleep -Milliseconds 200
  }
  if ($health.pid -ne $child.Id) { throw 'Preview health check failed.' }
  [IO.File]::WriteAllText($ownerFile, $secret)
}
if ($health.service -ne 'conbrio') { throw 'Port 3096 is in use.' }
Write-Host "Conbrio preview: $base"
if ($Mobile) {
  if ($health.mobileOrigin -ne $mobileOrigin) { throw 'Mobile preview did not start. Check the demo environment.' }
  Write-Host "Mobile preview: $mobileOrigin"
  if ($env:CONBRIO_NO_BROWSER -ne '1') { Start-Process "$base/mobile-preview" }
} elseif ($env:CONBRIO_NO_BROWSER -ne '1') { Start-Process $base }
