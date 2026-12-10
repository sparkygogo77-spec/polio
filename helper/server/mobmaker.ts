/**
 * 🧬 MOBMAKER (J, 1 Dec 2026): the Helper's side of the New mob console and of the live 3-card picks.
 *
 * - `POST /mobmaker/start`: writes `handovers/open/<code>-brief.md` from the console's tags (`mobBrief`), J's pictures
 *   to `handovers/open/<code>/refs/` (FEEDIN's Inspiration strip shows them), `handovers/open/<code>/choices.json`,
 *   and a `new-mob` press the coordinator turns into a modelling chat.
 * - `GET /mobmaker/picks`: the picks a modelling chat is waiting on (`agents/mob-pick.mjs ask` writes
 *   `handovers/open/<code>/picks/<id>.json`), for J's Builder to show as three cards.
 * - `POST /mobmaker/answer`: J's click or line, written into that pick's file; the waiting script reads it, prints it
 *   and adds the pick to choices.json. Nothing else is read or written.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { checkStart, mobBrief, mobPressText, REF_BYTES_MAX, REFS_MAX } from "../../src/features/mobmaker/mobBrief.ts";
import { checkResize, resizeBrief, resizePressText, sizeBoxJson, sizeBoxScript } from "../../src/features/mobmaker/sizeBox.ts";
import { pressLanes } from "./lanes.ts";

export const MOB_MAX_BODY = (REFS_MAX + 1) * REF_BYTES_MAX;
const SAFE = /^[a-z0-9][a-z0-9-]{0,40}$/;
const PIC = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/=]+)$/;

type Fail = { ok: false; status: number; error: string };

function writeAtomic(file: string, text: string) {
  const tmp = `${file}.${process.pid}-${Date.now()}.tmp`;
  writeFileSync(tmp, text);
  try { renameSync(tmp, file); } catch { writeFileSync(file, text); }
}

/** Start: brief, pictures, choices.json and the `new-mob` press. A code already used gets 2, 3 … on the end. */
export function startMob(handovers: string, body: unknown, now = new Date()): { ok: true; code: string; brief: string; refs: string[]; /** 🏠 HOMEHUB3: the sizing box went to Blender's side (size-box.json, size_box.py). */ size: boolean } | Fail {
  const c = checkStart(body);
  if (!c.ok) return { ok: false, status: 400, error: c.error };
  const raw = Array.isArray((body as { refs?: unknown })?.refs) ? ((body as { refs: unknown[] }).refs) : [];
  if (raw.length > REFS_MAX) return { ok: false, status: 400, error: `at most ${REFS_MAX} pictures` };
  const pics: { ext: string; data: Buffer }[] = [];
  for (const r of raw) {
    const m = typeof r === "string" ? PIC.exec(r) : null;
    if (!m) return { ok: false, status: 400, error: "a picture is not a png, jpeg, webp or gif" };
    const data = Buffer.from(m[2]!, "base64");
    if (data.length > REF_BYTES_MAX) return { ok: false, status: 400, error: `a picture is over ${REF_BYTES_MAX >> 20} MB` };
    pics.push({ ext: m[1] === "jpeg" ? "jpg" : m[1]!, data });
  }
  const s = c.start;
  const open = join(handovers, "open");
  let code = s.code;
  for (let n = 2; existsSync(join(open, `${code.toLowerCase()}-brief.md`)) || existsSync(join(open, code.toLowerCase())); n++) {
    if (n > 99) return { ok: false, status: 409, error: "that name is used too often: pick another" };
    code = `${s.code.slice(0, 12)}${n}`;
  }
  const start = { ...s, code };
  const lc = code.toLowerCase(), dir = join(open, lc);
  const refs: string[] = [];
  try {
    mkdirSync(join(dir, "refs"), { recursive: true });
    pics.forEach((p, i) => { const name = `j-${i + 1}.${p.ext}`; writeFileSync(join(dir, "refs", name), p.data); refs.push(`open/${lc}/refs/${name}`); });
    /* 🏠 HOMEHUB3: the sizing box, for Blender: the numbers and the script the brief tells the modelling chat to run. */
    if (s.size) { writeAtomic(join(dir, "size-box.json"), sizeBoxJson(s.size, code, now)); writeAtomic(join(dir, "size_box.py"), sizeBoxScript(s.size, code)); }
    const brief = `open/${lc}-brief.md`;
    writeAtomic(join(handovers, brief), mobBrief(start, refs, now));
    writeAtomic(join(dir, "choices.json"), JSON.stringify({ mob: code, name: s.name, startedAt: now.toISOString(), line: s.line, tags: s.tags, palette: s.palette, colours: s.colours, life: s.life, ...(s.size ? { size: s.size } : {}), refs, picks: [] }, null, 2) + "\n");
    const p = pressLanes(join(handovers, "console-presses.json"), { kind: "new-mob", target: code, text: mobPressText(start), ...(s.life.length ? { tags: s.life } : {}) }, now);
    if (!p.ok) return p;
    return { ok: true, code, brief, refs, size: !!s.size };
  } catch (e) { return { ok: false, status: 500, error: `couldn't write the brief: ${(e as Error).message}` }; }
}

/**
 * 🏠 HOMEHUB4 (`POST /mobmaker/resize`): the sizing box for a model that already exists. Writes the brief, the numbers and
 * the script (it scales the model to the box in Blender) under `handovers/open/<code>`, and a `new-mob` press the
 * coordinator turns into a modelling chat. A code already used gets 2, 3 … on the end.
 */
export function resizeModel(handovers: string, body: unknown, now = new Date()): { ok: true; code: string; brief: string; size: true } | Fail {
  const c = checkResize(body);
  if (!c.ok) return { ok: false, status: 400, error: c.error };
  const open = join(handovers, "open");
  let code = c.ask.code;
  for (let n = 2; existsSync(join(open, `${code.toLowerCase()}-brief.md`)) || existsSync(join(open, code.toLowerCase())); n++) {
    if (n > 99) return { ok: false, status: 409, error: "that model was resized too often: tidy handovers/open" };
    code = `${c.ask.code.slice(0, 12)}${n}`;
  }
  const ask = { ...c.ask, code };
  const lc = code.toLowerCase(), dir = join(open, lc);
  try {
    mkdirSync(dir, { recursive: true });
    writeAtomic(join(dir, "size-box.json"), sizeBoxJson({ ...ask.size, like: ask.model }, code, now));
    writeAtomic(join(dir, "size_box.py"), sizeBoxScript(ask.size, `${code} (${ask.model})`, true));
    const brief = `open/${lc}-brief.md`;
    writeAtomic(join(handovers, brief), resizeBrief(ask, now));
    const p = pressLanes(join(handovers, "console-presses.json"), { kind: "new-mob", target: code, text: resizePressText(ask) }, now);
    if (!p.ok) return p;
    return { ok: true, code, brief, size: true };
  } catch (e) { return { ok: false, status: 500, error: `couldn't write the brief: ${(e as Error).message}` }; }
}

export interface PickOption { key: string; text: string; pic: string | null }
export interface Pick { id: string; lane: string; q: string; options: PickOption[]; mine: string; askedAt: string; until: string; answer?: { option: string | null; text: string; at: string; by: "j" | "timeout" } }

/** The picks still waiting for J (not answered, not past their time), newest first. */
export function openPicks(handovers: string, now = Date.now()): Pick[] {
  const out: Pick[] = [];
  let lanes: string[] = [];
  try { lanes = readdirSync(join(handovers, "open")); } catch { return out; }
  for (const lane of lanes) {
    if (!SAFE.test(lane)) continue;
    let names: string[] = [];
    try { names = readdirSync(join(handovers, "open", lane, "picks")); } catch { continue; }
    for (const n of names) {
      if (!/^[a-z0-9-]+\.json$/.test(n)) continue;
      try {
        const p = JSON.parse(readFileSync(join(handovers, "open", lane, "picks", n), "utf8")) as Pick;
        if (!p.answer && Date.parse(p.until) > now) out.push(p);
      } catch { /* half-written: next read */ }
    }
  }
  return out.sort((a, b) => b.askedAt.localeCompare(a.askedAt));
}

/** J's answer: one option's key, his own line, or both. Written into the pick's file only. */
export function answerPick(handovers: string, body: unknown, now = new Date()): { ok: true } | Fail {
  const b = (body ?? {}) as Record<string, unknown>;
  const lane = typeof b.lane === "string" && SAFE.test(b.lane) ? b.lane : null, id = typeof b.id === "string" && SAFE.test(b.id) ? b.id : null;
  if (!lane || !id) return { ok: false, status: 400, error: "the answer does not say which pick" };
  const file = join(handovers, "open", lane, "picks", `${id}.json`);
  let p: Pick;
  try { p = JSON.parse(readFileSync(file, "utf8")) as Pick; } catch { return { ok: false, status: 404, error: "that pick is not there any more" }; }
  if (p.answer) return { ok: false, status: 409, error: p.answer.by === "timeout" ? "the chat already took its own pick" : "already answered" };
  const option = typeof b.option === "string" && p.options.some((o) => o.key === b.option) ? b.option : null;
  const text = typeof b.text === "string" ? b.text.replace(/\s+/g, " ").trim().slice(0, 2000) : "";
  if (!option && !text) return { ok: false, status: 400, error: "pick a card or write a line" };
  p.answer = { option, text, at: now.toISOString(), by: "j" };
  try { writeAtomic(file, JSON.stringify(p, null, 2) + "\n"); } catch (e) { return { ok: false, status: 500, error: (e as Error).message }; }
  return { ok: true };
}
