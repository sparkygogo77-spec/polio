"use client";
/**
 * 🛞 DRIVE, the Builder's end: what a chat's call does to the open board, through the site bridge's own `answer` and
 * `apply` (the store's own actions; every change of a call is ONE undo step), and the little state the cursors and the
 * C-Panel keys read.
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
import { colourOf, CURSORS_KEY, planDrive, type Grant } from "./model";

export type DriveCommand = { id: string; chat: string; emoji: string; name: string; grant: Grant | null; actions: unknown[] };
export type DriveCursor = { chat: string; emoji: string; colour: string; focus: string[]; doing: string; at: number; clicks: number };

type DriveState = {
  /** A Helper with the drive channel answered. */
  helper: boolean;
  /** J's Stop key is down (the Helper refuses every chat). */
  stopped: boolean;
  /** J's switch: cursors drawn (remembered across reloads). */
  cursors: boolean;
  live: Record<string, DriveCursor>;
};

const readCursors = () => { try { return localStorage.getItem(CURSORS_KEY) !== "off"; } catch { return true; } };
export const useDrive = create<DriveState>(() => ({ helper: false, stopped: false, cursors: typeof window === "undefined" ? true : readCursors(), live: {} }));

export function setCursors(on: boolean) {
  try { localStorage.setItem(CURSORS_KEY, on ? "on" : "off"); } catch { /* private window: this visit only */ }
  useDrive.setState({ cursors: on });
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
    const r = await fetch(`${driveHelper()}/drive/stop`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ stop }) });
    const j = (await r.json()) as { stopped?: boolean };
    if (typeof j.stopped === "boolean") useDrive.setState({ stopped: j.stopped });
  } catch { /* no Helper: nothing is driving */ }
}

const ask = <T extends Record<string, unknown>>(id: string, r: T) => ({ source: "polio-dock" as const, kind: "site" as const, v: 1 as const, id, site: useBuilds.getState().activeId ?? undefined, ...r });

/** One chat's call on the open board: the reply that goes back to the chat through the Helper. */
export async function runCommand(cmd: DriveCommand): Promise<{ ok: true; result: unknown } | { ok: false; says: string }> {
  const s = useStudio.getState();
  const site = useBuilds.getState().activeId ?? null;
  const plan = planDrive(Array.isArray(cmd.actions) ? cmd.actions : [], cmd.grant, {
    site,
    boxOf: (id) => { const n = useStudio.getState().nodes.find((x) => x.id === id); return n ? { x: n.x, y: n.y, w: n.w, h: n.h } : null; },
    hasPage: (id) => s.pages.some((p) => p.id === id),
  }, cmd.chat);
  if (!plan.ok) return plan;
  const results: unknown[] = new Array(cmd.actions.length).fill(null);
  let undo: unknown = null;
  show(cmd, plan.focus, "looking");
  for (const run of plan.runs) {
    if (run.kind === "site") {
      const r = await answer(ask(`${cmd.id}-${run.act}`, run.request) as never);
      if (!r.ok) return { ok: false, says: `actions[${run.act}]: ${r.says}` };
      results[run.act] = r.result;
    } else if (run.kind === "open") {
      useStudio.getState().setActivePage(run.page);
      results[run.act] = { open: run.page };
    } else if (run.kind === "mark") {
      results[run.act] = { pointed: run.id, note: run.note };
    } else {
      const name = `${cmd.emoji ? `${cmd.emoji} ` : ""}${cmd.chat}: ${cmd.name}`;
      const r = await apply(ask(`${cmd.id}-apply`, { op: "apply", name, steps: plan.steps }) as never);
      if (!r.ok) return { ok: false, says: r.says };
      undo = r.result;
      for (const i of plan.changes) results[i] = { done: true };
    }
  }
  show(cmd, plan.focus, plan.steps.length ? "changing" : "looking", plan.steps.length ? 1 : 0);
  return { ok: true, result: { results, ...(undo ? { applied: undo } : {}) } };
}

function show(cmd: DriveCommand, focus: string[], doing: string, clicks = 0) {
  if (!focus.length) return;
  useDrive.setState((st) => {
    const was = st.live[cmd.chat];
    return { live: { ...st.live, [cmd.chat]: { chat: cmd.chat, emoji: cmd.emoji, colour: colourOf(cmd.chat), focus: [...new Set(focus)].slice(0, 8), doing: `${doing}: ${cmd.name}`, at: Date.now(), clicks: (was?.clicks ?? 0) + clicks } } };
  });
}

/**
 * Ask the Helper for work, do it, answer, ask again: one held-open GET at a time, so a chat's call lands within the
 * same second. With no Helper (or one too old for the channel) it asks again only now and then. Returns the stop.
 */
export function listenDrive(): () => void {
  let alive = true;
  const base = driveHelper();
  const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
  void (async () => {
    while (alive) {
      try {
        const r = await fetch(`${base}/drive/next`, { cache: "no-store" });
        /* 403: not paired yet, or a Helper from before the channel (it answers every unknown Builder route so). */
        if (!r.ok) { useDrive.setState({ helper: false }); await pause(r.status === 403 ? 15_000 : 60_000); continue; }
        const j = (await r.json()) as { stopped?: boolean; commands?: DriveCommand[] };
        useDrive.setState({ helper: true, stopped: !!j.stopped });
        for (const cmd of j.commands ?? []) {
          let reply: { ok: boolean; result?: unknown; says?: string };
          try { reply = await runCommand(cmd); } catch (e) { reply = { ok: false, says: String((e as Error)?.message ?? e) }; }
          await fetch(`${base}/drive/reply`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: cmd.id, ...reply }) }).catch(() => {});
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
