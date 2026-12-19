$ErrorActionPreference = "Stop"
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) { throw "Node.js LTS (including npm) is required. Install it from https://nodejs.org/ and reopen PowerShell." }
Set-Location $PSScriptRoot
npm install
npm run dist:win
Write-Host "`nPublisher EXE created in: $PSScriptRoot\release" -ForegroundColor Green
