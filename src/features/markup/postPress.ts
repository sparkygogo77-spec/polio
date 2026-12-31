import { HELPER_ORIGIN } from "@/features/agents/context";
import { refusedRename, withoutRenames } from "./kept";
import { unansweredWords } from "./pending";

const LIVE_BUILDER = "https://polio-two.vercel.app";

/** Post a press; a Helper older than renames is sent the same press with them as areas (`withoutRenames`). */
export async function postPress(body: Record<string, unknown> & { edits?: Record<string, unknown>[] }, went?: (at?: string) => void): Promise<string> {
  const r = await post(body, went);
  return r && refusedRename(r) && body.edits ? post(withoutRenames(body as typeof body & { edits: Record<string, unknown>[] }), went) : r;
}

/** 🌱 GROW: the `at` the Helper gave the last press that went through. */
export async function post(body: Record<string, unknown>, went?: (at?: string) => void): Promise<string> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 20_000);
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal });
    /* Our own time limit can also end it halfway through the answer: that is a slow Helper, not a refusal. */
    const j = (await r.json().catch((e) => { if (stop.signal.aborted) throw e; return null; })) as { ok?: boolean; error?: string; at?: string } | null;
    /* 🌱 GROW: the press's own time, so its edits' ghosts can find their group in marks-status.json. */
    if (r.ok && j?.ok) { went?.(typeof j.at === "string" ? j.at : undefined); return ""; }
    return r.status === 403 ? "Not saved: the Helper on your PC is older than this Builder. It takes mark-ups once it is updated." : `Not saved: ${j?.error ?? `the Helper answered ${r.status}`}.`;
  } catch {
    return unansweredWords(stop.signal.aborted, window.location.origin === LIVE_BUILDER);
  } finally { clearTimeout(timer); }
}
