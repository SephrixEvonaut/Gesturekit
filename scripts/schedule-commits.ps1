# schedule-commits.ps1
# Registers 10 one-shot Windows Task Scheduler tasks — one per queued commit —
# spread 2 days apart with randomized times between 9am and 5:30pm.
# Run this script ONCE to arm the queue. Each task deletes itself after firing.
#
# Usage:
#   .\scripts\schedule-commits.ps1              # register all 10 tasks
#   .\scripts\schedule-commits.ps1 -Unregister  # remove all registered tasks
#   .\scripts\schedule-commits.ps1 -List        # show registered tasks + status

param(
    [switch]$Unregister,
    [switch]$List
)

$taskPrefix  = "GestureKit-Commit"
$scriptPath  = Join-Path $PSScriptRoot "ship-next-commit.ps1"
$pwshExe     = "powershell.exe"

# ── List ─────────────────────────────────────────────────────────────────────
if ($List) {
    $tasks = Get-ScheduledTask -TaskName "$taskPrefix-*" -ErrorAction SilentlyContinue
    if (-not $tasks) {
        Write-Host "No GestureKit commit tasks registered."
    } else {
        $tasks | ForEach-Object {
            $info = $_ | Get-ScheduledTaskInfo -ErrorAction SilentlyContinue
            $next = if ($info) { $info.NextRunTime } else { "—" }
            Write-Host "$($_.TaskName)  state=$($_.State)  next=$next"
        }
    }
    exit 0
}

# ── Unregister ───────────────────────────────────────────────────────────────
if ($Unregister) {
    $tasks = Get-ScheduledTask -TaskName "$taskPrefix-*" -ErrorAction SilentlyContinue
    if (-not $tasks) {
        Write-Host "Nothing to remove."
        exit 0
    }
    foreach ($t in $tasks) {
        Unregister-ScheduledTask -TaskName $t.TaskName -Confirm:$false
        Write-Host "Removed: $($t.TaskName)"
    }
    exit 0
}

# ── Schedule ──────────────────────────────────────────────────────────────────
# Fire times are read from commit-queue.json — each entry has a fireAt ISO timestamp.
$queue = Get-Content (Join-Path $PSScriptRoot "commit-queue.json") | ConvertFrom-Json

Write-Host "Registering $($queue.Count) scheduled commit tasks..."
Write-Host ""

foreach ($commit in $queue) {
    $commitNum   = $commit.id
    $fireTime    = [datetime]::Parse($commit.fireAt)
    $taskName    = "$taskPrefix-$commitNum"
    $hhmm        = $fireTime.ToString("yyyy-MM-dd HH:mm")

    # Action: run ship-next-commit.ps1 in the project directory
    $action  = New-ScheduledTaskAction `
        -Execute $pwshExe `
        -Argument "-NonInteractive -WindowStyle Hidden -File `"$scriptPath`"" `
        -WorkingDirectory (Split-Path -Parent $PSScriptRoot)

    # Trigger: fire once at the computed time
    $trigger = New-ScheduledTaskTrigger -Once -At $fireTime

    # Settings: delete task after it runs, allow on battery, wake if needed
    $settings = New-ScheduledTaskSettingsSet `
        -DeleteExpiredTaskAfter "00:01:00" `
        -StartWhenAvailable `
        -ExecutionTimeLimit "00:05:00"

    # Expire the trigger 30 min after fire so it cleans itself up
    $trigger.EndBoundary = $fireTime.AddMinutes(30).ToString("o")

    # Remove any existing task with the same name
    Unregister-ScheduledTask -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue

    Register-ScheduledTask `
        -TaskName $taskName `
        -Action $action `
        -Trigger $trigger `
        -Settings $settings `
        -RunLevel Highest `
        -Force | Out-Null

    Write-Host "  Commit $commitNum  →  $hhmm  ($taskName)"
}

Write-Host ""
Write-Host "Done. Run '.\scripts\schedule-commits.ps1 -List' to verify."
Write-Host "To cancel all tasks: '.\scripts\schedule-commits.ps1 -Unregister'"
