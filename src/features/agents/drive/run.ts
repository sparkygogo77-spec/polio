"use client";
/**
 * 🛞 DRIVE, the Builder's end: what a chat's call does to the open board, through the site bridge's own `answer` and
 * `apply` (the store's own actions; every change of a call is ONE undo step), and the state the cursors, the watch
 * terminal and the Stop key read.
 *
 * Watch mode (J, 28 Nov: "SHOW ME what theyre doing … perform its work like regular terminal while sending its cursor
 * to make clicks and changes"): while J has a chat's pane open (`DriveWatch` is mounted in it), that chat's calls play
 * one action at a time: its cursor glides to the part, the action's numbered line lights, the change lands, the next
 * one starts. The steps are still folded into one undo step and named once on the timeline. Not watched, a call lands
 * at once.
 *
 * The Builder takes drive commands only from its own Helper (HELPER_ORIGIN, the one J paired); a local test Builder
 * may name another Helper port with `?drivehelper=<port>` (only on this PC's own addresses, `testHooksOpen`).
 */
import { create } from "zustand";
import { useStudio } from "@/features/studio/board/store";
import { useBuilds } from "@/features/builds/store";
import { testHooksOpen } from "@/features/studio/testHooks";
import { answer, apply } from "../bridge";
import { HELPER_ORIGIN } from "../context";
import { colourOf, planDrive, type DriveRun, type DriveStep, type Grant } from "./model";

export type DriveCommand = { id: string; chat: string; emoji: string; pane?: string; name: string; grant: Grant | null; actions: unknown[] };
export type DriveCursor = { chat: string; emoji: string; colour: string; pane: string; focus: string[]; at: number; clicks: number; born: number };
/** One numbered line of a chat's watch terminal. */
export type DriveLine = { n: number; text: string; state: "run" | "done" | "no"; at: number };

type DriveState = {
  /** A Helper with the drive channel answered. */
  helper: boolean;
  /** J's Stop key is down (the Helper refuses every chat). */
  stopped: boolean;
  live: Record<string, DriveCursor>;
  /** Each chat's lines, by its code word (the last LINES_KEPT). */
  lines: Record<string, DriveLine[]>;
  /** Panes J has open now (their session ids), so their chats play as a show. */
  watching: Record<string, number>;
  /* Which chat a pane belongs to (its code word), learnt from the calls. */
  codeOf: Record<string, string>;
};

export const LINES_KEPT = 60;
/** How long one action takes on screen while J watches (shorter for a long call, so it still answers in time). */
export const BEAT_MS = 420;
export const useDrive = create<DriveState>(() => ({ helper: false, stopped: false, live: {}, lines: {}, watching: {}, codeOf: {} }));

/** A pane mounts this while it is open: its chat plays as a show. Returns the stop. */
export function watchPane(pane: string): () => void {
  useDrive.setState((s) => ({ watching: { ...s.watching, [pane]: (s.watching[pane] ?? 0) + 1 } }));
  return () => useDrive.setState((s) => { const w = { ...s.watching }; if ((w[pane] ?? 0) <= 1) delete w[pane]; else w[pane]! -= 1; return { watching: w }; });
}

/** The Helper the drive channel talks to: J's own; a local test Builder may name another port. */
export function driveHelper(): string {
  if (typeof window === "undefined") return HELPER_ORIGIN;
  const p = new URLSearchParams(window.location.search).get("drivehelper");
  return p && /^\d{2,5}$/.test(p) && testHooksOpen() ? `http://127.0.0.1:${p}` : HELPER_ORIGIN;
}

/** J's Stop key: halts every driving chat at once (pressed again, lets them drive). */
export async function pressStop(stop: boolean): Promise<void> {
  useDrive.setState({ stopped: stop });
  try {
    const r = await fetch(`${driveHelper()}/drive/stop`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ stop }), signal: AbortSignal.timeout(5_000) });
    if (!r.ok) return;
    const j = (await r.json().catch(() => null)) as { stopped?: boolean } | null;
    if (typeof j?.stopped === "boolean") useDrive.setState({ stopped: j.stopped });
  } catch { /* no Helper: nothing is driving */ }
}

const ask = <T extends Record<string, unknown>>(id: string, r: T) => ({ source: "polio-dock" as const, kind: "site" as const, v: 1 as const, id, site: useBuilds.getState().activeId ?? undefined, ...r });
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** An action as a terminal line: "move n_box_4 → 30, 12". */
export function lineOf(a: unknown): string {
  const q = (a ?? {}) as Record<string, unknown>;
  const id = typeof q.id === "string" ? ` ${q.id}` : "";
  const xy = (x: unknown, y: unknown) => [x, y].filter((v) => typeof v === "number").join(", ");
  switch (q.do) {
    case "move": return `move${id} → ${typeof q.x === "number" || typeof q.y === "number" ? xy(q.x, q.y) : `by ${xy(q.dx, q.dy)}`}`;
    case "stretch": return `stretch${id} → ${xy(q.w, q.h)}`;
    case "text": return `text${id}: “${String(q.content ?? "").slice(0, 60)}”`;
    case "style": return `style${id}: ${Object.keys((q.patch as object) ?? {}).join(", ")}`;
    case "font": return `font${id}${typeof q.px === "number" ? ` ${q.px}px` : ""}${typeof q.face === "string" ? ` ${q.face}` : ""}`;
    case "add": return `add ${String(q.featureId ?? "")} at ${xy(q.x, q.y)}`;
    case "picture": return `picture at ${xy(q.x, q.y)}`;
    case "select": return `select ${Array.isArray(q.ids) ? q.ids.join(", ") : ""}`;
    case "read": return `read ${Array.isArray(q.ids) ? q.ids.join(", ") : "the board"}`;
    case "mark": return `point at${id}${typeof q.note === "string" ? `: ${q.note}` : ""}`;
    case "open": return `open page ${String(q.page ?? "")}`;
    default: return String(q.do ?? "?");
  }
}

function addLines(chat: string, texts: string[], state: DriveLine["state"]): number[] {
  const ns: number[] = [];
  useDrive.setState((s) => {
    const was = s.lines[chat] ?? [];
    let n = was.at(-1)?.n ?? 0;
    const add = texts.map((text) => { n += 1; ns.push(n); return { n, text, state, at: Date.now() }; });
    return { lines: { ...s.lines, [chat]: [...was, ...add].slice(-LINES_KEPT) } };
  });
  return ns;
}
function setLine(chat: string, n: number | undefined, state: DriveLine["state"]) {
  if (n === undefined) return;
  useDrive.setState((s) => ({ lines: { ...s.lines, [chat]: (s.lines[chat] ?? []).map((l) => (l.n === n ? { ...l, state } : l)) } }));
}

/** The chat's cursor: born at its pane, on `focus` now. */
function show(cmd: DriveCommand, focus: string[], click = false) {
  if (!focus.length) return;
  useDrive.setState((st) => {
    const was = st.live[cmd.chat];
    const now = Date.now();
    return { live: { ...st.live, [cmd.chat]: { chat: cmd.chat, emoji: cmd.emoji, colour: colourOf(cmd.chat), pane: cmd.pane ?? "", focus: [...new Set(focus)].slice(0, 8), at: now, clicks: (was?.clicks ?? 0) + (click ? 1 : 0), born: was && now - was.at < 4_000 ? was.born : now } } };
  });
}

/** One chat's call on the open board: the reply that goes back to the chat through the Helper. */
export async function runCommand(cmd: DriveCommand): Promise<{ ok: true; result: unknown } | { ok: false; says: string }> {
  const s = useStudio.getState();
  const actions = Array.isArray(cmd.actions) ? cmd.actions : [];
  if (cmd.pane && useDrive.getState().codeOf[cmd.pane] !== cmd.chat) useDrive.setState((st) => ({ codeOf: { ...st.codeOf, [cmd.pane!]: cmd.chat } }));
  const ns = addLines(cmd.chat, actions.map(lineOf), "run");
  const plan = planDrive(actions, cmd.grant, {
    site: useBuilds.getState().activeId ?? null,
    boxOf: (id) => { const n = useStudio.getState().nodes.find((x) => x.id === id); return n ? { x: n.x, y: n.y, w: n.w, h: n.h } : null; },
    hasPage: (id) => s.pages.some((p) => p.id === id),
  }, cmd.chat);
  if (!plan.ok) { for (const n of ns) setLine(cmd.chat, n, "no"); addLines(cmd.chat, [`refused: ${plan.says}`], "no"); return plan; }
  const watched = !!(cmd.pane && useDrive.getState().watching[cmd.pane]);
  const results: unknown[] = new Array(actions.length).fill(null);
  const name = `${cmd.emoji ? `${cmd.emoji} ` : ""}${cmd.chat}: ${cmd.name}`;
  const fail = (act: number, says: string) => { for (let i = act; i < ns.length; i++) setLine(cmd.chat, ns[i], "no"); return { ok: false as const, says }; };
  if (!watched) {
    show(cmd, plan.focus);
    let undo: unknown = null;
    for (const run of plan.runs) {
      const r = await once(cmd, run, run.kind === "apply" ? plan.steps : []);
      if (!r.ok) return fail(run.act, r.says);
      if (run.kind === "apply") { undo = r.result; for (const i of plan.changes) results[i] = { done: true }; }
      else results[run.act] = r.result;
    }
    for (const n of ns) setLine(cmd.chat, n, "done");
    show(cmd, plan.focus, plan.steps.length > 0);
    return { ok: true, result: { results, ...(undo ? { applied: undo } : {}) } };
  }
  /* The show: one action at a time, its line lit, the cursor on its part; every change still one undo step. */
  const beat = Math.min(BEAT_MS, Math.floor(5_000 / Math.max(1, actions.length)));
  const mark = useStudio.getState().historyMark();
  const did: string[] = [];
  const stepOf = new Map(plan.changes.map((act, k) => [act, plan.steps[k]!]));
  const readAt = new Map<number, DriveRun>(plan.runs.filter((r) => r.kind !== "apply").map((r) => [r.act, r]));
  const targetOf = (a: unknown) => { const q = (a ?? {}) as { id?: unknown; ids?: unknown }; return typeof q.id === "string" ? [q.id] : Array.isArray(q.ids) ? (q.ids as string[]) : []; };
  const named = new Map<string, string>();
  for (let i = 0; i < actions.length; i++) {
    const step = stepOf.get(i), run = readAt.get(i);
    const target = targetOf(actions[i]).map((id) => named.get(id) ?? id);
    if (target.length) show(cmd, target);
    await pause(beat);
    if (step) {
      const real = { ...step, ...("id" in step && named.has(step.id) ? { id: named.get(step.id)! } : {}) } as DriveStep;
      const r = await apply(ask(`${cmd.id}-${i}`, { op: "apply", name, steps: [real] }) as never, { quiet: true });
      if (!r.ok) { useStudio.getState().oneStepSince(mark); return fail(i, `actions[${i}]: ${r.says}`); }
      const added = (r.result as { added?: { as?: string; id: string }[] }).added?.[0];
      if (added?.as) { named.set(added.as, added.id); show(cmd, [added.id]); }
      did.push(...((r.result as { steps?: string[] }).steps ?? []));
      results[i] = { done: true, ...(added ? { added: added.id } : {}) };
      show(cmd, added ? [added.id] : target, true);
    } else if (run) {
      const r = await once(cmd, run, []);
      if (!r.ok) { useStudio.getState().oneStepSince(mark); return fail(i, r.says); }
      results[i] = r.result;
    }
    setLine(cmd.chat, ns[i], "done");
  }
  useStudio.getState().oneStepSince(mark);
  if (did.length) useStudio.getState().landThread({ mode: "agent", ask: `Agent: ${name}`, answer: `${plan.changes.length} change${plan.changes.length === 1 ? "" : "s"} in one step, played while you watched`, changes: did, state: "done" });
  return { ok: true, result: { results, watched: true, undo: "one step" } };
}

/** One read, page, point or apply of a call. */
async function once(cmd: DriveCommand, run: DriveRun, steps: DriveStep[]): Promise<{ ok: true; result: unknown } | { ok: false; says: string }> {
  if (run.kind === "site") { const r = await answer(ask(`${cmd.id}-${run.act}`, run.request) as never); return r.ok ? { ok: true, result: r.result } : { ok: false, says: `actions[${run.act}]: ${r.says}` }; }
  if (run.kind === "open") { useStudio.getState().setActivePage(run.page); return { ok: true, result: { open: run.page } }; }
  if (run.kind === "mark") return { ok: true, result: { pointed: run.id, note: run.note } };
  const name = `${cmd.emoji ? `${cmd.emoji} ` : ""}${cmd.chat}: ${cmd.name}`;
  const r = await apply(ask(`${cmd.id}-apply`, { op: "apply", name, steps }) as never);
  return r.ok ? { ok: true, result: r.result } : { ok: false, says: r.says };
}

/**
 * Ask the Helper for work, do it, answer, ask again: one held-open GET at a time, so a chat's call lands within the
 * same second. With no Helper (or one too old for the channel) it asks again only now and then. Returns the stop.
 */
export function listenDrive(): () => void {
  let alive = true;
  const base = driveHelper();
  void (async () => {
    while (alive) {
      try {
        /* The Helper holds this open for 20 s when idle (NEXT_WAIT_MS), so the limit must stay above that. */
        const r = await fetch(`${base}/drive/next`, { cache: "no-store", signal: AbortSignal.timeout(30_000) });
        /* 403: not paired yet, or a Helper from before the channel (it answers every unknown Builder route so). */
        if (!r.ok) { useDrive.setState({ helper: false }); await pause(r.status === 403 ? 15_000 : 60_000); continue; }
        const j = (await r.json()) as { stopped?: boolean; commands?: DriveCommand[] };
        useDrive.setState({ helper: true, stopped: !!j.stopped });
        for (const cmd of j.commands ?? []) {
          let reply: { ok: boolean; result?: unknown; says?: string };
          try { reply = await runCommand(cmd); } catch (e) { reply = { ok: false, says: String((e as Error)?.message ?? e) }; }
          await fetch(`${base}/drive/reply`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: cmd.id, ...reply }), signal: AbortSignal.timeout(10_000) }).catch(() => {});
        }
        if (j.stopped) await pause(3_000);
      } catch {
        useDrive.setState({ helper: false });
        await pause(30_000);
      }
    }
  })();
  return () => { alive = false; };
}

/* For the checks (tests/drive.mjs): watch a pane and read the lines, only on this PC's own addresses. */
if (typeof window !== "undefined" && testHooksOpen()) (window as unknown as { __drive?: unknown }).__drive = { watch: watchPane, lines: () => useDrive.getState().lines };
