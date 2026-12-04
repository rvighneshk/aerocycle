<#
.SYNOPSIS
  AeroCycle convenience wrapper — every command runs inside Docker (node:22-alpine).

.EXAMPLE
  ./aero.ps1 dev        # start Vite dev server on http://localhost:5173
  ./aero.ps1 test       # run Vitest once
  ./aero.ps1 test:watch # run Vitest in watch mode
  ./aero.ps1 build      # tsc -b && vite build
  ./aero.ps1 lint       # eslint
  ./aero.ps1 install    # npm install (refreshes the node_modules volume + package-lock.json)
  ./aero.ps1 shell      # interactive shell inside the container
  ./aero.ps1 down       # stop containers
#>
param(
  [Parameter(Position = 0)]
  [ValidateSet('dev', 'test', 'test:watch', 'build', 'lint', 'install', 'shell', 'down', 'rebuild')]
  [string]$Command = 'dev'
)

Set-Location -Path $PSScriptRoot

switch ($Command) {
  'dev'        { docker compose up --build app }
  'test'       { docker compose run --rm app npm test }
  'test:watch' { docker compose run --rm app npm run test:watch }
  'build'      { docker compose run --rm app npm run build }
  'lint'       { docker compose run --rm app npm run lint }
  'install'    { docker compose run --rm app npm install }
  'shell'      { docker compose run --rm app sh }
  'down'       { docker compose down }
  'rebuild'    { docker compose build --no-cache app }
}
exit $LASTEXITCODE
