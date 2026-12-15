import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { readDoc, safeId, progressOf, type ResearchDoc } from "./format.ts";

/** Server only: the research folder beside the checkout, or `RESEARCH_DIR`. */
export function researchDir(): string {
  return process.env.RESEARCH_DIR || join(process.cwd(), "..", "handovers", "open", "research");
}

export type ResearchRow = { id: string; kind: ResearchDoc["kind"]; title: string; status: ResearchDoc["status"]; updatedAt: number; progress: number; by?: ResearchDoc["by"]; question?: string; thesis?: string };

/* 🧺 SWEEPUP (NEONRESEARCH): each report kept by its file's time and size, so the list read every 20 s parses only what changed. */
const kept = new Map<string, { mtimeMs: number; size: number; doc: ResearchDoc | null }>();
export function readResearch(dir: string, id: string): ResearchDoc | null {
  const safe = safeId(id);
  if (!safe) return null;
  const file = join(dir, `${safe}.json`);
  try {
    if (!existsSync(file)) { kept.delete(file); return null; }
    const st = statSync(file), k = kept.get(file);
    if (k && k.mtimeMs === st.mtimeMs && k.size === st.size) return k.doc;
    let doc: ResearchDoc | null = null;
    try { doc = readDoc(JSON.parse(readFileSync(file, "utf8"))); } catch { return null; /* caught mid-write: not kept */ }
    kept.set(file, { mtimeMs: st.mtimeMs, size: st.size, doc });
    return doc;
  } catch { return null; }
}

/** Every report and timeline in the folder, newest first (index.json and half-written .tmp files skipped). */
export function listResearch(dir: string): ResearchRow[] {
  let names: string[] = [];
  try { names = existsSync(dir) && statSync(dir).isDirectory() ? readdirSync(dir).filter((n) => n.endsWith(".json") && n !== "index.json") : []; } catch { return []; }
  const rows: ResearchRow[] = [];
  for (const n of names) {
    const doc = readResearch(dir, n.slice(0, -5));
    if (doc) rows.push({ id: doc.id, kind: doc.kind, title: doc.title, status: doc.status, updatedAt: doc.updatedAt, progress: progressOf(doc), by: doc.by, question: doc.question, thesis: doc.closing.thesis });
  }
  return rows.sort((a, b) => b.updatedAt - a.updatedAt);
}
