$ErrorActionPreference = 'Stop'

$AppName = 'WayUrban'
$Port = 3000
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$AppDataDir = Join-Path $env:LOCALAPPDATA "QuanApps\$AppName"
$ProfileDir = Join-Path $AppDataDir 'browser-profile'
$OutLog = Join-Path $AppDataDir 'server.out.log'
$ErrLog = Join-Path $AppDataDir 'server.err.log'
$Url = "http://127.0.0.1:$Port"

New-Item -ItemType Directory -Path $AppDataDir -Force | Out-Null
Set-Location $ProjectRoot

function Test-PortListening {
    param([int]$TargetPort)
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $iar = $client.BeginConnect('127.0.0.1', $TargetPort, $null, $null)
        $connected = $iar.AsyncWaitHandle.WaitOne(200, $false)
        if ($connected -and $client.Connected) {
            $client.EndConnect($iar)
            return $true
        }
        return $false
    } catch {
        return $false
    } finally {
        $client.Close()
    }
}

function Find-AppBrowser {
    $candidates = @(
        "$env:ProgramFiles (x86)\Microsoft\Edge\Application\msedge.exe",
        "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
        "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
        "$env:ProgramFiles (x86)\Google\Chrome\Application\chrome.exe",
        "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
    )
    foreach ($path in $candidates) {
        if ($path -and (Test-Path $path)) {
            return $path
        }
    }
    return $null
}

$serverProcess = $null
$startedServer = $false

try {
    if (-not (Test-PortListening -TargetPort $Port)) {
        $env:PORT = "$Port"
        $tsxCli = Join-Path $ProjectRoot 'node_modules\tsx\dist\cli.mjs'
        $serverEntry = Join-Path $ProjectRoot 'server.ts'
        $serverProcess = Start-Process -FilePath 'node.exe' `
            -ArgumentList @($tsxCli, $serverEntry) `
            -WorkingDirectory $ProjectRoot `
            -WindowStyle Hidden `
            -RedirectStandardOutput $OutLog `
            -RedirectStandardError $ErrLog `
            -PassThru
        $startedServer = $true

        $deadline = (Get-Date).AddSeconds(30)
        while ((Get-Date) -lt $deadline) {
            if ($serverProcess.HasExited) {
                throw "Server exited unexpectedly with code $($serverProcess.ExitCode). Check $ErrLog"
            }
            if (Test-PortListening -TargetPort $Port) {
                break
            }
            Start-Sleep -Milliseconds 250
        }
    }

    $browserPath = Find-AppBrowser
    if ($browserPath) {
        $browserArgs = @(
            "--app=$Url",
            "--user-data-dir=$ProfileDir",
            '--no-first-run',
            '--no-default-browser-check'
        )
        $browserProcess = Start-Process -FilePath $browserPath -ArgumentList $browserArgs -PassThru
        if ($browserProcess) {
            $browserProcess.WaitForExit()
        }
    } else {
        Start-Process $Url
    }
} finally {
    if ($startedServer -and $serverProcess -and (-not $serverProcess.HasExited)) {
        & taskkill.exe /PID $serverProcess.Id /T /F 2>$null | Out-Null
    }
}
