/**
 * 🛠 PIPELINE (12 Dec 2026): stop a program and everything under it, and always come back with an answer.
 *
 * `taskkill /T` asks Windows' process database (WMI) who the children are. With J's PC busy that call hung for hours: the
 * guard's look never ended (its log said "could not read the PC"), and three game tests kept their build slot for 3, 4
 * and 6 hours. So taskkill gets LIMIT_MS; past that, or when it fails, the program itself is ended directly (its children
 * are then leftovers with no chat, which the guard's next looks stop). The answer is whether the program is gone.
 */
import { execFile } from "node:child_process";

export const LIMIT_MS = 15_000;
type Run = (file: string, args: string[], opts: { windowsHide: boolean; timeout: number }, done: (err: Error | null) => void) => unknown;
export type StopDeps = { run?: Run; kill?: (pid: number) => void; alive?: (pid: number) => boolean; platform?: string; limitMs?: number };

const isAlive = (pid: number) => { try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === "EPERM"; } };

export function stopTree(pid: number, deps: StopDeps = {}): Promise<boolean> {
  const { run = execFile as unknown as Run, kill = (p) => process.kill(p, "SIGKILL"), alive = isAlive, platform = process.platform, limitMs = LIMIT_MS } = deps;
  if (platform !== "win32") return Promise.resolve(false);
  return new Promise((done) => {
    let over = false;
    const end = (ok: boolean) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      if (ok) return done(true);
      try { kill(pid); } catch { /* gone already, or not ours to end */ }
      setTimeout(() => done(!alive(pid)), 50);
    };
    const timer = setTimeout(() => end(false), limitMs + 1000); // even when the killed taskkill never reports back
    try { run("taskkill.exe", ["/PID", String(pid), "/T", "/F"], { windowsHide: true, timeout: limitMs }, (err) => end(!err)); } catch { end(false); }
  });
}
