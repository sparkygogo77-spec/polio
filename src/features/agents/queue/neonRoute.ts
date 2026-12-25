import { briefOf, codeOf, type QueueChat } from "./queue.ts";

export const OPUS = "Opus 5.5";
export const effortOf = (x: QueueChat) => x.effort?.toLowerCase() === "high" ? "high" : "medium";
export function neonBrief(run: readonly QueueChat[], extra = "", effort = "medium") {
  const work = run.map(x => codeOf(x) + " · " + effortOf(x) + " · " + briefOf(x) + " · " + (x.title || x.name || "")).join("\n");
  return [
    "Neon in Antigravity, coordinate only the following work through Opus 5.5 " + (effort === "high" ? "high" : "medium") + " unless specified per card. Read AGENTS.md and handovers/ASTRA-NEXT.md first.",
    "Check ownership and completed work before dispatch. Pass through each original note, image reference, rating and exclusion with its brief. Keep changes within scope.",
    "Report actual session, model, tests, images and outstanding items to C96. Do not claim a seat, run a backlog, publish or forward private files without permission.",
    work, extra.trim(),
  ].filter(Boolean).join("\n");
}

type Message = { id: string; text: string };
type Result = { ok: boolean; words: string };
export function neonClient(origin: string, request: typeof fetch) {
  const base = origin + "/ext/nano/neon";
  async function read(path: string, note?: string) {
    const res = await request(base + path, {
      cache: "no-store", signal: AbortSignal.timeout(7000),
      ...(note ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ by: "Builder · Start", note }) } : {}),
    });
    if (!res.ok) throw Error("Helper unavailable");
    const data = await res.json().catch(() => null);
    if (data?.ok !== true) throw Error("Helper unavailable");
    return data;
  }
  async function inbox(): Promise<Message[]> {
    const data = await read("/inbox");
    if (!Array.isArray(data.messages)) throw Error("Missing inbox");
    return data.messages;
  }
  async function status() {
    try {
      const [{ settings }, pending] = await Promise.all([read(""), inbox()]);
      const state = settings?.stopped ? "Stopped" : settings?.on ? "Auto on" : "Auto off";
      return state + " · " + pending.length + " waiting · " + (settings?.bridge || "bridge unknown");
    } catch { return "Helper unavailable · check pairing or copy the brief"; }
  }
  async function deliver(note: string): Promise<Result> {
    if (!note || note.length > 4000) return { ok: false, words: "Use 1–4,000 characters or copy the full brief." };
    let pending;
    try { pending = await inbox(); }
    catch { return { ok: false, words: "Inbox unavailable · nothing queued. Check Helper or copy the brief." }; }
    const old = pending.find(x => x.text === note);
    if (old) return { ok: true, words: "Already queued · waiting for Neon" };
    if (pending.length >= 100) return { ok: false, words: "Inbox full · review waiting requests first." };
    try {
      const saved = await read("/wake", note);
      if (saved.id) return { ok: true, words: "Queued for Neon · waiting for acknowledgment" };
    } catch { /* A delayed reply can mean a saved request. Recheck before any retry. */ }
    return { ok: false, words: "Queue unconfirmed · check the inbox before retrying." };
  }
  let tail = Promise.resolve();
  const pending = new Map<string, Promise<Result>>();
  function queue(text: string) {
    const note = text.trim();
    const current = pending.get(note);
    if (current) return current;
    const result = tail.then(() => deliver(note)).finally(() => pending.delete(note));
    pending.set(note, result);
    tail = result.then(() => undefined, () => undefined);
    return result;
  }
  return { queue, status };
}
