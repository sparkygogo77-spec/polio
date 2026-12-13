#!/usr/bin/env node
/**
 * 🎥 CLIPCAP: THE HELPER'S CLIP KEY (J, 8 Dec 2026: "a far optimized and lighter version of maybe the capture tool i
 * currently have on my pc shadowplay to take short high quality and high framerate video").
 *
 *   1. the plain parts: names, the ffmpeg line (ddagrab into NVENC, x264 and gdigrab as fallbacks), the contact
 *      sheet, the size from ffmpeg's lines, the processor share, the kept list;
 *   2. the door: GET /clips for the Builder only, a sheet and an .mp4 by name, nothing else by any other name;
 *      no ffmpeg says so in words;
 *   3. the chip: only clips made while the page is open (or just before) come in, once each;
 *   4. the tray: its key compiles and Windows takes Ctrl+Alt+C; "clip" reaches the recorder through trayCommands;
 *   5. (when ffmpeg is on this PC) a real 3 s clip: an .mp4, its sheet and its .json, and how much processor
 *      ffmpeg used while it recorded.
 *
 *   node tests/clipcap.mjs
 *
 * Covers: helper/clip/*, helper/server/server.ts, helper/server/main.ts, helper/install/tray.ps1,
 *         src/features/agents/clip/capture/*
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, existsSync, readFileSync, statSync } from "node:fs";
import { tmpdir, cpus } from "node:os";
import { join } from "node:path";

let failed = 0;
const ok = (cond, name, extra = "") => { console.log(`${cond ? "  ok  " : "  FAIL"} ${name}${cond || !extra ? "" : `  (${extra})`}`); if (!cond) failed++; };

const C = await import("../helper/clip/capture.ts");
const R = await import("../helper/clip/recorder.ts");
const L = await import("../src/features/agents/clip/capture/clipList.ts");
const Sv = await import("../helper/server/server.ts");
const Pa = await import("../helper/server/pairing.ts");
const M = await import("../helper/server/main.ts");
const B = "https://builder.test";

console.log("1. the plain parts");
ok(C.clipName(new Date(2026, 11, 11, 9, 5, 7)) === "clip-20261211-090507", "a clip is named from when it started");
ok(C.NAME_RE.test("clip-20261211-090507") && !C.NAME_RE.test("../secret") && !C.NAME_RE.test("clip-1"), "only those names are served");
ok(C.encoderFrom(" V..... h264_nvenc  NVIDIA\n V..... libx264", " ... ddagrab  |->V") === "nvenc", "ddagrab and NVENC: recorded on the card");
ok(C.encoderFrom(" V..... libx264", " ... ddagrab") === "x264" && C.encoderFrom(" V..... h264_nvenc", "") === "gdi", "no NVENC: x264; no ddagrab: gdigrab");
const nv = C.recordArgs("nvenc", "o.mp4").join(" ");
ok(/ddagrab=output_idx=0:framerate=120/.test(nv) && /-c:v h264_nvenc/.test(nv) && /-t 15 /.test(nv) && /\+faststart o\.mp4$/.test(nv) && !/hwdownload/.test(nv), "NVENC line: 120 fps, frames never leave the card, 15 s cap", nv);
ok(/hwdownload,format=bgra/.test(C.recordArgs("x264", "o.mp4").join(" ")) && /gdigrab -framerate 60/.test(C.recordArgs("gdi", "o.mp4").join(" ")), "the fallbacks");
ok(/fps=1\.5000,scale=480:-2,tile=3x2/.test(C.sheetArgs("a.mp4", "a.jpg", 4).join(" ")), "the sheet: 6 frames spread over the clip, 3 by 2");
ok(JSON.stringify(C.sizeFrom("Input #0, lavfi\n  Stream #0:0: Video: d3d11 1920x1080\nOutput #0, mp4\n  Stream #0:0: Video: h264 (Main), nv12, 2560x1440, q=2-31")) === '{"w":2560,"h":1440}', "the size is read from the output stream");
ok(C.cpuShare(1.6, 4, 16) === 2.5 && C.cpuShare(1, 0, 8) === null, "processor share of the whole PC");
const dir = mkdtempSync(join(tmpdir(), "clipcap-"));
const fake = (name, at) => { for (const e of ["mp4", "jpg"]) writeFileSync(join(dir, `${name}.${e}`), e === "jpg" ? Buffer.from([0xff, 0xd8, 0xff, 0xd9]) : "MP4"); writeFileSync(join(dir, `${name}.json`), JSON.stringify({ name, secs: 3, fps: 120, w: 1920, h: 1080, encoder: "nvenc", cpu: 1.2, at, bytes: 3, file: "x" })); };
fake("clip-20261211-090000", 1000); fake("clip-20261211-090100", 2000);
writeFileSync(join(dir, "clip-20261211-090200.mp4"), "half");
const list = C.listClips(dir);
ok(list.length === 2 && list[0].name === "clip-20261211-090100" && list[0].file === join(dir, "clip-20261211-090100.mp4"), "the list: newest first, only whole clips, the file path from here");
ok(JSON.stringify(C.overKept(list, 1)) === '["clip-20261211-090000"]', "past the kept count, the oldest go");
ok(C.clipFileAt(dir, "clip-20261211-090000", "jpg") && !C.clipFileAt(dir, "..\\x", "jpg"), "a file only by a clip's name");
ok(C.firstFfmpeg(C.ffmpegCandidates({ PATH: "C:\\nowhere" }, join(dir, "nope.exe"))) === null, "no ffmpeg anywhere: null");

console.log("2. the door");
const noFf = new R.ClipRecorder({ dir, ffmpeg: null, say: () => {} });
noFf.ffmpeg = () => null;
const helper = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: B, clips: noFf });
const at = (p) => `http://127.0.0.1:${helper.port}${p}`;
try {
  const r = await fetch(at("/clips"), { headers: { origin: B } });
  const j = await r.json();
  ok(r.status === 200 && r.headers.get("access-control-allow-origin") === B && j.clips.length === 2 && j.ffmpeg === false, "GET /clips: the Builder gets the list, and that ffmpeg is missing");
  ok((await fetch(at("/clips"), { headers: { origin: "https://evil.test" } })).status === 403, "another site is refused");
  ok((await fetch(at("/clips"))).status === 403, "no origin may not list them");
  const img = await fetch(at("/clips/clip-20261211-090100.jpg"));
  ok(img.status === 200 && img.headers.get("content-type") === "image/jpeg" && (await img.arrayBuffer()).byteLength === 4, "the sheet, as an <img> asks for it");
  ok((await fetch(at("/clips/clip-20261211-090100.mp4"), { headers: { origin: B } })).headers.get("content-type") === "video/mp4", "the clip itself");
  ok((await fetch(at("/clips/clip-20261211-090200.json"))).status !== 200 && (await fetch(at("/clips/notaclip.jpg"))).status === 404, "nothing else by any name");
  const t = await (await fetch(at("/clips/toggle"), { method: "POST", headers: { origin: B } })).json();
  ok(t.now.state === "idle" && /winget install Gyan\.FFmpeg/.test(t.now.why), "no ffmpeg: the key says how to get it", JSON.stringify(t));
} finally { await helper.close(); }

console.log("3. the chip");
const seen = new Set(["b"]);
const fresh = L.freshClips([{ name: "c", at: 300 }, { name: "a", at: 50 }, { name: "b", at: 200 }, { name: "d", at: 250 }], 100, seen);
ok(fresh.map((c) => c.name).join() === "d,c", "only new clips since the page opened, oldest first so the newest ends at the front");
ok(L.pickIdOf("clip-1") === "screenclip:clip-1" && /Screen clip 3\.0 s at 120 fps .*C:\\x\.mp4/.test(L.clipWords({ secs: 3, fps: 120, file: "C:\\x.mp4" })), "its words say how long and where the whole clip is");
const strip = readFileSync(new URL("../src/features/agents/clip/ClipStrip.tsx", import.meta.url), "utf8");
ok(/useEffect\(\(\) => watchScreenClips\(\), \[\]\)/.test(strip), "the C-Panel's strip watches the Helper's clips");

console.log("4. the tray");
let pressed = 0;
await M.trayCommands({ control: async () => ({ ok: true }), snapshot: () => [] }, () => {}, undefined, () => { pressed++; })("clip");
ok(pressed === 1, '"clip" from the tray reaches the recorder');
if (process.platform === "win32") {
  const ps = join(dir, "compile.ps1");
  writeFileSync(ps, `param([string]$Tray)
$t = Get-Content -Raw $Tray
$errs = $null; $null = [System.Management.Automation.Language.Parser]::ParseFile($Tray, [ref]$null, [ref]$errs)
$m = "-ReferencedAssemblies System.Windows.Forms -TypeDefinition @'"; $i = $t.IndexOf($m) + $m.Length; $j = $t.IndexOf("'@", $i)
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -ReferencedAssemblies System.Windows.Forms -TypeDefinition $t.Substring($i, $j - $i)
$k = New-Object PolioClipKey; $took = $k.Take(); $k.Dispose(); $held = 0; $other = $false
if (-not $k.Ok) {
  # Is it only that another program (the real tray) holds the key? Windows says 1409; the same class then has to get a key nobody holds.
  Add-Type -Namespace Clip -Name Ask -MemberDefinition '[System.Runtime.InteropServices.DllImport("user32.dll", SetLastError = true)] public static extern bool RegisterHotKey(System.IntPtr h, int id, uint mods, uint vk); public static int Why() { return RegisterHotKey(System.IntPtr.Zero, 1, 0x4003, 0x43) ? 0 : System.Runtime.InteropServices.Marshal.GetLastWin32Error(); }'
  $held = [Clip.Ask]::Why()
  Add-Type -ReferencedAssemblies System.Windows.Forms -TypeDefinition $t.Substring($i, $j - $i).Replace('PolioClipKey', 'PolioClipKeyFree').Replace('0x4003, 0x43', '0x4007, 0x86')
  $f = New-Object PolioClipKeyFree; $other = $f.Ok; $took = $f.Take(); $f.Dispose()
}
"parse=$($errs.Count) key=$($k.Ok) took=$took held=$held other=$other"`);
  const out = execFileSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps, "-Tray", join(import.meta.dirname, "..", "helper", "install", "tray.ps1")], { encoding: "utf8" }).trim();
  ok(/parse=0 /.test(out), "tray.ps1 parses", out);
  ok(/key=True took=False/.test(out) || /key=False took=False held=1409 other=True/.test(out), "the key compiles and Windows takes Ctrl+Alt+C (or, while the real tray holds it, the same code takes a free key)", out);
}

console.log("5. a real clip");
const real = new R.ClipRecorder({ dir: mkdtempSync(join(tmpdir(), "clipcap-real-")), say: (l) => console.log(`        ${l}`), maxSecs: 15 });
if (!real.ffmpeg()) console.log("  skip  no ffmpeg on this PC (winget install Gyan.FFmpeg)");
else {
  const s = await real.start();
  ok(s.state === "recording", `recording (${s.encoder})`);
  await new Promise((d) => setTimeout(d, 3000));
  await real.stop();
  const c = real.clips()[0];
  ok(!!c && existsSync(c.file) && statSync(c.file).size > 10_000, "an .mp4", c ? `${statSync(c.file).size} bytes` : "none");
  ok(!!c && c.w > 0 && c.h > 0 && c.secs >= 2.5 && c.secs <= 4, `${c?.w}x${c?.h}, ${c?.secs} s at ${c?.fps} fps`);
  ok(!!c && existsSync(join(real.dir, `${c.name}.jpg`)), "its contact sheet");
  ok(!!c && typeof c.cpu === "number" && c.cpu < 10, `ffmpeg used ${c?.cpu}% of the whole PC (${cpus().length} threads) while it recorded`);
  console.log(`        the clip: ${c?.file}`);
}

console.log(failed ? `\n${failed} FAILED` : "\nall ok");
process.exit(failed ? 1 : 0);
