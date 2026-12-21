'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const {ROOT} = require('./helpers');
const ps = spawnSync('pwsh', ['-NoProfile','-Command','exit 0']);
const unavailable = ps.error?.code === 'ENOENT' ? 'requires PowerShell Core' : false;

function check(code) {
  const run = spawnSync('pwsh',['-NoProfile','-NonInteractive','-Command',"$ErrorActionPreference = 'Stop'\n"+code],
    {cwd:ROOT,encoding:'utf8',timeout:30000});
  assert.equal(run.status,0,run.error?.message || run.stderr || run.stdout);
}

test('desktop sampler distinguishes missing data and process changes from idle CPU', {skip:unavailable}, () => check(`
  . ./tools/measure-desktop.ps1
  $a = @{TimeMs=100;Cpu=@{a=100;b=80};AppCount=2;GameCount=12;State='ok';PrivateBytes=200MB;WorkingBytes=300MB}
  $b = $a.Clone()
  $b.TimeMs=10100
  $b.Cpu=@{a=400;b=180}
  $r = Get-DesktopRow $a $b 10 4
  if ($r.CpuPercent -ne 1 -or $r.PrivateMiB -ne 200 -or $r.WorkingSetMiB -ne 300 -or $r.GameProcesses -ne 12) { throw 'units' }
  $b.Cpu=@{a=100;b=80}
  if ((Get-DesktopRow $a $b 10 4).CpuPercent -ne 0) { throw 'idle' }
  $b.Cpu=@{a=100;c=80}
  $r = Get-DesktopRow $a $b 10 4
  if ($r.State -ne 'changed' -or $null -ne $r.CpuPercent) { throw 'restart' }
  $b.TimeMs=30100
  if ((Get-DesktopRow $a $b 10 4).State -ne 'gap') { throw 'suspend' }
  $b.State='absent'
  $r = Get-DesktopRow $a $b 10 4
  if ($null -ne $r.PrivateMiB -or $null -ne $r.CpuPercent) { throw 'absent' }
`));

test('desktop sampler writes only aggregate data and refuses to overwrite previous results', {skip:unavailable}, () => check(`
  $out = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString()+'.csv')
  try {
    $params = @{AppName='pwsh';GameName='pwsh';DurationSeconds=1;IntervalSeconds=1;OutputFile=$out}
    & ./tools/measure-desktop.ps1 @params
    $rows = @(Import-Csv -LiteralPath $out)
    if ($rows.Count -lt 2 -or $rows[0].State -ne 'baseline' -or !$rows[0].AppProcesses) { throw 'missing samples' }
    $keys = $rows[0].PSObject.Properties.Name -join ','
    if ($keys -ne 'ElapsedSeconds,State,AppProcesses,GameProcesses,LogicalProcessors,CpuPercent,PrivateMiB,WorkingSetMiB') { throw 'unexpected data' }
    $blocked = $false
    try { & ./tools/measure-desktop.ps1 @params } catch { $blocked = $true }
    if (!$blocked -or @(Import-Csv -LiteralPath $out).Count -ne $rows.Count) { throw 'overwritten' }
  } finally { Remove-Item -LiteralPath $out -ErrorAction SilentlyContinue }
`));
