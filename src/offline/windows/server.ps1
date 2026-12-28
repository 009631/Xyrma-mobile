# Serves the game to the browser on this computer only and keeps the save files in Documents\Xyrma Saves.
$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot 'game'

function Open-Game($url) {
    $list = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
              "$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "$env:LocalAppData\Google\Chrome\Application\chrome.exe")
    foreach ($exe in $list) {
        if (Test-Path -LiteralPath $exe) { Start-Process -FilePath $exe -ArgumentList "--app=$url", '--start-fullscreen'; return }
    }
    Start-Process $url
}

try {
    # the port stays the same, so the browser keeps its settings; a running copy of the game is reused
    $port = 47831
    try {
        $answer = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 "http://localhost:$port/hello"
        if ($answer.Content -eq 'xyrma') { Open-Game "http://localhost:$port/"; exit }
    } catch {}

    $saves = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Xyrma Saves'
    New-Item -ItemType Directory -Force -Path $saves | Out-Null
    $listener = New-Object System.Net.HttpListener
    $listener.Prefixes.Add("http://localhost:$port/")
    $listener.Start()
    Open-Game "http://localhost:$port/"

    $files = @{ '/' = 'index.html'; '/index.html' = 'index.html'; '/three.min.js' = 'three.min.js'; '/icon.ico' = 'icon.ico'; '/music/theme.mp3' = 'music/theme.mp3'; '/music/theme-vocal.mp3' = 'music/theme-vocal.mp3' }
    $types = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'application/javascript'; '.ico' = 'image/x-icon'; '.mp3' = 'audio/mpeg' }
    $names = @('autosave', 'autosave-old', 'autosave-damaged', 'slot1', 'slot2', 'slot3')
    $deadline = (Get-Date).AddMinutes(5)
    $seen = Get-Date
    $pending = $listener.BeginGetContext($null, $null)
    while ($true) {
        if (-not $pending.AsyncWaitHandle.WaitOne(1000)) {
            $now = Get-Date
            if (($now - $seen).TotalSeconds -gt 30) { $deadline = $now.AddMinutes(5) }   # the computer was asleep
            $seen = $now
            if ($now -gt $deadline) { break }
            continue
        }
        $context = $listener.EndGetContext($pending)
        $pending = $listener.BeginGetContext($null, $null)
        $seen = Get-Date
        $deadline = $seen.AddMinutes(5)
        try {
            $request = $context.Request
            $response = $context.Response
            $path = $request.Url.AbsolutePath
            $body = $null
            $status = 200
            if ($path -eq '/hello') { $body = [Text.Encoding]::UTF8.GetBytes('xyrma') }
            elseif ($files.ContainsKey($path) -and $request.HttpMethod -eq 'GET') {
                $file = Join-Path $root $files[$path]
                $response.ContentType = $types[[IO.Path]::GetExtension($file)]
                $body = [IO.File]::ReadAllBytes($file)
            }
            elseif ($request.Headers['X-Xyrma'] -ne '1') { $status = 403 }   # other web pages cannot send this header
            elseif ($path -eq '/ping') { }
            elseif ($path -eq '/bye') { $deadline = $seen.AddSeconds(15) }
            elseif ($path.StartsWith('/save/') -and ($names -ccontains $path.Substring(6))) {
                $file = Join-Path $saves ($path.Substring(6) + '.json')
                if ($request.HttpMethod -eq 'PUT') {
                    $reader = New-Object IO.StreamReader($request.InputStream, [Text.Encoding]::UTF8)
                    $text = $reader.ReadToEnd()
                    $reader.Close()
                    [IO.File]::WriteAllText("$file.tmp", $text)
                    Move-Item -LiteralPath "$file.tmp" -Destination $file -Force
                }
                elseif (Test-Path -LiteralPath $file) { $body = [IO.File]::ReadAllBytes($file) }
                else { $status = 404 }
            }
            else { $status = 404 }
            $response.StatusCode = $status
            $response.Headers['Cache-Control'] = 'no-store'
            if ($body) {
                $response.ContentLength64 = $body.Length
                $response.OutputStream.Write($body, 0, $body.Length)
            }
        } catch {
            try { $context.Response.StatusCode = 500 } catch {}
        } finally {
            try { $context.Response.Close() } catch {}
        }
    }
    $listener.Stop()
} catch {
    Add-Type -AssemblyName System.Windows.Forms
    [void][System.Windows.Forms.MessageBox]::Show("Xyrma: the game server could not start.`n$($_.Exception.Message)", 'Xyrma Mobile')
    Open-Game ('file:///' + (Join-Path $root 'index.html').Replace('\', '/'))
}
