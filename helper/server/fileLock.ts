/** ROWSONLY: share the coordinators' exclusive <file>.lock across the entire read, edit and swap. */
import { closeSync, fstatSync, openSync, readFileSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { basename } from "node:path";

const nap = new Int32Array(new SharedArrayBuffer(4));
const code = (e: unknown) => (e as NodeJS.ErrnoException).code;
const busy = (e: unknown) => ["EACCES", "EPERM", "EBUSY"].includes(code(e) ?? "");

/** Windows can briefly deny a rename or unlink while another handle is closing. */
export function retryBusy(action: () => void) {
  for (let attempt = 0; ; attempt++) {
    try { return action(); }
    catch (e) {
      if (!busy(e) || attempt >= 8) throw e;
      Atomics.wait(nap, 0, 0, 10 * (attempt + 1));
    }
  }
}

function abandoned(text: string, mtimeMs: number) {
  let pid: unknown;
  try { pid = JSON.parse(text)?.pid; } catch { /* a new holder may still be writing its PID */ }
  if (typeof pid === "number" && Number.isInteger(pid) && pid > 0) {
    try { process.kill(pid, 0); return false; }
    catch (e) { return code(e) === "ESRCH"; } // permission denied is no proof of death
  }
  return Date.now() - mtimeMs > 10_000;
}

function reclaim(lock: string): boolean {
  const before = statSync(lock, { bigint: true });
  if (!abandoned(readFileSync(lock, "utf8"), Number(before.mtimeMs))) return false;
  // Serialize stale-lock removal so two waiters cannot unlink each other's new lock.
  const claim = `${lock}.${before.ino}-${before.mtimeNs}.reap`;
  let fd: number;
  try { fd = openSync(claim, "wx"); }
  catch (e) {
    if (code(e) !== "EEXIST") throw e;
    // A crash during cleanup can leave the claim behind. It must age like any other empty lock.
    reclaim(claim);
    return false;
  }
  try {
    const current = statSync(lock, { bigint: true });
    if (current.ino !== before.ino || current.mtimeNs !== before.mtimeNs) return false;
    unlinkSync(lock);
    return true;
  } finally {
    closeSync(fd);
    retryBusy(() => unlinkSync(claim));
  }
}

function acquire(lock: string, waitMs: number) {
  const until = performance.now() + waitMs;
  do {
    try { return openSync(lock, "wx"); }
    catch (e) {
      if (code(e) === "EEXIST") {
        try { if (reclaim(lock)) continue; }
        catch (err) {
          if (code(err) === "ENOENT") continue; // released while we checked
          if (code(err) !== "EEXIST" && !busy(err)) throw err;
        }
      } else if (!busy(e)) throw e;
    }
    Atomics.wait(nap, 0, 0, Math.min(20, until - performance.now()));
  } while (performance.now() < until);
  throw new Error(`Timed out waiting for ${basename(lock)} after ${waitMs} ms. Please retry.`);
}

export function withFileLock<T>(file: string, write: () => T, waitMs = 4_000): T {
  const lock = `${file}.lock`;
  const fd = acquire(lock, waitMs);
  const stillMine = () => {
    const mine = fstatSync(fd, { bigint: true });
    const current = statSync(lock, { bigint: true, throwIfNoEntry: false });
    return current?.ino === mine.ino && current.dev === mine.dev;
  };
  try {
    const owner = `${JSON.stringify({ pid: process.pid, at: Date.now() })}\n`;
    retryBusy(() => writeFileSync(fd, owner));
    retryBusy(() => {
      if (!stillMine()) throw new Error(`Lost ${basename(lock)} before writing. Please retry.`);
    });
    return write();
  } finally {
    try { retryBusy(() => { if (stillMine()) unlinkSync(lock); }); }
    finally { closeSync(fd); }
  }
}
