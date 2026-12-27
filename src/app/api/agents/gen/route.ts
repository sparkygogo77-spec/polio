import { NextResponse } from "next/server";
import { keyFor } from "@/app/api/keyFor";
import { allowed, outputsOf } from "@/features/agents/gen/genCore";
import { isFal } from "@/features/agents/gen/falModels";
import { FAL_ID, falLook, falStart, falStop } from "@/features/agents/gen/falQueue";

/**
 * 🎞 GENFEED: one sample a chat asked for, run on Replicate with the key from Keys.
 *
 * The key rides on this call only (`x-replicate-key`, `keyFor.ts`), is used for the call and nothing else, never
 * stored, logged or echoed. A chat never reaches this route: the Builder calls it when J presses Run in the chat's
 * pane. Short calls only (start, look, stop), so a slow video never holds a function open: the pane asks again.
 *
 *   POST { start: { model, input } }  → { ok, id }          only a model on the GENFEED list (genCore.ts)
 *   POST { look: id }                 → { ok, status, outputs, error?, seconds? }
 *   POST { stop: id }                 → { ok }
 *
 * 🧱 FALPATINA: a fal model (`fal-ai/…`, falModels.ts) runs on fal's queue with the fal key from Keys (`x-fal-key`)
 * instead; `look` and `stop` then carry `model` too, and a finished material answers with `maps` as well
 * ({ basecolor, normal, roughness, metalness, height }: falQueue.ts).
 */
export const runtime = "nodejs";
export const maxDuration = 30;

const API = "https://api.replicate.com/v1";
const ID = /^[a-z0-9]{8,64}$/i;
const versions = new Map<string, string>();

const scrub = (s: string, key: string) => s.split(key).join("…").slice(0, 300);

async function call(key: string, path: string, init?: RequestInit) {
  const r = await fetch(`${API}${path}`, { ...init, headers: { authorization: `Bearer ${key}`, "content-type": "application/json", ...(init?.headers ?? {}) }, cache: "no-store" });
  const body = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: r.status, body };
}

/** An official model takes `/models/<slug>/predictions`; a community one needs its newest version. */
async function start(key: string, slug: string, input: Record<string, unknown>) {
  const known = versions.get(slug);
  if (!known) {
    const r = await call(key, `/models/${slug}/predictions`, { method: "POST", body: JSON.stringify({ input }) });
    if (r.status !== 404) return r;
    const m = await call(key, `/models/${slug}`);
    const v = (m.body.latest_version as { id?: string } | undefined)?.id;
    if (!v) return r;
    versions.set(slug, v);
  }
  return call(key, `/predictions`, { method: "POST", body: JSON.stringify({ version: versions.get(slug), input }) });
}

/** The fal half: the same three calls on fal's queue. */
async function onFal(key: string, b: Record<string, unknown>, model: string) {
  if (b.start && typeof b.start === "object") {
    const { input } = b.start as { input?: unknown };
    if (!input || typeof input !== "object") return NextResponse.json({ ok: false, reason: "bad-request" }, { status: 400 });
    const r = await falStart(key, model, input as Record<string, unknown>);
    if ("error" in r) return NextResponse.json({ ok: false, reason: r.busy ? "busy" : "failed", message: scrub(r.error, key) });
    return NextResponse.json({ ok: true, id: r.id });
  }
  if (typeof b.look === "string" && FAL_ID.test(b.look)) {
    const l = await falLook(key, model, b.look);
    return NextResponse.json({ ok: true, status: l.status, outputs: l.outputs, maps: l.maps, error: l.error ? scrub(l.error, key) : undefined, seconds: l.seconds });
  }
  if (typeof b.stop === "string" && FAL_ID.test(b.stop)) {
    await falStop(key, model, b.stop);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ ok: false, reason: "bad-request" }, { status: 400 });
}

export async function POST(request: Request) {
  let b: Record<string, unknown>;
  try { b = (await request.json()) as Record<string, unknown>; } catch { return NextResponse.json({ ok: false, reason: "bad-request" }, { status: 400 }); }
  const named = b.start && typeof b.start === "object" ? (b.start as { model?: unknown }).model : b.model;
  if (typeof named === "string" && isFal(named)) {
    if (!allowed(named)) return NextResponse.json({ ok: false, reason: "model", message: "That model is not on the list a chat may ask for." }, { status: 400 });
    const fal = keyFor(request, "x-fal-key");
    if (!fal) return NextResponse.json({ ok: false, reason: "no-key", message: "No fal key: add it in Keys (top bar)." });
    try { return await onFal(fal.key, b, named); } catch (e) { return NextResponse.json({ ok: false, reason: "failed", message: scrub(e instanceof Error ? e.message : "unknown", fal.key) }); }
  }
  const picked = keyFor(request, "x-replicate-key");
  if (!picked) return NextResponse.json({ ok: false, reason: "no-key", message: "No Replicate key: add it in Keys (top bar)." });
  const key = picked.key;
  try {
    if (b.start && typeof b.start === "object") {
      const { model, input } = b.start as { model?: unknown; input?: unknown };
      if (typeof model !== "string" || !allowed(model)) return NextResponse.json({ ok: false, reason: "model", message: "That model is not on the list a chat may ask for." }, { status: 400 });
      if (!input || typeof input !== "object") return NextResponse.json({ ok: false, reason: "bad-request" }, { status: 400 });
      const r = await start(key, model, input as Record<string, unknown>);
      const id = typeof r.body.id === "string" ? r.body.id : "";
      if (!id) return NextResponse.json({ ok: false, reason: r.status === 429 ? "busy" : "failed", message: scrub(String(r.body.detail ?? r.body.title ?? `Replicate said ${r.status}`), key) });
      return NextResponse.json({ ok: true, id });
    }
    if (typeof b.look === "string" && ID.test(b.look)) {
      const r = await call(key, `/predictions/${b.look}`);
      /* Gone, or a key that no longer works: asking again will not change it. A busy moment (429, 5xx) is asked again. */
      if ([401, 402, 403, 404].includes(r.status)) return NextResponse.json({ ok: false, reason: "failed", message: scrub(String(r.body.detail ?? r.body.title ?? `Replicate said ${r.status}`), key) });
      const status = r.status >= 400 ? "unknown" : String(r.body.status ?? "unknown");
      const metrics = r.body.metrics as { predict_time?: number } | undefined;
      return NextResponse.json({ ok: true, status, outputs: status === "succeeded" ? outputsOf(r.body.output) : [], error: r.body.error ? scrub(String(r.body.error), key) : undefined, seconds: metrics?.predict_time });
    }
    if (typeof b.stop === "string" && ID.test(b.stop)) {
      await call(key, `/predictions/${b.stop}/cancel`, { method: "POST" });
      return NextResponse.json({ ok: true });
    }
  } catch (e) {
    return NextResponse.json({ ok: false, reason: "failed", message: scrub(e instanceof Error ? e.message : "unknown", key) });
  }
  return NextResponse.json({ ok: false, reason: "bad-request" }, { status: 400 });
}
