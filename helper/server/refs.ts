/**
 * 📡 FEEDIN 3 (J, 1 Dec 2026: "maybe i should be able to see the images you use as inspiration in my coordinator"): the
 * reference pictures chats work from, kept in `handovers/open/<lane>/refs/`. GET /lanes/refs lists them (paths the
 * picture door `/lanes/file/` serves), newest lane first; nothing else is read or sent.
 */
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

export type LaneRefs = { lane: string; at: number; files: string[] };
const PICTURE = /\.(png|jpe?g|gif|webp)$/i;
const SAFE = /^[A-Za-z0-9][\w.-]*$/;

export function readRefs(handovers: string, perLane = 24): LaneRefs[] {
  const out: LaneRefs[] = [];
  let lanes: string[] = [];
  try { lanes = readdirSync(join(handovers, "open")); } catch { return out; }
  for (const lane of lanes) {
    if (!SAFE.test(lane)) continue;
    const dir = join(handovers, "open", lane, "refs");
    let names: string[] = [];
    try { if (!statSync(dir).isDirectory()) continue; names = readdirSync(dir); } catch { continue; }
    const files = names.filter((n) => SAFE.test(n) && PICTURE.test(n))
      .map((n) => { try { const st = statSync(join(dir, n)); return st.isFile() ? { n, at: st.mtimeMs } : null; } catch { return null; } })
      .filter((x): x is { n: string; at: number } => !!x)
      .sort((a, b) => b.at - a.at)
      .slice(0, perLane);
    if (files.length) out.push({ lane, at: files[0]!.at, files: files.map((f) => `open/${lane}/refs/${f.n}`) });
  }
  return out.sort((a, b) => b.at - a.at);
}
