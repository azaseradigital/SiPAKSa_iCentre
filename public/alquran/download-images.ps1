# Download Mushaf Images - PowerShell Script
# Usage: .\download-images.ps1 [start] [end]
# Examples:
#   .\download-images.ps1          # Download all (1-604)
#   .\download-images.ps1 1 10     # Download page 1-10
#   .\download-images.ps1 1 1      # Download page 1 only

param(
    [int]$StartPage = 1,
    [int]$EndPage = 604
)

$Sources = @(
    "https://cdn.jsdelivr.net/gh/QuranHub/quran-pages-images@main/kfgqpc",
    "https://raw.githubusercontent.com/QuranHub/quran-pages-images/main/kfgqpc"
)

$OutputDir = Join-Path $PSScriptRoot "data\images"

Write-Host "📥 Downloading Mushaf Images (Page $StartPage-$EndPage)" -ForegroundColor Cyan
Write-Host "📁 Output: $OutputDir`n" -ForegroundColor Cyan

# Create output directory
if (-not (Test-Path $OutputDir)) {
    New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
    Write-Host "✓ Created output directory`n" -ForegroundColor Green
}

# Download function
function Download-Image {
    param(
        [string]$Url,
        [string]$OutputPath
    )
    
    try {
        Invoke-WebRequest -Uri $Url -OutFile $OutputPath -ErrorAction Stop
        return $true
    } catch {
        if (Test-Path $OutputPath) {
            Remove-Item $OutputPath -Force
        }
        return $false
    }
}

# Download with retry
function Download-WithRetry {
    param(
        [int]$PageNum,
        [int]$MaxRetries = 3
    )
    
    $OutputPath = Join-Path $OutputDir "$PageNum.png"
    
    # Skip if already exists
    if (Test-Path $OutputPath) {
        Write-Host "⏭️  Page $PageNum : Already exists" -ForegroundColor Yellow
        return $true
    }
    
    for ($i = 0; $i -lt $MaxRetries; $i++) {
        foreach ($Source in $Sources) {
            $Url = "$Source/$PageNum.png"
            
            if (Download-Image -Url $Url -OutputPath $OutputPath) {
                $SourceName = ($Source -split '/')[-1]
                Write-Host "✅ Page $PageNum : Downloaded from $SourceName" -ForegroundColor Green
                return $true
            }
        }
    }
    
    Write-Host "❌ Page $PageNum : Failed after $MaxRetries retries" -ForegroundColor Red
    return $false
}

# Main download loop
$Success = 0
$Failed = 0

for ($Page = $StartPage; $Page -le $EndPage; $Page++) {
    $Result = Download-WithRetry -PageNum $Page
    
    if ($Result) {
        $Success++
    } else {
        $Failed++
    }
    
    # Progress
    $Progress = [math]::Round((($Page - $StartPage + 1) / ($EndPage - $StartPage + 1)) * 100, 1)
    Write-Progress -Activity "Downloading Images" -Status "$Progress% Complete" -PercentComplete $Progress
}

Write-Progress -Activity "Downloading Images" -Completed

Write-Host "`n✅ Download complete!" -ForegroundColor Green
Write-Host "   Success: $Success" -ForegroundColor Green
Write-Host "   Failed: $Failed" -ForegroundColor $(if ($Failed -gt 0) { "Red" } else { "Green" })
Write-Host "   Total: $($Success + $Failed)" -ForegroundColor Cyan

if ($Failed -gt 0) {
    Write-Host "`n⚠️  Some downloads failed. You can:" -ForegroundColor Yellow
    Write-Host "   1. Run the script again (it will skip existing files)" -ForegroundColor Yellow
    Write-Host "   2. Download failed pages manually" -ForegroundColor Yellow
    Write-Host "   3. Check your internet connection" -ForegroundColor Yellow
}
