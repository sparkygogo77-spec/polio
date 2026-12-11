/**
 * 🎥 CLIPCAP: THE HELPER'S CLIP KEY, THE PLAIN PARTS (J, 8 Dec 2026: "a far optimized and lighter version of maybe the
 * capture tool i currently have on my pc shadowplay to take short high quality and high framerate video ... of short
 * clips to show what i want movement to be inspired by for iterations").
 *
 * Ctrl+Alt+C (the tray's key, `helper/install/tray.ps1`) starts a clip; the same key stops it, or it stops itself at
 * `CLIP.maxSecs`. The recording is ffmpeg's `ddagrab` (Windows' own Desktop Duplication: the screen never leaves the
 * graphics card) straight into the card's video encoder (`h264_nvenc`), so the processor does almost nothing, the
 * way ShadowPlay works. No NVIDIA encoder: the frames come down to `libx264 ultrafast`. An ffmpeg too old for
 * `ddagrab`: `gdigrab` at 60.
 *
 * Every clip is an .mp4 in Videos\Polio clips, a contact sheet (six frames spread over the clip, one picture a chat
 * can read) and a small .json (length, frame rate, size, encoder, the ffmpeg's own processor use while it recorded).
 * The newest `CLIP.kept` clips stay; older ones go.
 *
 * This file imports nothing that runs: the recorder (`recorder.ts`) and the door (`route.ts`) use it, and the test
 * (`tests/clipcap.mjs`) reads it straight.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const CLIP = {
  /** Frames a second. The monitor's 360 Hz is more than a chat needs, and more frames cost the card more. */
  fps: 120,
  /** A clip stops itself here, whatever happens to the key. */
  maxSecs: 15,
  /** Shorter than this is a slip of the key: it is thrown away. */
  minSecs: 0.6,
  /** How many clips stay on disk. */
  kept: 20,
  /** The contact sheet: frames across and down, and each frame's width. */
  sheet: { cols: 3, rows: 2, width: 480 },
  /** NVENC's constant quality (lower is sharper and bigger); 19 keeps text crisp. */
  cq: 19,
} as const;

export type Encoder = "nvenc" | "x264" | "gdi";
export interface ClipMeta {
  name: string;
  /** Seconds recorded. */
  secs: number;
  fps: number;
  w: number;
  h: number;
  encoder: Encoder;
  /** The ffmpeg's processor use while it recorded, as a share of the whole PC (0-100), or null when it couldn't be read. */
  cpu: number | null;
  /** When it started (ms). */
  at: number;
  /** The .mp4's size in bytes. */
  bytes: number;
  /** Where the .mp4 is on this PC, so a chat can read more frames of it. */
  file: string;
}

export const clipsDirDefault = () => process.env.POLIO_CLIPS_DIR || join(homedir(), "Videos", "Polio clips");

/** A clip's name from when it started: clip-20261211-142233. */
export function clipName(at: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `clip-${at.getFullYear()}${p(at.getMonth() + 1)}${p(at.getDate())}-${p(at.getHours())}${p(at.getMinutes())}${p(at.getSeconds())}`;
}
/** Only names this file makes are served: nothing else on the PC can be asked for. */
export const NAME_RE = /^clip-\d{8}-\d{6}(?:-\d)?$/;

/** Where ffmpeg might be: helper.json's `ffmpeg`, then winget's link, then winget's package, then PATH (the caller tries the bare name last). */
export function ffmpegCandidates(env: NodeJS.ProcessEnv = process.env, configured?: string | null): string[] {
  const out: string[] = [];
  if (configured) out.push(configured);
  const local = env.LOCALAPPDATA;
  if (local) {
    out.push(join(local, "Microsoft", "WinGet", "Links", "ffmpeg.exe"));
    const pk = join(local, "Microsoft", "WinGet", "Packages");
    try {
      for (const d of readdirSync(pk)) if (/^Gyan\.FFmpeg|^BtbN\.FFmpeg/i.test(d)) {
        for (const sub of readdirSync(join(pk, d))) out.push(join(pk, d, sub, "bin", "ffmpeg.exe"));
      }
    } catch { /* no winget packages */ }
  }
  for (const dir of (env.PATH ?? env.Path ?? "").split(";")) if (dir) out.push(join(dir, "ffmpeg.exe"));
  return out.filter((f, i) => out.indexOf(f) === i);
}
export const firstFfmpeg = (cands: readonly string[]) => cands.find((f) => { try { return statSync(f).isFile(); } catch { return false; } }) ?? null;

/** What this ffmpeg can do, from `-encoders` and `-filters`, as the best way to record. */
export function encoderFrom(encoders: string, filters: string): Encoder {
  const dda = /\bddagrab\b/.test(filters);
  if (dda && /\bh264_nvenc\b/.test(encoders)) return "nvenc";
  if (dda && /\blibx264\b/.test(encoders)) return "x264";
  return "gdi";
}

/** The ffmpeg line for a clip. It stops on "q" (the key again) or at `maxSecs`; the .mp4 is finished either way. */
export function recordArgs(encoder: Encoder, out: string, o: { fps?: number; maxSecs?: number; cq?: number } = {}): string[] {
  const fps = o.fps ?? CLIP.fps, secs = o.maxSecs ?? CLIP.maxSecs, cq = o.cq ?? CLIP.cq;
  const head = ["-hide_banner", "-nostats", "-loglevel", "info", "-y"];
  const tail = ["-t", String(secs), "-an", "-movflags", "+faststart", out];
  if (encoder === "nvenc") {
    /* The frames stay on the card: ddagrab hands D3D11 frames to NVENC, nothing is copied to the processor. */
    return [...head, "-f", "lavfi", "-i", `ddagrab=output_idx=0:framerate=${fps}:draw_mouse=1`,
      "-c:v", "h264_nvenc", "-preset", "p4", "-tune", "hq", "-rc", "vbr", "-cq", String(cq), "-b:v", "0", "-g", String(fps * 2), "-bf", "0", ...tail];
  }
  if (encoder === "x264") {
    return [...head, "-f", "lavfi", "-i", `ddagrab=output_idx=0:framerate=${fps}:draw_mouse=1,hwdownload,format=bgra`,
      "-c:v", "libx264", "-preset", "ultrafast", "-crf", "20", "-pix_fmt", "yuv420p", ...tail];
  }
  return [...head, "-f", "gdigrab", "-framerate", String(Math.min(fps, 60)), "-draw_mouse", "1", "-i", "desktop",
    "-c:v", "libx264", "-preset", "ultrafast", "-crf", "20", "-pix_fmt", "yuv420p", ...tail];
}

/** The contact sheet: `cols × rows` frames spread evenly over `secs`, side by side in one jpeg. */
export function sheetArgs(mp4: string, jpg: string, secs: number): string[] {
  const { cols, rows, width } = CLIP.sheet;
  const n = cols * rows;
  const rate = (n / Math.max(secs, 0.1)).toFixed(4);
  return ["-hide_banner", "-loglevel", "error", "-y", "-i", mp4,
    "-vf", `fps=${rate},scale=${width}:-2,tile=${cols}x${rows}:padding=4:margin=4:color=0x05040a`,
    "-frames:v", "1", "-q:v", "4", jpg];
}

/** The output size from ffmpeg's own lines ("Stream #0:0: Video: h264 ... 2560x1440"), or 0×0. */
export function sizeFrom(log: string): { w: number; h: number } {
  const out = log.split(/\r?\n/).findIndex((l) => /^Output #0/.test(l));
  const lines = out >= 0 ? log.split(/\r?\n/).slice(out) : log.split(/\r?\n/);
  for (const l of lines) {
    const m = /Video:.*?\b(\d{3,5})x(\d{3,5})\b/.exec(l);
    if (m) return { w: Number(m[1]), h: Number(m[2]) };
  }
  return { w: 0, h: 0 };
}

/** Processor use as a share of the whole PC: busy seconds over wall seconds over cores, one decimal. */
export const cpuShare = (busySecs: number, wallSecs: number, cores: number) =>
  wallSecs > 0 && cores > 0 ? Math.round((busySecs / wallSecs / cores) * 1000) / 10 : null;

/** The clips on disk, newest first: only those with all three files. */
export function listClips(dir: string): ClipMeta[] {
  let names: string[] = [];
  try { names = readdirSync(dir); } catch { return []; }
  const out: ClipMeta[] = [];
  for (const f of names) {
    if (!f.endsWith(".json")) continue;
    const name = f.slice(0, -5);
    if (!NAME_RE.test(name) || !existsSync(join(dir, `${name}.mp4`)) || !existsSync(join(dir, `${name}.jpg`))) continue;
    try { out.push({ ...(JSON.parse(readFileSync(join(dir, f), "utf8")) as ClipMeta), name, file: join(dir, `${name}.mp4`) }); } catch { /* a half-written one */ }
  }
  return out.sort((a, b) => b.at - a.at);
}

/** The clips past `kept`, oldest first: the ones to delete. */
export const overKept = (clips: readonly ClipMeta[], kept: number = CLIP.kept) => clips.slice(kept).map((c) => c.name);

/** A clip's file, if its name is one of ours and the file is there. */
export function clipFileAt(dir: string, name: string, ext: "mp4" | "jpg"): { path: string; size: number } | null {
  if (!NAME_RE.test(name)) return null;
  const path = join(dir, `${name}.${ext}`);
  try { const s = statSync(path); return s.isFile() ? { path, size: s.size } : null; } catch { return null; }
}

/** The words a chat reads with a clip's sheet: what it is, and where the full clip is. */
export const clipWords = (c: Pick<ClipMeta, "secs" | "fps" | "file">) =>
  `🎥 Screen clip ${c.secs.toFixed(1)} s at ${c.fps} fps (6 frames, left to right then down; the whole clip: ${c.file})`;
