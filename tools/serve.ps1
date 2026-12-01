# Tiny static file server for local playtesting: serves ../www on http://localhost:8123
$root = Join-Path $PSScriptRoot '..\www' | Resolve-Path
$l = New-Object System.Net.HttpListener
$l.Prefixes.Add('http://localhost:8123/')
$l.Start()
Write-Host "Serving $root on http://localhost:8123/"
$types = @{ '.html' = 'text/html'; '.js' = 'application/javascript'; '.css' = 'text/css'; '.png' = 'image/png'; '.json' = 'application/json' }
while ($l.IsListening) {
  $c = $l.GetContext()
  try {
    $p = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath).TrimStart('/')
    if ($p -eq '') { $p = 'index.html' }
    $f = Join-Path $root $p
    if ((Test-Path $f -PathType Leaf) -and ((Resolve-Path $f).Path.StartsWith($root.Path))) {
      $b = [IO.File]::ReadAllBytes($f)
      $ext = [IO.Path]::GetExtension($f)
      if ($types[$ext]) { $c.Response.ContentType = $types[$ext] }
      $c.Response.Headers.Add('Cache-Control', 'no-store')
      $c.Response.OutputStream.Write($b, 0, $b.Length)
    } else { $c.Response.StatusCode = 404 }
  } catch { $c.Response.StatusCode = 500 }
  $c.Response.Close()
}
