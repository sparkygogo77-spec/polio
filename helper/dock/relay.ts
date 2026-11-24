/**
 * 🔐 PAIRLOCK (J, 23 Nov): the Builder's writes need this browser's pairing token, and the token never leaves the
 * Helper's own address. The Builder frames this page (hidden) and posts each write here; the page adds the token the
 * dock keeps (live.ts, same localStorage) and calls the Helper same-origin. The Builder gets the status and the JSON
 * back, never the token. Pairing itself stays the dock's (Pair, the code on the PC): once the dock has a token, the
 * next write here uses it, no reload.
 *
 *   Builder → relay  { source: "polio-builder", kind: "write", id, path, body }
 *   relay → Builder  { source: "polio-relay", kind: "write-reply", id, status, json }
 *
 * Only the Builder, only as this frame's parent, only the write paths.
 */
import { BUILDER_ORIGINS } from "./context.ts";
import { KEY } from "./live.ts";

export const RELAY_PATHS = ["/lanes/answer", "/lanes/ask", "/lanes/archive", "/lanes/press", "/lanes/name", "/limits"];

const token = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

window.addEventListener("message", async (e: MessageEvent) => {
  const d = e.data as { source?: unknown; kind?: unknown; id?: unknown; path?: unknown; body?: unknown } | null;
  if (!BUILDER_ORIGINS.includes(e.origin) || e.source !== window.parent || !d || d.source !== "polio-builder" || d.kind !== "write") return;
  if (typeof d.id !== "string" || typeof d.path !== "string" || !RELAY_PATHS.includes(d.path)) return;
  const reply = (status: number, json: unknown) => window.parent.postMessage({ source: "polio-relay", kind: "write-reply", id: d.id, status, json }, e.origin);
  const t = token();
  if (!t) return reply(401, { ok: false, error: "pair first" });
  try {
    const r = await fetch(d.path, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${t}` }, body: JSON.stringify(d.body ?? {}), cache: "no-store" });
    reply(r.status, await r.json().catch(() => null));
  } catch (err) { reply(0, { ok: false, error: String((err as Error).message ?? err) }); }
});
/* Ready: the Builder waits for this before its first write. */
if (window.parent !== window) for (const o of BUILDER_ORIGINS) window.parent.postMessage({ source: "polio-relay", kind: "ready" }, o);
