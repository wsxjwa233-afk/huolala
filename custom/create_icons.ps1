Add-Type -AssemblyName System.Drawing
$basePath = "E:\temp_icons"
New-Item -ItemType Directory -Force -Path $basePath | Out-Null

function Create-Icon {
    param([string]$path, [string]$color)
    $bmp = New-Object System.Drawing.Bitmap(81,81)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $brush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml($color))
    $g.FillRectangle($brush, 0, 0, 81, 81)
    $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose()
    $bmp.Dispose()
}

Create-Icon -path "$basePath\home.png" -color "#9CA3AF"
Create-Icon -path "$basePath\home-active.png" -color "#3B82F6"
Create-Icon -path "$basePath\orders.png" -color "#9CA3AF"
Create-Icon -path "$basePath\orders-active.png" -color "#3B82F6"
Create-Icon -path "$basePath\messages.png" -color "#9CA3AF"
Create-Icon -path "$basePath\messages-active.png" -color "#3B82F6"
Create-Icon -path "$basePath\profile.png" -color "#9CA3AF"
Create-Icon -path "$basePath\profile-active.png" -color "#3B82F6"

Copy-Item "$basePath\*" "E:\java学习\仿货拉拉小程序\miniprogram\assets\tab\" -Force
Write-Host "Done"
