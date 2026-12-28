# Sinh file wiki-data.js: ban sao wikitext cua 2 trang Wikipedia
# (Giáo xứ Thánh Anrê & Xứ đoàn Thánh Anrê) de chatbot tra loi ngay ca khi offline.
# App van tu dong tai ban moi tu Wikipedia API khi online (wiki-chat.js).
# Chay: powershell -ExecutionPolicy Bypass -File build-wiki-data.ps1

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

# Dung chuoi percent-encoded (ASCII thuan) de script chay dung tren ca Windows PowerShell 5.1 (ANSI/UTF-8 khong BOM).
$pageDefs = @(
  @{ q = "Gi%C3%A1o%20x%E1%BB%A9%20Th%C3%A1nh%20Anr%C3%AA"; u = "https://vi.wikipedia.org/wiki/Gi%C3%A1o_x%E1%BB%A9_Th%C3%A1nh_Anr%C3%AA" },
  @{ q = "X%E1%BB%A9%20%C4%91o%C3%A0n%20Th%C3%A1nh%20Anr%C3%AA"; u = "https://vi.wikipedia.org/wiki/X%E1%BB%A9_%C4%91o%C3%A0n_Th%C3%A1nh_Anr%C3%AA" }
)

$outPages = @()
foreach ($def in $pageDefs) {
  $api = "https://vi.wikipedia.org/w/api.php?action=parse&prop=wikitext&format=json&formatversion=2&origin=*&page=" + $def.q
  Write-Host ("Dang tai: " + [System.Net.WebUtility]::UrlDecode($def.q)) -ForegroundColor Cyan
  $resp = Invoke-RestMethod -Uri $api -Method Get -TimeoutSec 30 -Headers @{ "User-Agent" = "XDThanhAnre-WikiSync/1.0 (PWA chatbot data builder)" }
  if (-not $resp.parse -or -not $resp.parse.wikitext) {
    throw ("Khong doc duoc wikitext cho trang: " + $def.q)
  }
  $outPages += [ordered]@{
    title    = [string]$resp.parse.title
    url      = $def.u
    wikitext = [string]$resp.parse.wikitext
  }
}

$nowMs = [int64]([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
$payload = [ordered]@{
  fetchedAt = $nowMs
  pages     = $outPages
}
$json = ConvertTo-Json $payload -Depth 6

$header = @(
  "// Ban sao du lieu 2 trang Wikipedia (Giao xu & Xu doan Thanh Anre) de chatbot dung ngay/offline.",
  "// Sinh tu dong bang build-wiki-data.ps1 - app van tu cap nhat tu Wikipedia khi online."
) -join "`n"

$content = $header + "`nwindow.XD_WIKI_FALLBACK = " + $json + ";" + "`n"
$outPath = Join-Path $PSScriptRoot "wiki-data.js"
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($outPath, $content, $utf8NoBom)

Write-Host ("Da ghi " + $outPath + " (" + $content.Length + " ky tu).") -ForegroundColor Green
