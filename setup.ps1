$ErrorActionPreference = "Stop"

$repoRoot = $PSScriptRoot
$venvPython = Join-Path $repoRoot ".venv\Scripts\python.exe"
$requirements = Join-Path $repoRoot "requirements.txt"
$frontendDir = Join-Path $repoRoot "frontend"

if (-not (Test-Path $venvPython)) {
    $pythonLauncher = Get-Command py -ErrorAction SilentlyContinue
    if ($pythonLauncher) {
        & $pythonLauncher.Source -3 -m venv (Join-Path $repoRoot ".venv")
    }
    else {
        $pythonCommand = Get-Command python -ErrorAction Stop
        & $pythonCommand.Source -m venv (Join-Path $repoRoot ".venv")
    }

    if ($LASTEXITCODE -ne 0) {
        throw "Failed to create the Python virtual environment."
    }
}

& $venvPython -m pip install -r $requirements
if ($LASTEXITCODE -ne 0) {
    throw "Failed to install backend dependencies."
}

$npmCommand = Get-Command npm -ErrorAction Stop
Push-Location $frontendDir
try {
    & $npmCommand.Source ci
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to install frontend dependencies."
    }
}
finally {
    Pop-Location
}

Write-Output "Backend and frontend dependencies are installed."
