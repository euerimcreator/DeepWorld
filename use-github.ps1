# use-github.ps1 - wire git for this sandbox
#
# Usage (from the DeepWorld root):
#   Set-ExecutionPolicy -Scope Process Bypass -Force
#   . .\use-github.ps1
#
# Three fixes:
#   1) SSH: git's bundled MSYS ssh.exe cannot create its signal pipe under the
#      sandbox. Point GIT_SSH at the native Windows OpenSSH client.
#   2) HTTPS: the default schannel backend fails the TLS handshake here.
#      GIT_CONFIG_GLOBAL points at gitconfig.openssl (OpenSSL backend + CA path).
#   3) Flaky transport: the gateway sometimes drops SSH/TLS mid-handshake.
#      Invoke-GitRetry wraps git with 5 backoff retries.

$ErrorActionPreference = 'Stop'

# Sessions started before the PATH update still lack git; prepend it here.
$gitDir = 'C:\Program Files\Git\cmd'
if ((Test-Path (Join-Path $gitDir 'git.exe'))) {
    if ($env:Path -notlike "*$gitDir*") { $env:Path = "$gitDir;$env:Path" }
}
$script:GitExe = Join-Path $gitDir 'git.exe'

$ssh = Join-Path $env:WINDIR 'System32\OpenSSH\ssh.exe'
if (Test-Path $ssh) {
    $env:GIT_SSH = $ssh
} else {
    Write-Warning "native OpenSSH not found: $ssh"
}

$cfg = Join-Path $PSScriptRoot 'gitconfig.openssl'
if (Test-Path $cfg) {
    $env:GIT_CONFIG_GLOBAL = $cfg
} else {
    Write-Warning "missing $cfg, HTTPS falls back to schannel"
}

function Invoke-GitRetry {
    param(
        [Parameter(ValueFromRemainingArguments = $true)]
        [string[]]$GitArgs
    )
    $Tries = 5
    for ($i = 1; $i -le $Tries; $i++) {
        & $script:GitExe @GitArgs
        if ($LASTEXITCODE -eq 0) { return }
        if ($i -lt $Tries) {
            $wait = 2 * $i
            Write-Host "[retry $i/$Tries] git $($GitArgs -join ' ') failed (exit $LASTEXITCODE), retrying in ${wait}s"
            Start-Sleep -Seconds $wait
        }
    }
    throw "git $($GitArgs -join ' ') failed $Tries times in a row"
}

Write-Host 'github transport wired:'
Write-Host "  GIT_SSH           = $env:GIT_SSH"
Write-Host "  GIT_CONFIG_GLOBAL = $env:GIT_CONFIG_GLOBAL"
Write-Host ''
Write-Host 'verify:'
Write-Host '  Invoke-GitRetry ls-remote --heads origin'
Write-Host '  Invoke-GitRetry push origin main'
