$ErrorActionPreference = "Stop"
$Dir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Dir

# File output tailwind.css được commit cùng _preview để app chạy pure-static,
# không cần Node/runtime khi deploy GitHub Pages hay Vercel.
npx --yes tailwindcss@3.4.17 -i "tailwind.input.css" -o "tailwind.css" -c "tailwind.config.js" --minify
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "OK: tailwind.css rebuilt from index.html."
