// Each build has its own folder, and current.json names the one to open. A window that is already up keeps the files it
// started from, and a build that fails or is still running is never seen. Plain files only: no bundler is loaded here.
import { existsSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

export const VERSION = /^v-\d{8}T\d{9}Z-\d+$/;
const KEEP = 3, YOUNG_MS = 3600_000;

export const stampOf = (now = new Date(), pid = process.pid) => `v-${now.toISOString().replace(/[-:.]/g, "")}-${pid}`;

/** The build to open: { version, builtAt, files, sources }, or null when there is none whole. */
export function readCurrent(out) {
  try {
    const c = JSON.parse(readFileSync(join(out, "current.json"), "utf8"));
    if (!VERSION.test(c?.version) || !Array.isArray(c.files) || !c.files.length) return null;
    return c.files.every((f) => existsSync(join(out, c.version, f))) ? c : null;
  } catch { return null; }
}

/** Swaps current.json in whole. Windows refuses a rename while somebody is reading the old one, so it is tried again. */
export async function publish(out, record) {
  if (!VERSION.test(record.version)) throw new Error(`Not a build folder: ${record.version}`);
  const missing = record.files.filter((f) => !existsSync(join(out, record.version, f)));
  if (missing.length) throw new Error(`The build is missing ${missing.join(", ")}`);
  /* C122 Fable Low: two builds at once (the one a launch starts beside the window, and one by hand): the one that began
     first could end last and put its older build back as current. A build that began later read newer files, so it stays. */
  const now = readCurrent(out);
  if (now && now.version > record.version) { prune(out, now.version); return false; }
  const to = join(out, "current.json"), tmp = `${to}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(record));
  for (let i = 0; ; i++) {
    try { renameSync(tmp, to); break; }
    catch (e) {
      if (i >= 40 || !["EPERM", "EBUSY", "EACCES"].includes(e.code)) { rmSync(tmp, { force: true }); throw e; }
      await delay(50);
    }
  }
  prune(out, record.version);
  return true;
}

/** Old builds go, but never the current one, the newest three, or one young enough to be another build still running. */
export function prune(out, current, now = Date.now()) {
  const all = readdirSync(out).filter((n) => VERSION.test(n)).sort().reverse();
  for (const n of all.slice(KEEP)) {
    if (n === current) continue;
    try { if (now - statSync(join(out, n)).mtimeMs > YOUNG_MS) rmSync(join(out, n), { recursive: true, force: true }); } catch { /* the next build tries again */ }
  }
}

/** True when a file the build was made from has changed since it began, or is gone. The list is the bundler's own. */
export function isStale(root, current) {
  if (!current || !Array.isArray(current.sources) || !current.sources.length) return true;
  const since = Date.parse(current.builtAt);
  return current.sources.some((f) => !(statSync(join(root, f), { throwIfNoEntry: false })?.mtimeMs <= since));
}
