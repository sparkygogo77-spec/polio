/**
 * The mirrored app as a program of its own: one HTML page, or one PowerShell script that opens a window. Both carry the
 * app as data and the same press rules as `press` in externalMap.ts (tests/mirror-pos-export.mjs presses every button in
 * all three and compares).
 *
 * The labels and commands came from someone else's file, so they are written as text, never as code: the page builds its
 * buttons with textContent under a policy that loads nothing, and the script holds the app as plain ASCII JSON.
 */
import type { RunApp } from "./externalMap";

/** Page rules in plain JavaScript: `run(app, state, id)` gives the next state. Exported so a test can press it with no browser. */
export const PAGE_RULES = `
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),money=n=>n.toFixed(2);
const safeUrl=v=>/^(https?:\\/\\/[^\\s"'<>]+|mailto:[^\\s"'<>]+|tel:[+\\d() -]+)$/i.test(v.trim())?v.trim():"";
const total=s=>s.order.reduce((a,x)=>a+Math.round(x.price*100),0)/100;
const receiptOf=(s,foot)=>s.order.map(x=>x.label+"  "+money(x.price)).concat("Total  "+money(total(s)),foot).filter(Boolean).join("\\n");
const start=app=>({screen:app.root,trail:[],order:[],values:{},message:"",receipt:"",commands:[],url:""});
function run(app,s,id){
  const n=has(app.nodes,id)?app.nodes[id]:null;if(!n)return s;
  const type=n.action.type,target=n.action.target,output=n.action.output,r=Object.assign({},s,{message:"",url:""}),last=s.order[s.order.length-1];let told="";
  if(type==="add_item"){r.order=s.order.concat({label:n.label,price:n.price||0});told=n.label+" added"}
  else if(type==="navigate"){if(has(app.nodes,target)){r.trail=s.trail.concat(s.screen);r.screen=target;told=app.nodes[target].label}else told="No screen called "+target}
  else if(type==="back"){const at=app.nodes[s.screen];r.screen=s.trail.length?s.trail[s.trail.length-1]:at&&at.parent!==null?at.parent:app.root;r.trail=s.trail.slice(0,-1);told=app.nodes[r.screen].label}
  else if(type==="set_value"){const k=target||n.label;r.values=Object.assign({},s.values);r.values[k]=!(has(s.values,k)&&s.values[k]);told=k+" "+(r.values[k]?"on":"off")}
  else if(type==="message")told=target||n.label;
  else if(type==="clear"){r.order=[];told="Order cleared"}
  else if(type==="remove_last"){r.order=s.order.slice(0,-1);told=last?last.label+" removed":"The order is empty"}
  else if(type==="print")told=receiptOf(s,"");
  else if(type==="pay"){told=receiptOf(s,"Paid"+(target?" by "+target:""));r.order=[]}
  else if(type==="open_url"){const u=safeUrl(target);if(u&&output==="browser")r.url=u;told=u||"That link cannot be opened"}
  else if(type==="run")told=target||n.label;
  if(output==="receipt")r.receipt=told;
  else if(output==="command")r.commands=s.commands.concat(told).slice(-50);
  else if(output==="message"||type==="navigate"&&!has(app.nodes,target)||type==="open_url"&&!safeUrl(target))r.message=told;
  return r;
}`;

const inScript = (v: unknown) => JSON.stringify(v).replace(/[<>&\u2028\u2029]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
const inHtml = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function exportHtml(app: RunApp): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>${inHtml(app.name)}</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;grid-template-columns:1fr 300px;background:#12151c;color:#eef1f6;font:15px/1.4 system-ui,sans-serif}
main{padding:16px;display:flex;flex-direction:column;gap:12px;min-width:0}h1{margin:0;font-size:20px;flex:1}header{display:flex;gap:8px;align-items:center}
#pad{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));grid-auto-rows:84px;gap:8px;align-content:start}#pad.placed{display:block;position:relative;flex:1;min-height:70vh}
button{border:0;border-radius:10px;padding:8px 10px;background:#2b3342;color:#fff;font:600 15px system-ui,sans-serif;cursor:pointer;overflow:hidden;overflow-wrap:anywhere}button:active{transform:scale(.97)}button:focus-visible{outline:3px solid #7cc4ff}
button[aria-pressed=true]{box-shadow:inset 0 0 0 3px #7dff8a}button small{display:block;font-weight:500;opacity:.85}.placed>*{position:absolute}.label{padding:8px;opacity:.85}
aside{background:#1a1f2a;padding:16px;display:flex;flex-direction:column;gap:12px}ol{list-style:none;margin:0;padding:0;flex:1;overflow:auto}li,#total{display:flex;justify-content:space-between;gap:8px;padding:4px 0}#total{font-size:20px;font-weight:700;border-top:1px solid #39445a}
pre{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;background:#fff;color:#111;padding:10px;border-radius:6px;font:13px ui-monospace,monospace}pre:empty,#message:empty,#commands:empty{display:none}#message{background:#3d3413;color:#ffe9a8;padding:10px;border-radius:8px}#commands{font:12px ui-monospace,monospace;opacity:.8;white-space:pre-wrap}
@media(max-width:700px){body{grid-template-columns:1fr}}
</style>
</head>
<body>
<main><header><button id="back" type="button">Back</button><h1 id="title"></h1></header><div id="message" role="status"></div><div id="pad"></div></main>
<aside><b>Order</b><ol id="order"></ol><div id="total"><span>Total</span><span id="sum"></span></div><pre id="receipt"></pre><div id="commands"></div></aside>
<script>
const app=${inScript(app)};
${PAGE_RULES}
let state=start(app);
const $=id=>document.getElementById(id),el=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
const ink=c=>{const x=document.createElement("canvas").getContext("2d");x.fillStyle="#2b3342";x.fillStyle=c;const h=x.fillStyle;if(h[0]!=="#")return"#fff";const v=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));return v[0]*.299+v[1]*.587+v[2]*.114>150?"#111":"#fff"};
function go(id){state=run(app,state,id);if(state.commands.length&&app.nodes[id].action.output==="command")window.dispatchEvent(new CustomEvent("mirror-command",{detail:{id,command:state.commands[state.commands.length-1]}}));if(state.url)window.open(state.url,"_blank","noopener,noreferrer");draw()}
function draw(){
  const at=app.nodes[state.screen],kids=at.children.map(id=>app.nodes[id]),placed=kids.length>0&&kids.every(k=>k.rect),pad=$("pad");
  $("title").textContent=state.screen===app.root?app.name:at.label;$("back").hidden=state.screen===app.root;pad.className=placed?"placed":"";pad.replaceChildren();
  for(const k of kids){const b=el(k.kind==="label"?"div":"button",k.label);if(k.kind==="label")b.className="label";else{b.type="button";b.dataset.id=k.id;b.onclick=()=>go(k.id);if(k.price!==null)b.append(el("small",money(k.price)));if(k.key)b.title=k.key;if(k.action.type==="set_value")b.setAttribute("aria-pressed",String(!!state.values[k.action.target||k.label]))}
    if(k.colour){b.style.background=k.colour;b.style.color=ink(k.colour)}if(placed){b.style.left=k.rect[0]*100+"%";b.style.top=k.rect[1]*100+"%";b.style.width=k.rect[2]*100+"%";b.style.height=k.rect[3]*100+"%"}pad.append(b)}
  $("order").replaceChildren(...state.order.map(x=>{const li=el("li",x.label);li.append(el("span",money(x.price)));return li}));$("sum").textContent=money(total(state));$("receipt").textContent=state.receipt;$("message").textContent=state.message;$("commands").textContent=state.commands.join("\\n");
}
$("back").onclick=()=>{const at=app.nodes[state.screen];state=Object.assign({},state,{screen:state.trail.length?state.trail[state.trail.length-1]:at.parent===null?app.root:at.parent,trail:state.trail.slice(0,-1),message:""});draw()};
addEventListener("keydown",e=>{const k=[e.ctrlKey&&"ctrl",e.altKey&&"alt",e.shiftKey&&"shift",e.key.toLowerCase()].filter(Boolean).join("+");const hit=app.nodes[state.screen].children.find(id=>{const n=app.nodes[id];return n.kind!=="label"&&n.key&&n.key.toLowerCase().replace(/\\s/g,"")===k});if(hit!==undefined){e.preventDefault();go(hit)}});
draw();
</script>
</body>
</html>
`;
}

/** ASCII only, and no quote of any kind that PowerShell would end a text on. */
const inPs = (v: unknown) => JSON.stringify(v).replace(/[^\x20-\x7e]|'/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));

export function exportPs1App(app: RunApp): string {
  const nodes = Object.values(app.nodes).map((n) => inPs(n));
  return `# A mirrored app, exported from the Builder. Double-click it, or: powershell -ExecutionPolicy Bypass -File this.ps1
# Commands are only listed, never run, unless you start it with -AllowRun.
param([switch]$AllowRun, [string]$PressFile)
$ErrorActionPreference = 'Stop'
$AppName = (ConvertFrom-Json '[${inPs(app.name)}]')[0]
$Nodes = New-Object 'System.Collections.Generic.Dictionary[string,object]'
foreach ($line in @'
${nodes.join("\n")}
'@ -split "\\r?\\n") { if ($line) { $n = ConvertFrom-Json $line; $Nodes[[string]$n.id] = $n } }
$Root = ''

$S = @{ screen = $Root; trail = @(); order = @(); values = (New-Object 'System.Collections.Generic.Dictionary[string,bool]'); message = ''; receipt = ''; commands = @(); url = '' }
function Money($n) { ([decimal]$n).ToString('0.00', [Globalization.CultureInfo]::InvariantCulture) }
function Get-Total { $t = [decimal]0; foreach ($x in $S.order) { $t += [decimal]$x.price }; $t }
function Get-Receipt([string]$foot) { $l = @($S.order | ForEach-Object { "$($_.label)  $(Money $_.price)" }) + "Total  $(Money (Get-Total))"; if ($foot) { $l += $foot }; $l -join "\`n" }
function Get-SafeUrl([string]$v) { $v = $v.Trim(); if ($v -match '^(https?://[^\\s"\\u0027<>]+|mailto:[^\\s"\\u0027<>]+|tel:[+\\d() -]+)$') { $v } else { '' } }
function Step-Back { $at = $Nodes[$S.screen]; if ($S.trail.Count) { $S.screen = $S.trail[-1] } elseif ($null -ne $at.parent) { $S.screen = [string]$at.parent } else { $S.screen = $Root }; $S.trail = @($S.trail | Select-Object -SkipLast 1) }
function Invoke-Press([string]$id) {
  if (-not $Nodes.ContainsKey($id)) { return }
  $n = $Nodes[$id]; $type = [string]$n.action.type; $target = [string]$n.action.target; $output = [string]$n.action.output
  $S.message = ''; $S.url = ''; $told = ''; $word = $(if ($target) { $target } else { [string]$n.label }); $lost = $false
  switch ($type) {
    'add_item' { $S.order = @($S.order) + @{ label = [string]$n.label; price = $(if ($null -ne $n.price) { $n.price } else { 0 }) }; $told = "$($n.label) added" }
    'navigate' { if ($Nodes.ContainsKey($target)) { $S.trail = @($S.trail) + $S.screen; $S.screen = $target; $told = [string]$Nodes[$target].label } else { $told = "No screen called $target"; $lost = $true } }
    'back' { Step-Back; $told = [string]$Nodes[$S.screen].label }
    'set_value' { $on = -not ($S.values.ContainsKey($word) -and $S.values[$word]); $S.values[$word] = $on; $told = "$word $(if ($on) { 'on' } else { 'off' })" }
    'message' { $told = $word }
    'clear' { $S.order = @(); $told = 'Order cleared' }
    'remove_last' { if ($S.order.Count) { $told = "$($S.order[-1].label) removed"; $S.order = @($S.order | Select-Object -SkipLast 1) } else { $told = 'The order is empty' } }
    'print' { $told = Get-Receipt '' }
    'pay' { $told = Get-Receipt $(if ($target) { "Paid by $target" } else { 'Paid' }); $S.order = @() }
    'open_url' { $u = Get-SafeUrl $target; if ($u) { $told = $u; if ($output -eq 'browser') { $S.url = $u } } else { $told = 'That link cannot be opened'; $lost = $true } }
    'run' { $told = $word }
  }
  if ($output -eq 'receipt') { $S.receipt = $told }
  elseif ($output -eq 'command') { $S.commands = @(@($S.commands) + $told | Select-Object -Last 50) }
  elseif ($output -eq 'message' -or $lost) { $S.message = $told }
}

if ($PressFile) {
  # For checking: presses the ids in a file, one a line, and prints what the app then holds. Opens no window, runs nothing.
  foreach ($id in [IO.File]::ReadAllLines($PressFile)) { Invoke-Press $id }
  $vals = @($S.values.Keys | ForEach-Object { @{ name = $_; on = $S.values[$_] } })
  $json = ConvertTo-Json -Depth 6 -Compress @{ screen = $S.screen; trail = @($S.trail); order = @($S.order); values = $vals; message = $S.message; receipt = $S.receipt; commands = @($S.commands); url = $S.url; total = (Money (Get-Total)) }
  [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($json)); return
}

Add-Type -AssemblyName System.Windows.Forms, System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
function Color([string]$c, [string]$or) { try { if ($c -match '^rgb\\((\\d+)\\s*,\\s*(\\d+)\\s*,\\s*(\\d+)') { [System.Drawing.Color]::FromArgb([Math]::Min(255, [int]$Matches[1]), [Math]::Min(255, [int]$Matches[2]), [Math]::Min(255, [int]$Matches[3])) } elseif ($c) { [System.Drawing.ColorTranslator]::FromHtml($c) } else { [System.Drawing.ColorTranslator]::FromHtml($or) } } catch { [System.Drawing.ColorTranslator]::FromHtml($or) } }
$form = New-Object System.Windows.Forms.Form -Property @{ Text = $AppName; ClientSize = '980,620'; StartPosition = 'CenterScreen'; BackColor = (Color '#12151c'); ForeColor = 'White'; Font = (New-Object System.Drawing.Font 'Segoe UI', 11); KeyPreview = $true }
$pad = New-Object System.Windows.Forms.Panel -Property @{ Dock = 'Fill'; AutoScroll = $true }
$side = New-Object System.Windows.Forms.TextBox -Property @{ Dock = 'Right'; Width = 290; Multiline = $true; ReadOnly = $true; ScrollBars = 'Vertical'; BackColor = (Color '#1a1f2a'); ForeColor = 'White'; BorderStyle = 'None'; TabStop = $false }
$back = New-Object System.Windows.Forms.Button -Property @{ Dock = 'Top'; Height = 40; FlatStyle = 'Flat'; TextAlign = 'MiddleLeft' }
$form.Controls.AddRange(@($pad, $back, $side))
function Invoke-Go([string]$id) {
  Invoke-Press $id
  if ($S.url) { Start-Process $S.url }
  if ($AllowRun -and $Nodes[$id].action.type -eq 'run') { Start-Process -FilePath $env:ComSpec -ArgumentList '/c', ([string]$Nodes[$id].action.target) }
  Show-Screen
}
function Show-Screen {
  $at = $Nodes[$S.screen]; $kids = @($at.children | ForEach-Object { $Nodes[[string]$_] }); $placed = $kids.Count -and -not @($kids | Where-Object { $null -eq $_.rect }).Count
  $back.Text = $(if ($S.screen -eq $Root) { $AppName } else { "<  $($at.label)" }).Replace('&', '&&'); $back.Enabled = $S.screen -ne $Root
  $pad.SuspendLayout(); foreach ($c in @($pad.Controls)) { $pad.Controls.Remove($c); $c.Dispose() }
  $w = $pad.ClientSize.Width - 12; $h = $pad.ClientSize.Height - 12; $cols = [Math]::Max(1, [Math]::Floor($w / 150)); $i = 0
  foreach ($k in $kids) {
    $plain = $k.kind -eq 'label'; $b = $(if ($plain) { New-Object System.Windows.Forms.Label } else { New-Object System.Windows.Forms.Button -Property @{ FlatStyle = 'Flat' } })
    $b.Text = ([string]$k.label + $(if ($null -ne $k.price) { "\`n" + (Money $k.price) })).Replace('&', '&&'); $b.Tag = [string]$k.id; $b.BackColor = Color ([string]$k.colour) $(if ($plain) { '#12151c' } else { '#2b3342' })
    $b.ForeColor = $(if ($b.BackColor.R * .299 + $b.BackColor.G * .587 + $b.BackColor.B * .114 -gt 150) { 'Black' } else { 'White' })
    if ($placed) { $b.SetBounds(6 + $k.rect[0] * $w, 6 + $k.rect[1] * $h, $k.rect[2] * $w, $k.rect[3] * $h) } else { $b.SetBounds(6 + ($i % $cols) * 150, 6 + [Math]::Floor($i / $cols) * 88, 142, 80) }
    if (-not $plain) { $b.Add_Click({ Invoke-Go $this.Tag }); $v = $(if ($k.action.target) { [string]$k.action.target } else { [string]$k.label }); if ($k.action.type -eq 'set_value' -and $S.values.ContainsKey($v) -and $S.values[$v]) { $b.FlatAppearance.BorderSize = 4; $b.FlatAppearance.BorderColor = Color '#7dff8a' } }
    $pad.Controls.Add($b); $i++
  }
  $pad.ResumeLayout()
  $parts = @('ORDER') + @($S.order | ForEach-Object { "$($_.label)   $(Money $_.price)" }) + "TOTAL   $(Money (Get-Total))"
  if ($S.message) { $parts += '', $S.message }; if ($S.receipt) { $parts += '', 'RECEIPT', $S.receipt }; if ($S.commands.Count) { $parts += '', 'COMMANDS'; $parts += $S.commands }
  $side.Text = ($parts -join "\`n") -replace "\\r?\\n", "\`r\`n"
}
$back.Add_Click({ Step-Back; $S.message = ''; Show-Screen })
$form.Add_KeyDown({
  $k = @($(if ($_.Control) { 'ctrl' }), $(if ($_.Alt) { 'alt' }), $(if ($_.Shift) { 'shift' }), ($_.KeyCode.ToString().ToLower() -replace '^d(\\d)$', '$1')) | Where-Object { $_ }
  $hit = $Nodes[$S.screen].children | Where-Object { $x = $Nodes[[string]$_]; $x.kind -ne 'label' -and $x.key -and ($x.key.ToLower() -replace '\\s', '') -eq ($k -join '+') } | Select-Object -First 1
  if ($null -ne $hit) { $_.Handled = $true; Invoke-Go ([string]$hit) }
})
$form.Add_Shown({ Show-Screen }); $form.Add_ResizeEnd({ Show-Screen })
[void]$form.ShowDialog()
`;
}
