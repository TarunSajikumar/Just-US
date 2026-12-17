param(
    [switch]$Clean
)

# Save original working directory
$originalDir = Get-Location
$repoRoot = $PSScriptRoot

if (-not $env:ANDROID_HOME -and (Test-Path "$env:LOCALAPPDATA\Android\Sdk")) {
    $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
}
if (-not $env:ANDROID_SDK_ROOT -and $env:ANDROID_HOME) {
    $env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
}

try {
    $androidDir = Join-Path $repoRoot "mobile-app\android"
    Set-Location $androidDir

    if ($Clean) {
        Get-ChildItem -Path (Join-Path $repoRoot "mobile-app\node_modules") -Directory -Filter ".cxx" -Recurse -ErrorAction SilentlyContinue |
            Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
        $appCxx = Join-Path $androidDir "app\.cxx"
        if (Test-Path $appCxx) {
            Remove-Item -Path $appCxx -Recurse -Force -ErrorAction SilentlyContinue
        }
        $shortCxxRoot = Join-Path ([System.IO.Path]::GetTempPath()) "jcxx"
        if (Test-Path $shortCxxRoot) {
            Remove-Item -Path $shortCxxRoot -Recurse -Force -ErrorAction SilentlyContinue
        }
    }

    Write-Host "📦 Bundling React Native assets and building Release APK..." -ForegroundColor Cyan
    $env:CMAKE_BUILD_PARALLEL_LEVEL = "1"
    $commonArgs = @(
        "--no-daemon",
        "--no-parallel",
        "--max-workers=1",
        "-Dkotlin.daemon.jvmargs=-Xmx384m -Xms64m -XX:MaxMetaspaceSize=192m -XX:+UseSerialGC",
        "-PreactNativeArchitectures=arm64-v8a",
        "-PsingleCoreNativeBuild=true",
        "-PshortNativeBuild=true"
    )

    .\gradlew.bat --stop | Out-Null
    .\gradlew.bat :app:createBundleReleaseJsAndAssets `
        "-Dorg.gradle.jvmargs=-Xmx896m -Xms128m -XX:MaxMetaspaceSize=320m -XX:+UseSerialGC" `
        @commonArgs
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ JS bundle step failed!" -ForegroundColor Red
        exit $LASTEXITCODE
    }

    .\gradlew.bat --stop | Out-Null
    .\gradlew.bat assembleRelease `
        "-Dorg.gradle.jvmargs=-Xmx1536m -Xms128m -XX:MaxMetaspaceSize=512m -XX:+UseSerialGC" `
        -x lintVitalAnalyzeRelease `
        -x lintVitalReportRelease `
        -x lintVitalRelease `
        @commonArgs

    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ Gradle build failed!" -ForegroundColor Red
        exit $LASTEXITCODE
    }

    $apkDir = Join-Path $repoRoot "mobile-app\android\app\build\outputs\apk\release"
    $apkPath = Join-Path $apkDir "JustUs.apk"
    $fallbackPath = Join-Path $apkDir "app-release.apk"
    $destPath = Join-Path $repoRoot "web-landing\justus.apk"

    if (Test-Path $apkPath) {
        Copy-Item -Path $apkPath -Destination $destPath -Force
        Write-Host "✅ Release APK ($apkPath) successfully copied to: $destPath" -ForegroundColor Green
    } elseif (Test-Path $fallbackPath) {
        Copy-Item -Path $fallbackPath -Destination $destPath -Force
        Write-Host "✅ Release APK ($fallbackPath) successfully copied to: $destPath" -ForegroundColor Green
    } else {
        Write-Host "❌ Could not find the built APK at $apkPath or $fallbackPath" -ForegroundColor Red
        exit 1
    }
} finally {
    Set-Location $originalDir
}
