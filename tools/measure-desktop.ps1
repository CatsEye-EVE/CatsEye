# Opt-in local sampling, separate from the shipped app. No process IDs, paths or accounts in the file.
[CmdletBinding()]
param(
    [ValidateRange(1, 86400)][int]$DurationSeconds = 21600,
    [ValidateRange(1, 600)][int]$IntervalSeconds = 10,
    [ValidatePattern('^[a-zA-Z0-9_.-]+$')][string]$AppName = 'CatsEye',
    [ValidatePattern('^[a-zA-Z0-9_.-]+$')][string]$GameName = 'exefile',
    [string]$OutputFile = (Join-Path ([IO.Path]::GetTempPath()) ('catseye-load-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.csv'))
)

function Get-DesktopSnapshot {
    param($Clock, $AppName, $GameName)
    $processes = @(Get-Process -Name $AppName -ErrorAction SilentlyContinue)
    $gameProcesses = @(Get-Process -Name $GameName -ErrorAction SilentlyContinue)
    $gameCount = $gameProcesses.Count
    foreach ($game in $gameProcesses) { $game.Dispose() }
    $cpu = @{}
    $privateBytes = $workingBytes = 0L
    $state = 'ok'
    if (!$processes.Count) { $state = 'absent' }
    foreach ($proc in $processes) {
        try {
            $key = '{0}-{1}' -f $proc.Id, $proc.StartTime.Ticks
            $cpu[$key] = $proc.TotalProcessorTime.TotalMilliseconds
            $privateBytes += $proc.PrivateMemorySize64
            $workingBytes += $proc.WorkingSet64
            if ($proc.HasExited -or $null -eq $cpu[$key] -or $null -eq $proc.StartTime) { $state = 'incomplete' }
        } catch { $state = 'incomplete' }
        finally { $proc.Dispose() }
    }
    [pscustomobject]@{ TimeMs = $Clock.Elapsed.TotalMilliseconds; Cpu = $cpu; State = $state
        AppCount = $processes.Count; GameCount = $gameCount; PrivateBytes = $privateBytes; WorkingBytes = $workingBytes }
}

function Get-DesktopRow {
    param($Before, $Current, $IntervalSeconds, $Cores)
    $state = $Current.State
    $load = $privateMiB = $workingMiB = $null
    if ($state -eq 'ok') {
        $privateMiB = [Math]::Round($Current.PrivateBytes / 1MB, 2)
        $workingMiB = [Math]::Round($Current.WorkingBytes / 1MB, 2)
        if (!$Before -or $Before.State -ne 'ok') { $state = 'baseline' }
        else {
            $elapsed = $Current.TimeMs - $Before.TimeMs
            if ($elapsed -lt 500 -or $elapsed -gt 2 * $IntervalSeconds * 1000) { $state = 'gap' }
            elseif ($Before.Cpu.Count -ne $Current.Cpu.Count) { $state = 'changed' }
            else {
                $delta = 0.0
                foreach ($key in $Current.Cpu.Keys) {
                    if (!$Before.Cpu.ContainsKey($key) -or $Before.Cpu[$key] -gt $Current.Cpu[$key]) {
                        $state = 'changed'
                        break
                    }
                    $delta += $Current.Cpu[$key] - $Before.Cpu[$key]
                }
                if ($state -eq 'ok') { $load = [Math]::Round(100 * $delta / $elapsed / $Cores, 3) }
            }
        }
    }
    [pscustomobject][ordered]@{
        ElapsedSeconds = [Math]::Round($Current.TimeMs / 1000, 3)
        State = $state
        AppProcesses = $Current.AppCount
        GameProcesses = $Current.GameCount
        LogicalProcessors = $Cores
        CpuPercent = $load
        PrivateMiB = $privateMiB
        WorkingSetMiB = $workingMiB
    }
}

if ($MyInvocation.InvocationName -eq '.') { return }
$ErrorActionPreference = 'Stop'
$clock = [Diagnostics.Stopwatch]::StartNew()
$previous = $null
$cores = [Environment]::ProcessorCount
$rows = [System.Collections.Generic.List[object]]::new()
Write-Host "Writing local samples to $OutputFile"
while ($true) {
    $sample = Get-DesktopSnapshot $clock $AppName $GameName
    $row = Get-DesktopRow $previous $sample $IntervalSeconds $cores
    if (!$previous) {
        if ($row.State -ne 'baseline') { throw "Start $AppName and check its process name before sampling." }
        $row | Export-Csv -LiteralPath $OutputFile -NoTypeInformation -NoClobber -Encoding UTF8
    } else {
        $row | Export-Csv -LiteralPath $OutputFile -NoTypeInformation -Append -Encoding UTF8
    }
    $rows.Add($row)
    $previous = $sample
    $remaining = $DurationSeconds * 1000 - $sample.TimeMs
    if ($remaining -le 0) { break }
    Start-Sleep -Milliseconds ([int][Math]::Ceiling([Math]::Min([double]($IntervalSeconds * 1000), $remaining)))
}

$valid = @($rows | Where-Object { $_.State -eq 'ok' })
Write-Host "Valid CPU intervals: $($valid.Count) of $($rows.Count - 1)"
if ($valid.Count) {
    $values = @($valid.CpuPercent | Sort-Object)
    $middle = [int][Math]::Floor($values.Count / 2)
    $median = ($values[$middle] + $values[$values.Count - $middle - 1]) / 2
    $p95 = $values[[int][Math]::Ceiling($values.Count * 0.95) - 1]
    Write-Host "CPU median: $median%, p95: $p95%"
    Write-Host "Private MiB (first / last valid interval): $($valid[0].PrivateMiB) / $($valid[-1].PrivateMiB)"
}
