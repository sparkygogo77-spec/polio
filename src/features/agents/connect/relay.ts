"use client";
/**
 * 🔐 PAIRLOCK (J, 23 Nov: the Helper's write buttons need pairing; reads stay open).
 *
 * The Helper takes a write (answer, ask, archive, press, name, the chat-limit slider) only with this browser's pairing
 * token, and the token never leaves the Helper's own address. So a write goes through a hidden frame of the Helper's
 * relay page (`helper/dock/relay.ts`), which adds the token the dock keeps and answers with the status and the JSON.
 *
 * `helperFetch` is a drop-in for `fetch`: a POST to one of the write paths on the Helper goes through the relay; every
 * other call (all the reads) is a plain `fetch`. A 401 shows the "Pair the Helper first" line (`useConnect.refused`);
 * the next write that goes through puts it away. No relay answer in time throws, as a Helper that is off does.
 */
import { HELPER_ORIGIN } from "../context";
import { useConnect } from "../panel/connect";

export const RELAY_URL = `${HELPER_ORIGIN}/dock/relay`;
export const WRITE_PATHS = ["/lanes/answer", "/lanes/ask", "/lanes/archive", "/lanes/press", "/lanes/name", "/limits"];
const READY_MS = 4000;

type Reply = { source: "polio-relay"; kind: "write-reply"; id: string; status: number; json: unknown };
const isRelay = (d: unknown): d is { source: "polio-relay"; kind: string } => !!d && typeof d === "object" && (d as { source?: unknown }).source === "polio-relay";

let frame: HTMLIFrameElement | null = null;
let ready: Promise<Window> | null = null;
let seq = 0;

/** The relay frame, mounted once (hidden) and ready to take a write; a frame that never said ready is dropped. */
function relay(): Promise<Window> {
  if (ready) return ready;
  ready = new Promise<Window>((resolve, reject) => {
    const f = document.createElement("iframe");
    f.src = RELAY_URL; f.title = "Polio Helper relay"; f.hidden = true; f.tabIndex = -1;
    f.setAttribute("aria-hidden", "true"); f.setAttribute("data-helper-relay", "");
    const done = () => { clearTimeout(t); window.removeEventListener("message", on); };
    const on = (e: MessageEvent) => {
      if (e.origin !== HELPER_ORIGIN || e.source !== f.contentWindow || !isRelay(e.data) || e.data.kind !== "ready") return;
      done(); resolve(f.contentWindow!);
    };
    const t = setTimeout(() => { done(); f.remove(); frame = null; ready = null; reject(new TypeError("the Helper did not answer")); }, READY_MS);
    window.addEventListener("message", on);
    document.body.appendChild(f); frame = f;
  });
  return ready;
}

/** Whether this call is a write the Helper wants the token for. */
export function isHelperWrite(url: string, method = "GET"): boolean {
  if (method.toUpperCase() !== "POST" || !url.startsWith(`${HELPER_ORIGIN}/`)) return false;
  return WRITE_PATHS.includes(new URL(url).pathname);
}

/** `fetch`, with the Helper's writes sent through the relay frame (the token added there, never seen here). */
export async function helperFetch(url: string, init: RequestInit = {}): Promise<Response> {
  if (!isHelperWrite(url, init.method)) return fetch(url, init);
  const signal = init.signal ?? undefined;
  if (signal?.aborted) throw new DOMException("aborted", "AbortError");
  const win = await relay();
  if (signal?.aborted) throw new DOMException("aborted", "AbortError");
  const id = `w${++seq}-${Date.now().toString(36)}`;
  const body = typeof init.body === "string" ? JSON.parse(init.body || "{}") : {};
  const r = await new Promise<Reply>((resolve, reject) => {
    const stop = () => { window.removeEventListener("message", on); signal?.removeEventListener("abort", abort); };
    const abort = () => { stop(); reject(new DOMException("aborted", "AbortError")); };
    const on = (e: MessageEvent) => {
      const d = e.data as Reply;
      if (e.origin !== HELPER_ORIGIN || e.source !== win || !isRelay(d) || d.kind !== "write-reply" || d.id !== id) return;
      stop(); resolve(d);
    };
    window.addEventListener("message", on);
    signal?.addEventListener("abort", abort);
    win.postMessage({ source: "polio-builder", kind: "write", id, path: new URL(url).pathname, body }, HELPER_ORIGIN);
  });
  if (r.status < 200 || r.status > 599) throw new TypeError(String((r.json as { error?: unknown } | null)?.error ?? "the Helper did not answer"));
  if (r.status === 401) useConnect.setState({ refused: true });
  else if (r.status < 300) useConnect.setState((c) => (c.refused ? { refused: false } : c));
  return new Response(JSON.stringify(r.json ?? null), { status: r.status, headers: { "content-type": "application/json" } });
}

/** For tests: forget the relay frame. */
export function resetRelay() { frame?.remove(); frame = null; ready = null; }
