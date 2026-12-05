param([switch]$Stop)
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
if ($env:CONBRIO_NO_BROWSER -ne '1') { Start-Process $base }
