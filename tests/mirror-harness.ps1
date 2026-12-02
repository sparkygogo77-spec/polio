# 🪞 MIRROR: runs a tray program's menu code with no icon shown and nothing opened, and prints what it built as JSON.
# It runs the script's own statements (all but the timer, the message loop, the one-copy lock, the pid file and
# "$tray.Visible = $true"), then its Show-State with a fixed state, then clicks every item. Start-Process and
# Application.Exit are recorded, not run, so a click never opens a window on J's screen.
#   powershell -NoProfile -ExecutionPolicy Bypass -File tests/mirror-harness.ps1 -Script <tray.ps1> -State <state.json> [-LeftClick] [-Live]
param([string]$Script, [string]$State, [switch]$LeftClick, [switch]$Live, [string]$Shot)
# the program runs in this scope and may use the same names (polio-tray.ps1 sets $state), so keep ours apart
$__mirror = @{ script = $Script; state = $State; left = [bool]$LeftClick; live = [bool]$Live; shot = $Shot }
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$global:__calls = New-Object System.Collections.ArrayList
function Start-Process { [void]$global:__calls.Add((@($args | ForEach-Object { "$_" }) -join ' ')) }
function __Exit { [void]$global:__calls.Add('exit') }

$tokens = $null; $errs = $null
$text = [System.IO.File]::ReadAllText($__mirror.script)
$ast = [System.Management.Automation.Language.Parser]::ParseInput($text, [ref]$tokens, [ref]$errs)
if ($errs.Count) { @{ parseErrors = @($errs | ForEach-Object { "$($_.Extent.StartLineNumber): $($_.Message)" }) } | ConvertTo-Json -Compress; exit 0 }

foreach ($st in $ast.EndBlock.Statements) {
  $t = $st.Extent.Text
  if ($t -match '^\$timer\b|Application\]::Run|ReleaseMutex|^Remove-Item|\.Dispose\(\)|^\$\w+\.Visible\s*=\s*\$false') { continue }
  if ($t -match 'Mutex|^\$created|-not \$created|tray\.pid|^\$\w+\.Visible\s*=\s*\$true') { continue }
  $t = $t.Replace('[System.Windows.Forms.Application]::Exit()', '__Exit')
  . ([scriptblock]::Create($t))
}

if ($__mirror.live) { $s = & $reader $Root $Node | Select-Object -Last 1 }
else { $s = [System.IO.File]::ReadAllText($__mirror.state) | ConvertFrom-Json }
Show-State $s

$items = @()
foreach ($it in @($menu.Items)) {
  if ($it -is [System.Windows.Forms.ToolStripSeparator]) { $items += [pscustomobject]@{ sep = $true }; continue }
  $global:__calls.Clear()
  $it.PerformClick()
  $items += [pscustomobject]@{ text = $it.Text; color = ('{0:x8}' -f $it.ForeColor.ToArgb()); clicks = @($global:__calls) }
}
$left = @()
if ($__mirror.left) {
  $global:__calls.Clear()
  $m = $tray.GetType().GetMethod('OnMouseClick', [System.Reflection.BindingFlags]'Instance,NonPublic')
  $ev = [System.Windows.Forms.MouseEventArgs]::new([System.Windows.Forms.MouseButtons]::Left, 1, 0, 0, 0)
  [void]$m.Invoke($tray, [object[]]@([System.Windows.Forms.MouseEventArgs]$ev))
  $left = @($global:__calls)
}
if ($__mirror.shot) {
  # the menu drawn to a picture without showing it: its own renderer, its own layout, no window
  $menu.CreateControl(); $menu.PerformLayout()
  $sz = $menu.GetPreferredSize([System.Drawing.Size]::Empty)
  $menu.Size = $sz
  $bmp = New-Object System.Drawing.Bitmap $sz.Width, $sz.Height
  $menu.DrawToBitmap($bmp, (New-Object System.Drawing.Rectangle 0, 0, $sz.Width, $sz.Height))
  $bmp.Save($__mirror.shot, [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
}
$tray.Visible = $false
[pscustomobject]@{ tip = $tray.Text; items = $items; left = $left } | ConvertTo-Json -Depth 5 -Compress
