/**
 * 🛞 DRIVE, the plan of one call (imports nothing, so `tests/drive.mjs` reads it straight).
 *
 * A chat's call is a list of actions (`node agents/drive.mjs …`). This turns them into what the site bridge already
 * runs: reads (`read`, `outline`, `picked`, `at`), `select`, and ONE `apply` holding every change of the call, so a
 * call is one step on J's Undo list, named "Agent: 🛞 CODE: …".
 *
 * The gate, before anything runs (all on, no switch):
 *   - the chat needs a grant (the board J gave it, from his Mark up press or its brief), and the open site must be
 *     that board: another board, or none open, refuses the whole call;
 *   - a grant that names parts lets the chat touch only those parts (and parts it adds in the same call); a read may
 *     look at anything on that board;
 *   - nothing here can publish, export, delete a board or site, or reach Keys, accounts or sites settings: there is no
 *     action for them (`checkApply` then refuses a patch that names a key or a forbidden field).
 */

export type Grant = { site: string; parts?: string[]; page?: string };
export type Box = { x: number; y: number; w: number; h: number };
/** What the plan needs to know of the open board. */
export type DriveBoard = { site: string | null; boxOf: (id: string) => Box | null; hasPage: (id: string) => boolean };

export type DriveStep =
  | { op: "updateNode"; id: string; patch: Record<string, unknown> }
  | { op: "addNode"; featureId: string; x: number; y: number; patch?: Record<string, unknown>; as?: string }
  | { op: "setFont"; id: string; px?: number; face?: string; weight?: number };

/** One thing the Builder does for the call, in order; `act` is the index of the action it came from. */
export type DriveRun =
  | { act: number; kind: "site"; request: { op: "read"; ids?: string[] } | { op: "outline"; page?: string } | { op: "picked" } | { op: "at"; x: number; y: number } | { op: "select"; ids: string[] } }
  | { act: number; kind: "open"; page: string }
  | { act: number; kind: "mark"; id: string; note: string }
  | { act: number; kind: "apply" };

export type DrivePlan =
  | { ok: false; says: string }
  | { ok: true; runs: DriveRun[]; steps: DriveStep[]; changes: number[]; focus: string[] };

const STYLE_KEYS = new Set(["colour", "outline", "shape", "radius", "opacity", "edge", "pad", "aura", "auraSize", "auraStyle", "texture", "hidden", "anim", "animSpeed", "animDelay", "animEase"]);
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const ids = (v: unknown): string[] | null => (Array.isArray(v) && v.every((x) => typeof x === "string") ? (v as string[]) : null);

/** The call's actions, checked against the chat's grant and the open board, as runs and steps. */
export function planDrive(actions: unknown[], grant: Grant | null, board: DriveBoard, chat = "a chat"): DrivePlan {
  if (!grant) return { ok: false, says: `${chat} has no board to work on: J gives one with his Mark up press, or the coordinator names it (node agents/drive.mjs grant ${chat} --site <board>)` };
  if (!board.site) return { ok: false, says: "no board is open in the Builder" };
  if (board.site !== grant.site) return { ok: false, says: `${chat} was given board ${JSON.stringify(grant.site)}, but the open board is ${JSON.stringify(board.site)}: it may act only on the board J gave it` };
  const allowed = grant.parts?.length ? new Set(grant.parts) : null;
  const added = new Set<string>();
  const runs: DriveRun[] = [], steps: DriveStep[] = [], changes: number[] = [], focus: string[] = [];
  const why: string[] = [];
  const own = (i: number, id: unknown): id is string => {
    if (typeof id !== "string" || !id) { why.push(`actions[${i}] needs the part's id`); return false; }
    if (added.has(id)) return true;
    if (!board.boxOf(id)) { why.push(`actions[${i}]: part ${JSON.stringify(id)} is not on the open board`); return false; }
    if (allowed && !allowed.has(id)) { why.push(`actions[${i}]: part ${JSON.stringify(id)} is not one J gave ${chat}`); return false; }
    return true;
  };
  const change = (i: number, s: DriveStep, part: string | null) => {
    if (!changes.length) runs.push({ act: i, kind: "apply" });
    steps.push(s); changes.push(i);
    if (part) focus.push(part);
  };

  actions.forEach((raw, i) => {
    const a = (raw ?? {}) as Record<string, unknown>;
    switch (a.do) {
      case "read": runs.push({ act: i, kind: "site", request: { op: "read", ...(ids(a.ids) ? { ids: ids(a.ids)! } : {}) } }); break;
      case "outline": runs.push({ act: i, kind: "site", request: { op: "outline", ...(typeof a.page === "string" ? { page: a.page } : {}) } }); break;
      case "picked": runs.push({ act: i, kind: "site", request: { op: "picked" } }); break;
      case "at": if (!num(a.x) || !num(a.y)) why.push(`actions[${i}]: at needs x and y`); else runs.push({ act: i, kind: "site", request: { op: "at", x: a.x, y: a.y } }); break;
      case "select": { const l = ids(a.ids); if (!l?.length) { why.push(`actions[${i}]: select needs ids`); break; } if (l.every((id) => own(i, id))) { runs.push({ act: i, kind: "site", request: { op: "select", ids: l } }); focus.push(...l); } break; }
      case "open": {
        if (typeof a.page !== "string" || !board.hasPage(a.page)) { why.push(`actions[${i}]: no page ${JSON.stringify(a.page)} on the open board`); break; }
        if (grant.page && a.page !== grant.page) { why.push(`actions[${i}]: ${chat} was given page ${JSON.stringify(grant.page)} only`); break; }
        runs.push({ act: i, kind: "open", page: a.page }); break;
      }
      case "mark": if (own(i, a.id)) { runs.push({ act: i, kind: "mark", id: a.id, note: typeof a.note === "string" ? a.note.slice(0, 200) : "" }); focus.push(a.id); } break;
      case "move": {
        if (!own(i, a.id)) break;
        const b = board.boxOf(a.id) ?? { x: 0, y: 0, w: 0, h: 0 };
        const x = num(a.x) ? a.x : num(a.dx) ? b.x + a.dx : null, y = num(a.y) ? a.y : num(a.dy) ? b.y + a.dy : null;
        if (x === null && y === null) { why.push(`actions[${i}]: move needs x and y, or dx and dy`); break; }
        change(i, { op: "updateNode", id: a.id, patch: { ...(x !== null ? { x: Math.round(x) } : {}), ...(y !== null ? { y: Math.round(y) } : {}) } }, a.id); break;
      }
      case "stretch": {
        if (!own(i, a.id)) break;
        const w = num(a.w) && a.w > 0 ? Math.round(a.w) : null, h = num(a.h) && a.h > 0 ? Math.round(a.h) : null;
        if (w === null && h === null) { why.push(`actions[${i}]: stretch needs w or h (more than 0)`); break; }
        change(i, { op: "updateNode", id: a.id, patch: { ...(w !== null ? { w } : {}), ...(h !== null ? { h } : {}) } }, a.id); break;
      }
      case "style": {
        if (!own(i, a.id)) break;
        const p = a.patch && typeof a.patch === "object" ? (a.patch as Record<string, unknown>) : null;
        const bad = p ? Object.keys(p).filter((k) => !STYLE_KEYS.has(k)) : [];
        if (!p || !Object.keys(p).length || bad.length) { why.push(`actions[${i}]: style takes ${[...STYLE_KEYS].join(", ")}${bad.length ? ` (not ${bad.join(", ")})` : ""}`); break; }
        change(i, { op: "updateNode", id: a.id, patch: p }, a.id); break;
      }
      case "text": if (own(i, a.id)) { if (typeof a.content !== "string") why.push(`actions[${i}]: text needs content`); else change(i, { op: "updateNode", id: a.id, patch: { content: a.content } }, a.id); } break;
      case "font": {
        if (!own(i, a.id)) break;
        const s: DriveStep = { op: "setFont", id: a.id, ...(num(a.px) ? { px: a.px } : {}), ...(typeof a.face === "string" ? { face: a.face } : {}), ...(num(a.weight) ? { weight: a.weight } : {}) };
        if (Object.keys(s).length < 3) { why.push(`actions[${i}]: font needs px, face or weight`); break; }
        change(i, s, a.id); break;
      }
      case "add": case "picture": {
        const featureId = a.do === "picture" ? "picture" : a.featureId;
        if (typeof featureId !== "string" || !num(a.x) || !num(a.y)) { why.push(`actions[${i}]: ${a.do} needs ${a.do === "add" ? "featureId, " : ""}x and y`); break; }
        if (a.do === "picture" && (typeof a.src !== "string" || !/^(https:\/\/|\/|data:image\/)/.test(a.src))) { why.push(`actions[${i}]: picture needs src (an https or site address, or a data:image)`); break; }
        const as = typeof a.as === "string" && a.as ? a.as : `new-${i}`;
        added.add(as);
        const patch = { ...(a.patch && typeof a.patch === "object" ? (a.patch as Record<string, unknown>) : {}), ...(a.do === "picture" ? { picture: { src: a.src } } : {}), ...(num(a.w) ? { w: Math.round(a.w) } : {}), ...(num(a.h) ? { h: Math.round(a.h) } : {}) };
        change(i, { op: "addNode", featureId, x: Math.round(a.x), y: Math.round(a.y), ...(Object.keys(patch).length ? { patch } : {}), as }, null); break;
      }
      default: why.push(`actions[${i}]: ${JSON.stringify(a.do)} isn't something a chat can do in the Builder`);
    }
  });
  if (why.length) return { ok: false, says: why.join("; ") };
  return { ok: true, runs, steps, changes, focus };
}

/** A chat's colour for its cursor: steady per code word. */
export function colourOf(chat: string): string {
  const hues = ["#7cc4ff", "#ffb86b", "#8ef0b4", "#f59ad7", "#c6a4ff", "#ffe27a", "#6fe3e0", "#ff8f8f"];
  let h = 0;
  for (const ch of chat) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return hues[h % hues.length]!;
}

/** How long a cursor stays after a chat's last action. */
export const CURSOR_MS = 4_000;
export const CURSORS_KEY = "polio.drive.cursors";
