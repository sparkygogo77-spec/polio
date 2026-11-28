/**
 * 🌳 SKILLTREE: the agents' kits as the Builder's skill tree reads them (GET /lanes/kits), read only.
 *
 *   · kits: each `.claude/skills/kit-*` beside the lanes file's Pleo folder: its id, the words its SKILL.md adds to a
 *     chat, its one-line description, its step budget, whether it is an add-on.
 *   · addOns: per chat (session id), the add-on kits its brief's `Kit:` line names ("builder-lane + drawing-loop"),
 *     since a row's `kit` holds only the base kit.
 *
 * Nothing is written; only files under `<Pleo>/.claude/skills/kit-*` and `<Pleo>/handovers/**.md` are read.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";

export type KitRead = { id: string; words: number; carries: string; budget: number | null; addOn: boolean };
export type KitsRead = { kits: KitRead[]; addOns: Record<string, string[]> };

const words = (t: string) => (t.match(/\S+/g) ?? []).length;

/** The skill's own text without its front matter, and the front matter's description. */
function readSkill(text: string): { body: string; description: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  const head = m?.[1] ?? "";
  const description = (/^description:\s*(.*)$/m.exec(head)?.[1] ?? "").trim().replace(/^["']|["']$/g, "");
  return { body: m ? text.slice(m[0].length) : text, description };
}

export function readKits(pleo: string): KitRead[] {
  const skills = join(pleo, ".claude", "skills");
  if (!existsSync(skills)) return [];
  const out: KitRead[] = [];
  for (const d of readdirSync(skills)) {
    if (!/^kit-[a-z0-9-]+$/.test(d)) continue;
    const dir = join(skills, d);
    try {
      if (!statSync(dir).isDirectory()) continue;
      const md = join(dir, "SKILL.md");
      const s = existsSync(md) ? readSkill(readFileSync(md, "utf8")) : { body: "", description: "" };
      let meta: { budget?: unknown; addOn?: unknown } = {};
      try { meta = JSON.parse(readFileSync(join(dir, "kit.json"), "utf8")) as typeof meta; } catch { /* no kit.json: a skill alone */ }
      out.push({ id: d.slice(4), words: words(s.body), carries: s.description.slice(0, 240), budget: typeof meta.budget === "number" ? meta.budget : null, addOn: meta.addOn === true });
    } catch { /* unreadable: left out */ }
  }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}

/** "Kit: builder-lane + drawing-loop · Files: …" → ["builder-lane", "drawing-loop"]. */
export function kitLine(text: string): string[] {
  const m = /^\s*Kit:\s*([^·\n]*)/m.exec(text.slice(0, 4000));
  if (!m) return [];
  return (m[1] ?? "").split(/[+,&]/).map((w) => w.trim().toLowerCase().replace(/^kit-/, "")).filter((w) => /^[a-z0-9-]{2,40}$/.test(w));
}

/** A brief path from a row, only when it is a .md under the handovers folder. */
function briefAt(pleo: string, rel: unknown): string | null {
  if (typeof rel !== "string" || !/\.md$/i.test(rel) || rel.includes("\0")) return null;
  const root = resolve(pleo, "handovers");
  const p = resolve(pleo, rel);
  return p.startsWith(root + sep) && existsSync(p) ? p : null;
}

export function readKitsFor(lanesFile: string): KitsRead {
  const pleo = dirname(dirname(lanesFile));
  const kits = readKits(pleo);
  const addIds = new Set(kits.filter((k) => k.addOn).map((k) => k.id));
  const addOns: Record<string, string[]> = {};
  try {
    const lanes = JSON.parse(readFileSync(lanesFile, "utf8")) as { coordinators?: { chats?: { id?: unknown; brief?: unknown }[] }[] };
    for (const co of lanes.coordinators ?? []) {
      for (const c of co.chats ?? []) {
        if (typeof c.id !== "string") continue;
        const at = briefAt(pleo, c.brief);
        if (!at) continue;
        try {
          const adds = kitLine(readFileSync(at, "utf8")).filter((k) => addIds.has(k));
          if (adds.length) addOns[c.id] = adds;
        } catch { /* gone: none */ }
      }
    }
  } catch { /* no lanes file: no add-ons */ }
  return { kits, addOns };
}
