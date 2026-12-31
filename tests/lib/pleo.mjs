/**
 * Where J's Pleo folder (agents/, handovers/) is, for the tests that run its scripts. A `work-*` checkout sits inside it;
 * the main checkout sits beside it, as `../New folder`. POLIO_TURBO_ROOT names it outright.
 * Told by lanes.json and the queue scripts: a stray `agents` or `handovers` folder elsewhere is not it.
 */
import { existsSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const PLACES = [process.env.POLIO_TURBO_ROOT, resolve(REPO, ".."), resolve(REPO, "..", "New folder")].filter(Boolean);
export const PLEO = PLACES.find((p) => existsSync(join(p, "handovers", "lanes.json")) && existsSync(join(p, "agents", "queue"))) ?? PLACES[0];

/** A handover by name: handovers/open/, else the newest archive folder that kept it. The open path when neither has it. */
export function handoverFile(name) {
  const open = join(PLEO, "handovers", "open", name), archive = join(PLEO, "handovers", "archive");
  if (existsSync(open) || !existsSync(archive)) return open;
  const kept = readdirSync(archive).filter((d) => d.startsWith("open-")).sort().reverse().map((d) => join(archive, d, name));
  return kept.find((p) => existsSync(p)) ?? open;
}
/** lanes.json, then its archived copies, newest first: an answered question leaves the live file. */
export function lanesFiles() {
  const ho = join(PLEO, "handovers"), archive = join(ho, "archive");
  const old = existsSync(archive) ? readdirSync(archive).filter((f) => /^lanes-.*\.json$/.test(f)).sort().reverse() : [];
  return [join(ho, "lanes.json"), ...old.map((f) => join(archive, f))].filter((p) => existsSync(p));
}
