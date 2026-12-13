param(
    [int]$SmokeTestSeconds = 0,
    [switch]$OpenChrome = $true
)

$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$LogsDir = Join-Path $RootDir ".logs"
if (!(Test-Path $LogsDir)) {
    New-Item -ItemType Directory -Path $LogsDir | Out-Null
}

function Get-LanIp {
    try {
        $ip = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
            Where-Object {
                $_.InterfaceAlias -notmatch 'Loopback|vEthernet|WSL|Docker' -and
                $_.IPAddress -notmatch '^169\.254' -and
                $_.IPAddress -ne '127.0.0.1'
            } |
            Select-Object -First 1 -ExpandProperty IPAddress
        if ($ip) { return $ip }
    } catch {}
    return "localhost"
}

function Test-PortListening([int]$Port) {
    try {
        $client = New-Object System.Net.Sockets.TcpClient
        $async = $client.BeginConnect("127.0.0.1", $Port, $null, $null)
        $ok = $async.AsyncWaitHandle.WaitOne(250, $false)
        if ($ok) {
            $client.EndConnect($async)
            $client.Close()
            return $true
        }
        $client.Close()
    } catch {}
    return $false
}

function Get-FreePort([int]$StartPort, [int]$MaxTries = 20) {
    for ($p = $StartPort; $p -lt ($StartPort + $MaxTries); $p++) {
        if (!(Test-PortListening $p)) {
            return $p
        }
    }
    return $StartPort
}

function Ensure-Deps([string]$Dir, [string]$Name) {
    if (!(Test-Path (Join-Path $Dir "node_modules"))) {
        Write-Host "Installing dependencies for $Name..." -ForegroundColor Yellow
        Push-Location $Dir
        try {
            npm install
        } finally {
            Pop-Location
        }
    }
}

$LanIp = Get-LanIp
$BackendDir = Join-Path $RootDir "backend"
$MobileDir = Join-Path $RootDir "mobile-app"
$LandingDir = Join-Path $RootDir "web-landing"

$BackendPort = 5000
$ExpoPort = Get-FreePort 8081
$LandingPort = Get-FreePort 3000

Write-Host ""
Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "  JustUs - Starting Backend, App & Landing Site   " -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "Detected LAN IP: $LanIp" -ForegroundColor Gray

if (!(Test-Path (Join-Path $BackendDir ".env"))) {
    Write-Host "[WARN] backend\.env is missing. Backend will fail without MONGODB_URI, JWT_SECRET, etc." -ForegroundColor Yellow
}
Ensure-Deps $BackendDir "backend"
Ensure-Deps $MobileDir "mobile-app"

# Lightweight static server for web-landing in TEMP
$LandingServerScript = Join-Path $env:TEMP "justus-landing-server.js"
@'
const http = require("http");
const fs = require("fs");
const path = require("path");

const root = process.argv[2];
const port = Number(process.argv[3]) || 3000;
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".json": "application/json",
};

http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  let filePath = path.join(root, urlPath === "/" ? "index.html" : urlPath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(root, "index.html");
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { "Content-Type": mime[ext] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
}).listen(port, "0.0.0.0", () => {
  console.log(`Landing page serving ${root} on http://localhost:${port}`);
});
'@ | Set-Content -Path $LandingServerScript -Encoding UTF8

$BackendOut = Join-Path $LogsDir "backend.out.log"
$BackendErr = Join-Path $LogsDir "backend.err.log"
$MobileOut = Join-Path $LogsDir "mobile-app.out.log"
$MobileErr = Join-Path $LogsDir "mobile-app.err.log"
$LandingOut = Join-Path $LogsDir "landing.out.log"
$LandingErr = Join-Path $LogsDir "landing.err.log"
Remove-Item $BackendOut, $BackendErr, $MobileOut, $MobileErr, $LandingOut, $LandingErr -ErrorAction SilentlyContinue

$Procs = @()
$VisibleMode = ($SmokeTestSeconds -le 0)

try {
    # 1. Start Backend (Port 5000)
    if (Test-PortListening $BackendPort) {
        Write-Host "[SKIP] Port $BackendPort is already in use (Backend assumed running)." -ForegroundColor Yellow
    } else {
        Write-Host "Starting Backend (port $BackendPort)..." -ForegroundColor Green
        if ($VisibleMode) {
            $BackendProc = Start-Process -FilePath "cmd.exe" `
                -ArgumentList "/k title JustUs Backend (Port $BackendPort) && npx ts-node-dev --respawn --transpile-only src/server.ts" `
                -WorkingDirectory $BackendDir `
                -PassThru
        } else {
            $BackendProc = Start-Process -FilePath "cmd.exe" `
                -ArgumentList "/c npx ts-node-dev --respawn --transpile-only src/server.ts" `
                -WorkingDirectory $BackendDir `
                -WindowStyle Hidden `
                -PassThru `
                -RedirectStandardOutput $BackendOut `
                -RedirectStandardError $BackendErr
        }
        $Procs += @{ Name = "Backend"; Proc = $BackendProc; Port = $BackendPort; ErrLog = $BackendErr; OutLog = $BackendOut }
    }

    # 2. Start Landing Website
    Write-Host "Starting Landing Website (port $LandingPort)..." -ForegroundColor Green
    if ($VisibleMode) {
        $LandingProc = Start-Process -FilePath "cmd.exe" `
            -ArgumentList "/k title JustUs Landing Website (Port $LandingPort) && node `"$LandingServerScript`" `"$LandingDir`" $LandingPort" `
            -WorkingDirectory $LandingDir `
            -PassThru
    } else {
        $LandingProc = Start-Process -FilePath "node" `
            -ArgumentList "`"$LandingServerScript`" `"$LandingDir`" $LandingPort" `
            -WorkingDirectory $LandingDir `
            -WindowStyle Hidden `
            -PassThru `
            -RedirectStandardOutput $LandingOut `
            -RedirectStandardError $LandingErr
    }
    $Procs += @{ Name = "Landing Site"; Proc = $LandingProc; Port = $LandingPort; ErrLog = $LandingErr; OutLog = $LandingOut }

    # 3. Start Mobile + Expo Web App
    Write-Host "Starting Expo App + Web (port $ExpoPort)..." -ForegroundColor Green
    $ApiDevUrl = "http://${LanIp}:${BackendPort}/api"
    if ($VisibleMode) {
        $MobileProc = Start-Process -FilePath "cmd.exe" `
            -ArgumentList "/k title JustUs Expo App (Port $ExpoPort) && set EXPO_PUBLIC_API_URL_DEV=$ApiDevUrl&& set NODE_OPTIONS=--max-old-space-size=4096&& npx expo start --web --port $ExpoPort --max-workers 2" `
            -WorkingDirectory $MobileDir `
            -PassThru
    } else {
        $MobileProc = Start-Process -FilePath "cmd.exe" `
            -ArgumentList "/c set EXPO_PUBLIC_API_URL_DEV=$ApiDevUrl&& set NODE_OPTIONS=--max-old-space-size=4096&& npx expo start --web --port $ExpoPort --max-workers 2" `
            -WorkingDirectory $MobileDir `
            -WindowStyle Hidden `
            -PassThru `
            -RedirectStandardOutput $MobileOut `
            -RedirectStandardError $MobileErr
    }
    $Procs += @{ Name = "Expo App"; Proc = $MobileProc; Port = $ExpoPort; ErrLog = $MobileErr; OutLog = $MobileOut }

    Write-Host "Waiting for services to become ready..." -ForegroundColor Gray
    $Deadline = (Get-Date).AddSeconds(25)
    while ((Get-Date) -lt $Deadline) {
        $allReady = $true
        foreach ($item in $Procs) {
            if (!(Test-PortListening $item.Port) -and !$item.Proc.HasExited) {
                $allReady = $false
            }
        }
        if ($allReady) { break }
        Start-Sleep -Seconds 1
    }

    Write-Host ""
    Write-Host "==================== SERVICE STATUS & LINKS ====================" -ForegroundColor Cyan

    $backendUp = Test-PortListening $BackendPort
    $landingUp = Test-PortListening $LandingPort
    $expoUp    = Test-PortListening $ExpoPort

    if ($backendUp) {
        Write-Host "  [UP]   Backend API     : http://localhost:$BackendPort" -ForegroundColor Green
        Write-Host "         Health Check    : http://localhost:${BackendPort}/health" -ForegroundColor Green
        Write-Host "         LAN API         : http://${LanIp}:${BackendPort}/api" -ForegroundColor DarkGreen
    } else {
        Write-Host "  [DOWN] Backend API     : http://localhost:$BackendPort (check the JustUs Backend window)" -ForegroundColor Red
    }

    if ($expoUp) {
        Write-Host "  [UP]   App (Web UI)    : http://localhost:$ExpoPort" -ForegroundColor Green
        Write-Host "         Expo LAN (Phone): exp://${LanIp}:$ExpoPort" -ForegroundColor DarkGreen
        Write-Host "         API Target      : http://${LanIp}:${BackendPort}/api" -ForegroundColor DarkGreen
    } else {
        Write-Host "  [DOWN] App (Web UI)    : http://localhost:$ExpoPort (check the JustUs Expo App window)" -ForegroundColor Red
    }

    if ($landingUp) {
        Write-Host "  [UP]   Landing Website : http://localhost:$LandingPort" -ForegroundColor Green
        Write-Host "         LAN Website     : http://${LanIp}:$LandingPort" -ForegroundColor DarkGreen
    } else {
        Write-Host "  [DOWN] Landing Website : http://localhost:$LandingPort (check the JustUs Landing window)" -ForegroundColor Red
    }

    Write-Host ""
    Write-Host "  [NOTE] web/ & frontend-web/ are incomplete and not started." -ForegroundColor Yellow
    Write-Host "================================================================" -ForegroundColor Cyan

    if ($VisibleMode -and $OpenChrome) {
        $ChromeExe = "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
        if (Test-Path $ChromeExe) {
            $Urls = @()
            if ($landingUp) { $Urls += "http://localhost:$LandingPort" }
            if ($expoUp)    { $Urls += "http://localhost:$ExpoPort" }
            if ($backendUp) { $Urls += "http://localhost:${BackendPort}/health" }
            if ($Urls.Count -gt 0) {
                Start-Process $ChromeExe -ArgumentList $Urls | Out-Null
            }
        }
    }

    if ($SmokeTestSeconds -gt 0) {
        Start-Sleep -Seconds $SmokeTestSeconds
        return
    }

    Write-Host ""
    Write-Host "Visible service windows are open. Press Ctrl+C here to stop all started services..." -ForegroundColor Yellow

    while ($true) {
        Start-Sleep -Seconds 2
    }
} finally {
    Write-Host ""
    Write-Host "Stopping started services..." -ForegroundColor Yellow
    foreach ($item in $Procs) {
        if ($item.Proc -and !$item.Proc.HasExited) {
            & taskkill /PID $item.Proc.Id /T /F 2>$null | Out-Null
        }
    }
    Write-Host "All started services stopped." -ForegroundColor Green
}
