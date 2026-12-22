/**
 * ⚡ ROWSONLY: the coordinators' scripts hold `<file>.lock` while they read, change and write lanes.json
 * (`agents/lib/atomic-store.mjs`). The Helper wrote without asking, so an answer J gave inside that moment was written
 * over. It takes the same lock now. It never waits long: a lock still held after `waitMs`, or left by something that
 * died, is passed by and the write goes ahead as it always did.
 */
import { closeSync, openSync, statSync, unlinkSync, writeSync } from "node:fs";

const nap = new Int32Array(new SharedArrayBuffer(4));
export function withFileLock<T>(file: string, write: () => T, waitMs = 600): T {
  const lock = `${file}.lock`, until = Date.now() + waitMs;
  let mine = false;
  while (!mine) {
    try {
      const fd = openSync(lock, "wx");
      mine = true;
      try { writeSync(fd, `${JSON.stringify({ pid: process.pid, at: Date.now() })}\n`); } finally { closeSync(fd); }
    } catch (e) {
      /* Windows says EPERM for a moment while the last holder's lock is going. */
      if (mine || !["EEXIST", "EPERM", "EBUSY"].includes((e as NodeJS.ErrnoException).code ?? "")) break;
      let age = 0;
      try { age = Date.now() - statSync(lock).mtimeMs; } catch { /* gone again */ }
      if (age > 30_000 || Date.now() >= until) break;
      Atomics.wait(nap, 0, 0, 15);
    }
  }
  try { return write(); } finally { if (mine) try { unlinkSync(lock); } catch { /* already gone */ } }
}
