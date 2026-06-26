# ship-next-commit.ps1
# Pops the next pending commit from commit-queue.json, stages its files,
# commits with the stored message, and pushes to origin master.
# Safe to run multiple times — it only processes the earliest un-shipped entry.

param(
    [switch]$DryRun   # print what would happen without actually committing
)

$ErrorActionPreference = "Stop"

$scriptDir   = Split-Path -Parent $MyInvocation.MyCommand.Definition
$projectRoot = Split-Path -Parent $scriptDir
$queueFile   = Join-Path $scriptDir "commit-queue.json"

Set-Location $projectRoot

# ── Read queue ──────────────────────────────────────────────────────────────
$queue = Get-Content $queueFile -Raw | ConvertFrom-Json

$pending = $queue | Where-Object { -not $_.shipped } | Select-Object -First 1

if (-not $pending) {
    Write-Host "All $($queue.Count) commits have been shipped. Nothing to do."
    exit 0
}

$remaining = ($queue | Where-Object { -not $_.shipped }).Count
Write-Host ""
Write-Host "=== GestureKit commit queue ==="
Write-Host "Shipping commit $($pending.id) of $($queue.Count)  ($remaining remaining)"
Write-Host "Subject : $($pending.subject)"
Write-Host "Files   : $($pending.files -join ', ')"
Write-Host ""

if ($DryRun) {
    Write-Host "[DRY RUN] Would stage and commit the above. No changes made."
    exit 0
}

# ── Verify every file in the batch exists ───────────────────────────────────
foreach ($f in $pending.files) {
    $full = Join-Path $projectRoot $f
    if (-not (Test-Path $full)) {
        Write-Error "File not found: $f — aborting. Check commit-queue.json."
    }
}

# ── Stage ────────────────────────────────────────────────────────────────────
foreach ($f in $pending.files) {
    git add $f
    if (-not $?) { Write-Error "git add failed for $f" }
}

# ── Commit ───────────────────────────────────────────────────────────────────
$coAuthor = "Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>"
$fullMsg  = "$($pending.subject)`n`n$($pending.body)`n`n$coAuthor"

git commit -m $fullMsg
if (-not $?) { Write-Error "git commit failed" }

# ── Push ─────────────────────────────────────────────────────────────────────
Write-Host "Pushing to origin master..."
git push origin master
if (-not $?) { Write-Error "git push failed — commit was made locally, run 'git push origin master' manually when ready." }

# ── Mark shipped ─────────────────────────────────────────────────────────────
($queue | Where-Object { $_.id -eq $pending.id }).shipped = $true
$queue | ConvertTo-Json -Depth 10 | Set-Content $queueFile -Encoding utf8

Write-Host ""
Write-Host "✓ Commit $($pending.id) shipped: $($pending.subject)"
$left = ($queue | Where-Object { -not $_.shipped }).Count
if ($left -gt 0) {
    Write-Host "  $left commit(s) still queued."
} else {
    Write-Host "  All commits shipped — queue complete."
}
