/**
 * 🧱 FALPATINA: fal's queue, in the same three short calls the GENFEED route makes to Replicate (start, look, stop), so a
 * slow material never holds a function open.
 *
 *   start  POST {base}/{model}                          → { request_id }
 *   look   GET  {base}/{app}/requests/{id}/status       → { status: IN_QUEUE | IN_PROGRESS | COMPLETED }
 *          GET  {base}/{app}/requests/{id}              → the model's output (once COMPLETED)
 *   stop   PUT  {base}/{app}/requests/{id}/cancel
 *
 * Header `Authorization: Key <fal key>`. The fetch and the base are handed in, so `tests/falpatina.mjs` runs this on a
 * stand-in fal and counts calls to the real one.
 */
import { falApp, mapsOf, type MapName } from "./falModels.ts";

export const FAL_QUEUE = "https://queue.fal.run";
/** fal's request ids are UUIDs. */
export const FAL_ID = /^[a-f0-9-]{8,64}$/i;

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;
interface Opts { fetch?: Fetch; base?: string }

async function call(key: string, url: string, init: RequestInit | undefined, f: Fetch) {
  const r = await f(url, { ...init, headers: { authorization: `Key ${key}`, "content-type": "application/json", ...(init?.headers ?? {}) }, cache: "no-store" });
  const body = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: r.status, body };
}

/** What fal said went wrong, in one line. */
function said(body: Record<string, unknown>, status: number): string {
  const d = body.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d) && d[0] && typeof d[0] === "object" && typeof (d[0] as { msg?: unknown }).msg === "string") return (d[0] as { msg: string }).msg;
  if (typeof body.error === "string") return body.error;
  return `fal said ${status}`;
}

export async function falStart(key: string, model: string, input: Record<string, unknown>, o: Opts = {}): Promise<{ id: string } | { error: string; busy?: boolean }> {
  const r = await call(key, `${o.base ?? FAL_QUEUE}/${model}`, { method: "POST", body: JSON.stringify(input) }, o.fetch ?? fetch);
  const id = typeof r.body.request_id === "string" ? r.body.request_id : "";
  return id && FAL_ID.test(id) ? { id } : { error: said(r.body, r.status), busy: r.status === 429 };
}

export interface FalLook { status: "starting" | "processing" | "succeeded" | "failed"; outputs: string[]; maps: Partial<Record<MapName, string>>; error?: string; seconds?: number }

export async function falLook(key: string, model: string, id: string, o: Opts = {}): Promise<FalLook> {
  const at = `${o.base ?? FAL_QUEUE}/${falApp(model)}/requests/${id}`;
  const f = o.fetch ?? fetch;
  const s = await call(key, `${at}/status`, undefined, f);
  const st = String(s.body.status ?? "");
  if (s.status >= 400) return { status: "failed", outputs: [], maps: {}, error: said(s.body, s.status) };
  if (st === "IN_QUEUE") return { status: "starting", outputs: [], maps: {} };
  if (st !== "COMPLETED") return { status: "processing", outputs: [], maps: {} };
  const r = await call(key, at, undefined, f);
  if (r.status >= 400) return { status: "failed", outputs: [], maps: {}, error: said(r.body, r.status) };
  const maps = mapsOf(r.body);
  const outputs = Object.values(maps).filter((u): u is string => !!u);
  if (!outputs.length) return { status: "failed", outputs: [], maps: {}, error: "fal finished but sent no maps." };
  const t = (r.body.timings as { inference?: unknown } | undefined)?.inference;
  return { status: "succeeded", outputs, maps, seconds: typeof t === "number" ? t : undefined };
}

export async function falStop(key: string, model: string, id: string, o: Opts = {}): Promise<void> {
  await call(key, `${o.base ?? FAL_QUEUE}/${falApp(model)}/requests/${id}/cancel`, { method: "PUT" }, o.fetch ?? fetch);
}
