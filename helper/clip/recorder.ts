/**
 * 🎥 CLIPCAP: THE RECORDER. One clip at a time: `toggle()` starts one, or stops the one running. The tray's key
 * (Ctrl+Alt+C) sends "clip" to the helper, which calls `toggle()`; the Builder can too (POST /clips/toggle).
 *
 * While it records, ffmpeg is the only thing working: no frames pass through node. At the stop the recorder reads
 * ffmpeg's processor time (one PowerShell line), sends "q" so the .mp4 is finished properly, then makes the contact
 * sheet and the .json. The lines it prints start with "@clip" so the tray can show them (a red dot while recording,
 * a note when it is saved or when ffmpeg is missing).
 */
import { spawn, execFile, type ChildProcess } from "node:child_process";
import { mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { join } from "node:path";
import { CLIP, clipName, clipsDirDefault, cpuShare, encoderFrom, ffmpegCandidates, firstFfmpeg, listClips, overKept, recordArgs, sheetArgs, sizeFrom, type ClipMeta, type Encoder } from "./capture.ts";

export type ClipState =
  | { state: "idle"; ffmpeg: boolean; last: string | null; why?: string }
  | { state: "recording"; name: string; since: number; until: number; encoder: Encoder }
  | { state: "saving"; name: string };

const run = (file: string, args: string[], ms = 20000) => new Promise<{ ok: boolean; out: string; err: string }>((done) => {
  execFile(file, args, { windowsHide: true, timeout: ms, maxBuffer: 8 << 20 }, (e, out, err) => done({ ok: !e, out: String(out), err: String(err) }));
});

/** The processor seconds a process has used so far, or null. */
async function busySecs(pid: number): Promise<number | null> {
  if (process.platform !== "win32") return null;
  const r = await run("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `(Get-Process -Id ${pid}).TotalProcessorTime.TotalSeconds`], 8000);
  const n = Number(r.out.trim().replace(",", "."));
  return r.ok && Number.isFinite(n) ? n : null;
}

export interface RecorderOptions {
  dir?: string;
  /** helper.json's `ffmpeg`, when J set one. */
  ffmpeg?: string | null;
  /** Where its "@clip" lines go (the tray reads stdout). */
  say?: (line: string) => void;
  fps?: number;
  maxSecs?: number;
}

export class ClipRecorder {
  readonly dir: string;
  private ff: string | null | undefined;
  private encoder: Encoder | null = null;
  private child: ChildProcess | null = null;
  private log = "";
  private st: ClipState;
  private finished: Promise<void> | null = null;
  /** Reads the processor time just before the stop, while ffmpeg is still there. */
  private stopHere: (() => Promise<void>) | null = null;
  private auto: ReturnType<typeof setTimeout> | null = null;
  private o: RecorderOptions;
  constructor(o: RecorderOptions = {}) {
    this.o = o;
    this.dir = o.dir ?? clipsDirDefault();
    this.st = { state: "idle", ffmpeg: true, last: listClips(this.dir)[0]?.name ?? null };
  }
  private say(line: string) { (this.o.say ?? ((l: string) => console.log(l)))(line); }

  /** The ffmpeg to use, found once. */
  ffmpeg(): string | null {
    if (this.ff === undefined) this.ff = firstFfmpeg(ffmpegCandidates(process.env, this.o.ffmpeg));
    return this.ff;
  }
  /** The best way this ffmpeg can record, asked once. */
  private async best(ff: string): Promise<Encoder> {
    if (this.encoder) return this.encoder;
    const [e, f] = await Promise.all([run(ff, ["-hide_banner", "-encoders"]), run(ff, ["-hide_banner", "-filters"])]);
    return (this.encoder = encoderFrom(e.out, f.out));
  }

  state(): ClipState { return this.st; }
  clips(): ClipMeta[] { return listClips(this.dir); }

  async toggle(): Promise<ClipState> {
    if (this.st.state === "recording") { await this.stop(); return this.st; }
    if (this.st.state === "saving") return this.st;
    return this.start();
  }

  async start(): Promise<ClipState> {
    if (this.st.state !== "idle") return this.st;
    const ff = this.ffmpeg();
    if (!ff) {
      this.st = { state: "idle", ffmpeg: false, last: this.st.last, why: "ffmpeg is not on this PC: run  winget install Gyan.FFmpeg  once, then the key works" };
      this.say(`@clip none ${this.st.why}`);
      return this.st;
    }
    const encoder = await this.best(ff);
    mkdirSync(this.dir, { recursive: true });
    let name = clipName(new Date());
    for (let i = 1; listClips(this.dir).some((c) => c.name === name) && i < 9; i++) name = `${clipName(new Date())}-${i}`;
    const mp4 = join(this.dir, `${name}.mp4`);
    const since = Date.now();
    const maxSecs = this.o.maxSecs ?? CLIP.maxSecs, fps = this.o.fps ?? CLIP.fps;
    this.log = "";
    const child = spawn(ff, recordArgs(encoder, mp4, { fps, maxSecs: maxSecs + 2 }), { windowsHide: true, stdio: ["pipe", "ignore", "pipe"] });
    this.child = child;
    child.stderr!.on("data", (d: Buffer) => { if (this.log.length < 64_000) this.log += d.toString(); });
    this.st = { state: "recording", name, since, until: since + maxSecs * 1000, encoder };
    this.say(`@clip recording ${name} ${encoder} ${fps}fps`);
    let cpuAtStop: number | null = null, wallAtStop = 0;
    const stopHere = async () => {
      /* Read the processor time just before the stop, while the process is still there. */
      if (child.pid) { cpuAtStop = await busySecs(child.pid); wallAtStop = (Date.now() - since) / 1000; }
    };
    this.stopHere = stopHere;
    /* The recorder stops it at maxSecs (so the processor time is read); ffmpeg's own -t is two seconds later, a backstop. */
    this.auto = setTimeout(() => void this.stop(), maxSecs * 1000);
    this.finished = new Promise<void>((done) => {
      child.on("error", (e) => { this.log += String(e); });
      child.on("close", async () => {
        this.child = null;
        if (this.auto) clearTimeout(this.auto);
        this.auto = null;
        const secs = (Date.now() - since) / 1000;
        this.st = { state: "saving", name };
        await this.finish(ff, name, mp4, Math.min(secs, maxSecs), fps, encoder, since, cpuAtStop !== null ? cpuShare(cpuAtStop, wallAtStop, cpus().length) : null);
        done();
      });
    });
    return this.st;
  }

  async stop(): Promise<void> {
    if (this.st.state !== "recording" || !this.child) return;
    await this.stopHere?.();
    this.stopHere = null;
    try { this.child?.stdin?.write("q"); this.child?.stdin?.end(); } catch { /* it ended on its own */ }
    const c = this.child;
    const kill = setTimeout(() => { try { c?.kill(); } catch { /* gone */ } }, 6000);
    await this.finished;
    clearTimeout(kill);
  }

  /** Wait for a clip that is running to end by itself (tests). */
  async settle() { await this.finished; }

  private async finish(ff: string, name: string, mp4: string, secs: number, fps: number, encoder: Encoder, at: number, cpu: number | null) {
    let bytes = 0;
    try { bytes = statSync(mp4).size; } catch { /* nothing written */ }
    if (!bytes || secs < CLIP.minSecs) {
      for (const ext of ["mp4", "jpg", "json"]) rmSync(join(this.dir, `${name}.${ext}`), { force: true });
      const why = bytes ? "too short, thrown away" : `ffmpeg wrote nothing: ${this.log.split(/\r?\n/).filter(Boolean).slice(-2).join(" / ").slice(0, 300)}`;
      this.st = { state: "idle", ffmpeg: true, last: this.st.state === "idle" ? this.st.last : null, why };
      this.say(`@clip none ${why}`);
      return;
    }
    const { w, h } = sizeFrom(this.log);
    const jpg = join(this.dir, `${name}.jpg`);
    const sheet = await run(ff, sheetArgs(mp4, jpg, secs), 30000);
    const meta: ClipMeta = { name, secs: Math.round(secs * 10) / 10, fps, w, h, encoder, cpu, at, bytes, file: mp4 };
    if (sheet.ok) writeFileSync(join(this.dir, `${name}.json`), JSON.stringify(meta, null, 1));
    for (const old of overKept(listClips(this.dir))) for (const ext of ["mp4", "jpg", "json"]) rmSync(join(this.dir, `${old}.${ext}`), { force: true });
    this.st = { state: "idle", ffmpeg: true, last: sheet.ok ? name : null, ...(sheet.ok ? {} : { why: "the contact sheet could not be made" }) };
    this.say(sheet.ok ? `@clip saved ${name} ${meta.secs}s cpu ${cpu ?? "?"}%` : `@clip none the contact sheet could not be made`);
  }
}
