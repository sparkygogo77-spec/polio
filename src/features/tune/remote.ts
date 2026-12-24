/**
 * 🎛 LIVETUNE: the Builder's end of the chats' door through the Helper (`helper/server/tune.ts`).
 *
 * While a sandbox is in view it asks the Helper for the asks chats left (GET /lanes/tune?after=<last done>), does each
 * through the registry under the chat's name (so the panel shows who, and J can undo it), and posts back what happened
 * with every setting's value now (POST /lanes/tune), which `scripts/tune.mjs` prints for the chat.
 *
 * Asks left before this browser first looked are not replayed: it starts from the newest one there is.
 */
import { change, changed, history, redo, reset, resetAll, scopeNow, undo } from "./registry";
import { tuneDoor } from "./door";

export type RemoteAsk = { id: number; who: string; op: string; key?: string; value?: number | boolean | string };
const HELPER = "http://127.0.0.1:47821";
const SEEN = "polio.livetune.remote.v1";
const EVERY = 2000;
const QUIET = 15000;

/** One ask done through the registry (exported for the checks). */
export function doAsk(a: RemoteAsk): unknown {
  const who = a.who || "chat";
  if (a.op === "set") return change(a.key ?? "", a.value, who);
  if (a.op === "reset") return reset(a.key ?? "", who);
  if (a.op === "resetAll") return { ok: true, reset: resetAll(who).length };
  if (a.op === "undo") return undo(who) ?? { ok: false, error: "Nothing to undo." };
  if (a.op === "redo") return redo(who) ?? { ok: false, error: "Nothing to redo." };
  if (a.op === "list") return { ok: true };
  return { ok: false, error: `Unknown ask "${a.op}".` };
}

const state = (done: number, results: Record<string, unknown>) => ({ done, scope: scopeNow(), results, changed: changed(), log: history().slice(-50), settings: tuneDoor().list() });

let users = 0;
let timer: ReturnType<typeof setTimeout> | null = null;

async function turn(): Promise<number> {
  let seen: number | null = null;
  try { const raw = localStorage.getItem(SEEN); const v = Number(raw); seen = raw !== null && Number.isFinite(v) ? v : null; } catch { seen = null; }
  const r = await fetch(`${HELPER}/lanes/tune?after=${seen ?? 0}`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
  if (!r.ok) return QUIET;
  const j = (await r.json().catch(() => null)) as { ok?: boolean; last?: number; asks?: RemoteAsk[] } | null;
  if (!j?.ok) return QUIET;
  /* The asks file was started again (its newest id is under what this browser did): start from there. */
  if (seen !== null && (j.last ?? 0) < seen) { try { localStorage.setItem(SEEN, String(j.last ?? 0)); } catch { /* this visit only */ } return EVERY; }
  const first = seen === null;
  const asks = first ? [] : (j.asks ?? []);
  const results: Record<string, unknown> = {};
  let done = first ? (j.last ?? 0) : seen!;
  for (const a of asks) { results[String(a.id)] = doAsk(a); done = Math.max(done, a.id); }
  if (first || asks.length) {
    try { localStorage.setItem(SEEN, String(done)); } catch { /* this visit only */ }
    const p = await fetch(`${HELPER}/lanes/tune`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(state(done, results)), cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!p.ok) return QUIET;
  }
  return EVERY;
}

/** Start listening (once, however many sandboxes are in view). Hands back the stop. */
export function listenForChats(): () => void {
  users++;
  if (users === 1) {
    const loop = async () => {
      let wait = QUIET;
      try { wait = await turn(); } catch { wait = QUIET; }
      if (users > 0) timer = setTimeout(() => void loop(), wait);
    };
    timer = setTimeout(() => void loop(), 800);
  }
  return () => { users = Math.max(0, users - 1); if (!users && timer) { clearTimeout(timer); timer = null; } };
}
