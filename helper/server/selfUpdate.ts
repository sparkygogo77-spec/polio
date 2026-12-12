/**
 * 🔄 HELPERBUTTON (J, 8 Dec 2026: "give me a one press update helper button from within its home page"):
 * the Helper updating itself from one press on the Builder's Home.
 *
 * POST /helper/update, from the Builder's own origin only (server.ts checks Host and Origin first), starts
 * the same update.ps1 the "Update Polio Helper" shortcut runs, from this install's program folder:
 * hidden (no window on J's screen) and with -NoWait, so it ends on its own instead of waiting for Enter.
 * The update has to outlive this Helper (install.ps1 stops it, replaces it and starts the new one).
 * 🧰 HELPERHOME (11 Dec 2026): it was spawned with `detached: true`, and Windows PowerShell started that way has no
 * console and ends at once, exit 0, without running a line: every press did nothing. So a short hidden PowerShell,
 * not detached, hands update.ps1 to Windows with Start-Process; that second one outlives both.
 * update.ps1 writes how it goes to <data>\update.json; GET /helper/update reads it, so Home can say why one failed.
 *
 * One update at a time: a second press while one is running answers "already updating" and starts
 * nothing. A Helper run from a work folder (no install) has no update.ps1 and says so.
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** Starts the update; a test passes a stand-in that only records the call. */
export type UpdateSpawner = (file: string, args: string[]) => void;

/** Long enough for install.ps1 to stop, replace and start the Helper; a press after this starts again. */
export const UPDATE_BUSY_MS = 5 * 60_000;
/** update.ps1 writes its first word within a second or two; silent this long, Windows never ran it. */
export const UPDATE_SILENT_MS = 30_000;
/** A run that still says "running" after this was cut off (the PC slept or shut down). */
const UPDATE_DEAD_MS = 20 * 60_000;

export type UpdateStatus = { state: "idle" | "running" | "done" | "failed"; says?: string; at?: number };

export const realUpdateSpawner: UpdateSpawner = (file, args) => {
  const child = spawn(file, args, { stdio: "ignore", windowsHide: true });
  child.on("error", () => { /* status() says the updater never spoke */ });
  child.unref();
};

export function powershellPath(): string {
  return join(process.env.SystemRoot ?? "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
}

/** The arguments of the short PowerShell that hands `script` to Windows, hidden. */
export function handOffArgs(powershell: string, script: string): string[] {
  const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
  return ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command",
    `$q=[string][char]34; Start-Process -FilePath ${q(powershell)} -WindowStyle Hidden -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -File ' + $q + ${q(script)} + $q + ' -NoWait')`];
}

export class SelfUpdate {
  private startedAt = 0;
  private o: { installDir: string | null; stateDir?: string; spawn?: UpdateSpawner; powershell?: string; now?: () => number };
  constructor(o: SelfUpdate["o"]) { this.o = o; }
  private now() { return (this.o.now ?? Date.now)(); }

  /** How the last update went or is going, from update.ps1's own file. */
  status(): UpdateStatus {
    const now = this.now();
    let f: { state?: string; says?: string; at?: number } | null = null;
    const dir = this.o.stateDir ?? (this.o.installDir ? join(this.o.installDir, "data") : null);
    try { if (dir) f = JSON.parse(readFileSync(join(dir, "update.json"), "utf8").replace(/^\uFEFF/, "")); } catch { f = null; }
    const at = typeof f?.at === "number" ? f.at : 0;
    if (this.startedAt && at < this.startedAt - 2_000) {
      return now - this.startedAt > UPDATE_SILENT_MS
        ? { state: "failed", says: "Windows did not run the updater. Use Update Polio Helper in the Start menu.", at: this.startedAt }
        : { state: "running", says: "starting", at: this.startedAt };
    }
    if (!f || !at) return { state: "idle" };
    if (f.state === "running" && now - at > UPDATE_DEAD_MS) return { state: "failed", says: "the last update was cut off part way. Press again.", at };
    const state = f.state === "running" || f.state === "done" || f.state === "failed" ? f.state : "idle";
    return { state, says: typeof f.says === "string" ? f.says.slice(0, 400) : "", at };
  }

  /** What the door answers: started, already running, or why it cannot. */
  start(): { ok: true; started: boolean; message: string } | { ok: false; status: number; error: string } {
    const now = this.now();
    if (!this.o.installDir) return { ok: false, status: 404, error: "this Helper was not installed by setup, so it has no update to run" };
    const script = join(this.o.installDir, "update.ps1");
    if (!existsSync(script)) return { ok: false, status: 404, error: "update.ps1 is missing from the Helper's folder: run Polio Helper Setup again" };
    if (this.startedAt && now - this.startedAt < UPDATE_BUSY_MS && this.status().state === "running") return { ok: true, started: false, message: "already updating" };
    const ps = this.o.powershell ?? powershellPath();
    try {
      (this.o.spawn ?? realUpdateSpawner)(ps, handOffArgs(ps, script));
    } catch (e) {
      return { ok: false, status: 500, error: `the update did not start: ${(e as Error).message}` };
    }
    this.startedAt = now;
    return { ok: true, started: true, message: "updating: the Helper stops, updates and starts again" };
  }
}
