/**
 * 🔄 HELPERBUTTON (J, 8 Dec 2026: "give me a one press update helper button from within its home page"):
 * the Helper updating itself from one press on the Builder's Home.
 *
 * POST /helper/update, from the Builder's own origin only (server.ts checks Host and Origin first), starts
 * the same update.ps1 the "Update Polio Helper" shortcut runs, from this install's program folder:
 * hidden (no window on J's screen) and with -NoWait, so it ends on its own instead of waiting for Enter.
 * It is started detached: install.ps1 stops this Helper, replaces it and starts the new one, and the
 * update has to outlive the program that started it. The Builder sees it come back on GET /health.
 *
 * One update at a time: a second press while one is running answers "already updating" and starts
 * nothing. A Helper run from a work folder (no install) has no update.ps1 and says so.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

/** Starts the update; a test passes a stand-in that only records the call. */
export type UpdateSpawner = (file: string, args: string[]) => void;

/** Long enough for install.ps1 to stop, replace and start the Helper; a press after this starts again. */
export const UPDATE_BUSY_MS = 5 * 60_000;

export const realUpdateSpawner: UpdateSpawner = (file, args) => {
  const child = spawn(file, args, { detached: true, stdio: "ignore", windowsHide: true });
  child.on("error", () => { /* nothing to tell: the Builder sees the Helper never went away */ });
  child.unref();
};

export function powershellPath(): string {
  return join(process.env.SystemRoot ?? "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
}

export class SelfUpdate {
  private startedAt = 0;
  private o: { installDir: string | null; spawn?: UpdateSpawner; powershell?: string; now?: () => number };
  constructor(o: { installDir: string | null; spawn?: UpdateSpawner; powershell?: string; now?: () => number }) { this.o = o; }

  /** What the door answers: started, already running, or why it cannot. */
  start(): { ok: true; started: boolean; message: string } | { ok: false; status: number; error: string } {
    const now = (this.o.now ?? Date.now)();
    if (!this.o.installDir) return { ok: false, status: 404, error: "this Helper was not installed by setup, so it has no update to run" };
    const script = join(this.o.installDir, "update.ps1");
    if (!existsSync(script)) return { ok: false, status: 404, error: "update.ps1 is missing from the Helper's folder: run Polio Helper Setup again" };
    if (this.startedAt && now - this.startedAt < UPDATE_BUSY_MS) return { ok: true, started: false, message: "already updating" };
    try {
      (this.o.spawn ?? realUpdateSpawner)(this.o.powershell ?? powershellPath(), ["-NoProfile", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-File", script, "-NoWait"]);
    } catch (e) {
      return { ok: false, status: 500, error: `the update did not start: ${(e as Error).message}` };
    }
    this.startedAt = now;
    return { ok: true, started: true, message: "updating: the Helper stops, updates and starts again" };
  }
}
