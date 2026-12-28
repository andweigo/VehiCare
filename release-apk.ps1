# Builds a signed VehiCare APK with "gradlew assembleRelease". Start it with release-apk.bat.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

$keyDir = Join-Path $HOME 'VehiCare-key'
$keyFile = Join-Path $keyDir 'vehicare-release.keystore'

$keytool = @(
    $(if ($env:JAVA_HOME) { Join-Path $env:JAVA_HOME 'bin/keytool.exe' }),
    "$env:ProgramFiles/Android/Android Studio/jbr/bin/keytool.exe",
    (Get-Command keytool -ErrorAction SilentlyContinue).Source
) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if (-not $keytool) { throw 'Java was not found. Install Android Studio or JDK 17 first.' }

if (-not $env:JAVA_HOME) { $env:JAVA_HOME = Split-Path (Split-Path $keytool) }

function Read-Password($text) {
    [Net.NetworkCredential]::new('', (Read-Host $text -AsSecureString)).Password
}

try {
    if (Test-Path $keyFile) {
        $env:VEHICARE_KEYSTORE_PASSWORD = Read-Password 'Signing key password'
    } else {
        Write-Host 'First time: choose a password for your private signing key.'
        Write-Host 'Write it down. If you lose it, you can no longer update the app.'
        $env:VEHICARE_KEYSTORE_PASSWORD = Read-Password 'New password (6 or more characters)'
        if ($env:VEHICARE_KEYSTORE_PASSWORD.Length -lt 6) { throw 'The password is too short.' }
        if ($env:VEHICARE_KEYSTORE_PASSWORD -cne (Read-Password 'Type it again')) { throw 'The two passwords are different.' }
        New-Item -ItemType Directory -Force $keyDir | Out-Null
        & $keytool -genkeypair -keystore $keyFile -alias vehicare -keyalg RSA -keysize 2048 -validity 10000 -storetype PKCS12 -storepass:env VEHICARE_KEYSTORE_PASSWORD -dname 'CN=VehiCare'
        if ($LASTEXITCODE) { throw 'The signing key could not be created.' }
    }

    $sha1 = & $keytool -list -v -keystore $keyFile -alias vehicare -storepass:env VEHICARE_KEYSTORE_PASSWORD | Select-String 'SHA1:'
    if (-not $sha1) { throw 'Wrong password for the signing key.' }

    npm install
    if ($LASTEXITCODE) { throw 'npm install failed.' }

    $env:VEHICARE_KEYSTORE_FILE = $keyFile
    $env:VEHICARE_KEY_ALIAS = 'vehicare'
    Set-Location android
    ./gradlew.bat assembleRelease
    if ($LASTEXITCODE) { throw 'The build failed. Read the messages above.' }
    Set-Location ..

    Copy-Item android/app/build/outputs/apk/release/app-release.apk vehicare.apk -Force
    Write-Host ''
    Write-Host "DONE. Your APK: $PSScriptRoot\vehicare.apk"
    Write-Host "Add this to Firebase, or Google sign-in will not work: $($sha1.Line.Trim())"
    Write-Host "Back up this folder: $keyDir"
} finally {
    Remove-Item Env:VEHICARE_KEYSTORE_PASSWORD -ErrorAction SilentlyContinue
}
