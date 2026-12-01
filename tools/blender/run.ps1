# Runs a Python script in headless Blender and prints its output.
#   powershell -File tools/blender/run.ps1 <script.py> [args...]      (optional: -LogDir <dir> -TimeoutSec <n>)
# Uses the Store build's launcher alias (the only way that build can be started from a shell), or a blender.exe on PATH.
param([Parameter(Mandatory = $true)][string]$Script, [string]$LogDir = "build/blender_log", [int]$TimeoutSec = 900, [Parameter(ValueFromRemainingArguments = $true)][string[]]$Rest)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$exe = (Get-Command blender -ErrorAction SilentlyContinue).Source
if (-not $exe) { $exe = Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps\blender-launcher.exe' }
if (-not (Test-Path $exe)) { Write-Output "Blender not found"; exit 2 }
New-Item -ItemType Directory -Force $LogDir | Out-Null
$LogDir = (Resolve-Path $LogDir).Path
$flag = Join-Path $LogDir 'done.flag'; $log = Join-Path $LogDir 'log.txt'
Remove-Item $flag, $log -ErrorAction SilentlyContinue -Confirm:$false
$argList = @('--background', '--factory-startup', '--python', (Join-Path $here 'boot.py'), '--', $LogDir, (Resolve-Path $Script).Path) + $Rest
$quoted = $argList | ForEach-Object { if ($_ -match '\s') { '"' + $_ + '"' } else { $_ } }
Start-Process -FilePath $exe -ArgumentList $quoted -WindowStyle Hidden | Out-Null
$t0 = Get-Date
while (-not (Test-Path $flag)) {
    if (((Get-Date) - $t0).TotalSeconds -gt $TimeoutSec) { Write-Output "TIMEOUT after $TimeoutSec s"; if (Test-Path $log) { Get-Content $log -Tail 40 }; exit 3 }
    Start-Sleep -Milliseconds 400
}
Get-Content $log
Write-Output ("[blender] " + (Get-Content $flag) + " in " + [int]((Get-Date) - $t0).TotalSeconds + " s")
