$file = 'src\content\Sidebar.tsx'
$lines = Get-Content $file
$keep = $lines[0..494] + $lines[1739..($lines.Count-1)]
$keep | Set-Content $file -Encoding UTF8
Write-Host "Done. Lines remaining: $($keep.Count)"
