# Builds dist\freo.zip: only the files listed here, plus the Node.js installed on this PC, so users install nothing.
param([string]$Node = (Get-Command node.exe -ErrorAction Stop).Source)
$ErrorActionPreference = 'Stop'; $root = Split-Path $PSScriptRoot; $dist = Join-Path $root 'dist'; $out = Join-Path $dist 'freo'
if ((Get-AuthenticodeSignature $Node).Status -ne 'Valid') { throw "$Node is not validly signed." }
if (Test-Path $dist) { Remove-Item $dist -Recurse -Force }
New-Item $out, "$out\runtime" -ItemType Directory -Force | Out-Null
foreach ($f in 'Start.cmd', 'server.js', 'README.md', 'LICENSE') { Copy-Item (Join-Path $root $f) $out }
foreach ($d in 'app', 'convert', 'sample', 'docs') { Copy-Item (Join-Path $root $d) $out -Recurse }
Copy-Item $Node "$out\runtime\node.exe"
$v = & $Node --version; $lic = Join-Path $PSScriptRoot "node-license-$v.txt" # Node.js must travel with its full license: https://github.com/nodejs/node/blob/<version>/LICENSE
if (Test-Path $lic) { Copy-Item $lic "$out\runtime\LICENSE-node.txt" } else { Set-Content "$out\runtime\NOT-FOR-RELEASE.txt" "Add tools\node-license-$v.txt, then build again."; Write-Warning "Not ready to publish: tools\node-license-$v.txt is missing." }
Compress-Archive $out "$dist\freo.zip"; Get-Item "$dist\freo.zip" | Select-Object Name, @{ n = 'MB'; e = { [math]::Round($_.Length / 1MB, 1) } }
