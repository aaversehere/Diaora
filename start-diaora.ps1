param(
  [int]$Port = 8080
)

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Any, $Port)
$Listener.Start()

# Collect active LAN IPv4 addresses to show phone-accessible URLs
$LanIPs = @()
try {
  $Interfaces = [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()
  foreach ($Nic in $Interfaces) {
    if ($Nic.OperationalStatus -eq [System.Net.NetworkInformation.OperationalStatus]::Up -and
        $Nic.NetworkInterfaceType -ne [System.Net.NetworkInformation.NetworkInterfaceType]::Loopback) {
      foreach ($Addr in $Nic.GetIPProperties().UnicastAddresses) {
        if ($Addr.Address.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork) {
          $LanIPs += $Addr.Address.IPAddressToString
        }
      }
    }
  }
} catch {}

Write-Host "Diaora berjalan di:" -ForegroundColor Green
Write-Host "  - Laptop : http://localhost:$Port/" -ForegroundColor Cyan
foreach ($Ip in $LanIPs) {
  Write-Host "  - HP/WiFi: http://${Ip}:$Port/" -ForegroundColor Yellow
}
Write-Host "(Tekan Ctrl+C untuk berhenti)" -ForegroundColor DarkGray

$MimeTypes = @{
  ".html"        = "text/html; charset=utf-8"
  ".js"          = "application/javascript; charset=utf-8"
  ".css"         = "text/css; charset=utf-8"
  ".svg"         = "image/svg+xml"
  ".json"        = "application/json; charset=utf-8"
  ".webmanifest" = "application/manifest+json; charset=utf-8"
  ".png"         = "image/png"
  ".jpg"         = "image/jpeg"
  ".mp4"         = "video/mp4"
  ".mov"         = "video/mp4"
  ".webm"        = "video/webm"
}

function Send-HttpError($Stream, [int]$Code, [string]$StatusText, [string]$BodyText) {
  $Body = [System.Text.Encoding]::UTF8.GetBytes($BodyText)
  $Header = "HTTP/1.1 $Code $StatusText`r`nContent-Type: text/plain; charset=utf-8`r`nContent-Length: $($Body.Length)`r`nConnection: close`r`n`r`n"
  $HeaderBytes = [System.Text.Encoding]::ASCII.GetBytes($Header)
  $Stream.Write($HeaderBytes, 0, $HeaderBytes.Length)
  $Stream.Write($Body, 0, $Body.Length)
}

try {
  while ($true) {
    $Client = $Listener.AcceptTcpClient()
    $Client.ReceiveTimeout = 5000
    $Client.SendTimeout = 15000

    try {
      $NetStream = $Client.GetStream()
      $Reader = New-Object System.IO.StreamReader($NetStream, [System.Text.Encoding]::ASCII, $false, 4096, $true)

      $RequestLine = $Reader.ReadLine()
      if ([string]::IsNullOrWhiteSpace($RequestLine)) {
        $Client.Close()
        continue
      }

      $Headers = @{}
      while ($true) {
        $Line = $Reader.ReadLine()
        if ($null -eq $Line -or $Line -eq "") { break }
        $Idx = $Line.IndexOf(":")
        if ($Idx -gt 0) {
          $Key = $Line.Substring(0, $Idx).Trim().ToLower()
          $Val = $Line.Substring($Idx + 1).Trim()
          $Headers[$Key] = $Val
        }
      }

      $Parts = $RequestLine.Split(" ")
      $Method = if ($Parts.Length -ge 1) { $Parts[0].ToUpper() } else { "GET" }
      $RawUrl = if ($Parts.Length -ge 2) { $Parts[1] } else { "/" }
      $PathOnly = $RawUrl.Split("?")[0]
      if ($PathOnly -eq "/") { $PathOnly = "/index.html" }

      $Relative = [System.Uri]::UnescapeDataString($PathOnly.TrimStart("/")).Replace("/", "\")
      $FullRoot = [System.IO.Path]::GetFullPath($Root).TrimEnd("\") + "\"
      $FilePath = [System.IO.Path]::GetFullPath((Join-Path $FullRoot $Relative))

      # Prevent directory traversal outside workspace root
      if (-not $FilePath.StartsWith($FullRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
        Send-HttpError $NetStream 403 "Forbidden" "403 Forbidden"
      } elseif ((Test-Path $FilePath) -and -not (Get-Item $FilePath).PSIsContainer) {
        $Ext = [System.IO.Path]::GetExtension($FilePath).ToLower()
        $ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
        $FileInfo = Get-Item $FilePath
        $TotalLen = $FileInfo.Length
        $RangeHeader = $Headers["range"]

        if ($RangeHeader -and $RangeHeader -match "bytes=(\d*)-(\d*)") {
          $Start = if ($Matches[1]) { [long]$Matches[1] } else { 0 }
          $End = if ($Matches[2]) { [long]$Matches[2] } else { $TotalLen - 1 }
          if ($End -ge $TotalLen) { $End = $TotalLen - 1 }

          if ($Start -gt $End -or $Start -lt 0) {
            Send-HttpError $NetStream 416 "Range Not Satisfiable" "416 Range Not Satisfiable"
          } else {
            $ChunkLen = $End - $Start + 1
            $RespHeader = "HTTP/1.1 206 Partial Content`r`nContent-Type: $ContentType`r`nAccept-Ranges: bytes`r`nContent-Range: bytes $Start-$End/$TotalLen`r`nContent-Length: $ChunkLen`r`nConnection: close`r`n`r`n"
            $HeaderBytes = [System.Text.Encoding]::ASCII.GetBytes($RespHeader)
            $NetStream.Write($HeaderBytes, 0, $HeaderBytes.Length)

            if ($Method -ne "HEAD") {
              $Fs = [System.IO.File]::OpenRead($FilePath)
              try {
                $Fs.Seek($Start, [System.IO.SeekOrigin]::Begin) | Out-Null
                $Buffer = New-Object byte[] 65536
                $Remaining = $ChunkLen
                while ($Remaining -gt 0) {
                  $ToRead = [Math]::Min($Buffer.Length, $Remaining)
                  $Read = $Fs.Read($Buffer, 0, $ToRead)
                  if ($Read -le 0) { break }
                  $NetStream.Write($Buffer, 0, $Read)
                  $Remaining -= $Read
                }
              } finally {
                $Fs.Close()
              }
            }
          }
        } else {
          $RespHeader = "HTTP/1.1 200 OK`r`nContent-Type: $ContentType`r`nAccept-Ranges: bytes`r`nContent-Length: $TotalLen`r`nConnection: close`r`n`r`n"
          $HeaderBytes = [System.Text.Encoding]::ASCII.GetBytes($RespHeader)
          $NetStream.Write($HeaderBytes, 0, $HeaderBytes.Length)

          if ($Method -ne "HEAD") {
            $Fs = [System.IO.File]::OpenRead($FilePath)
            try {
              $Fs.CopyTo($NetStream)
            } finally {
              $Fs.Close()
            }
          }
        }
      } else {
        Send-HttpError $NetStream 404 "Not Found" "404 Not Found"
      }
      $NetStream.Flush()
    } catch {
      # Ignore aborted connections during video seek or client disconnect
    } finally {
      try { $Client.Close() } catch {}
    }
  }
} finally {
  $Listener.Stop()
}
