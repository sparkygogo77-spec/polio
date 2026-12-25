"use client";
/**
 * 🎞 GENFEED: the samples J queued from chats' asks, and the runner that spends on them only after his Run press.
 *
 * Kept in this browser (localStorage for the list, IndexedDB for the files: Replicate's addresses expire within the
 * hour, so a finished sample's bytes are copied in at once). Two run at a time.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { rendererHeader } from "@/features/studio/loop/run";
import { heldKeys } from "@/features/keys/store";
import { MAPS, isFal, type MapName } from "./falModels";
import { DEFAULT_BOX, DEFAULT_N, MODEL_FIRST, MODEL_FIRST_WORDS, fileKind, modelOf, plan, type GenAsk, type GenKind, type SampleBox } from "./genCore";

export type SampleState = "queued" | "waiting" | "running" | "done" | "failed";
export interface Sample {
  id: string; lane: string; askId: string; kind: GenKind; model: string; prompt: string; seed: number;
  state: SampleState; at: number; step?: "picture" | "mesh"; pred?: string; picture?: string;
  file?: "image" | "video" | "glb"; error?: string; seconds?: number; picked?: boolean;
  /** A material (🧱 FALPATINA): the maps that came back, each kept as `<id>.<map>`. */
  maps?: MapName[];
}

interface GenState {
  samples: Sample[];
  n: number;
  box: Record<GenKind, SampleBox>;
  setN: (n: number) => void;
  setBox: (kind: GenKind, box: SampleBox) => void;
  queue: (lane: string, ask: GenAsk) => void;
  run: (lane: string) => void;
  drop: (id: string) => void;
  pick: (id: string) => void;
}

const MAX_KEEP = 200;
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export const useGen = create<GenState>()(persist((set, get) => ({
  samples: [],
  n: DEFAULT_N,
  box: DEFAULT_BOX,
  setN: (n) => set({ n }),
  setBox: (kind, box) => set({ box: { ...get().box, [kind]: box } }),
  queue: (lane, ask) => {
    const add = plan(ask, get().n, get().box[ask.kind]).map((p): Sample => ({ id: uid(), lane, askId: p.askId, kind: p.kind, model: p.model, prompt: p.prompt, seed: p.seed, state: "queued", at: Date.now() }));
    set({ samples: [...get().samples, ...add].slice(-MAX_KEEP) });
  },
  run: (lane) => { set({ samples: get().samples.map((s) => (s.lane === lane && s.state === "queued" ? { ...s, state: "waiting" } : s)) }); pump(); },
  drop: (id) => { set({ samples: get().samples.filter((s) => s.id !== id) }); void blobs.del(id); },
  pick: (id) => set({ samples: get().samples.map((s) => (s.id === id ? { ...s, picked: !s.picked } : s)) }),
}), {
  name: "polio.genfeed",
  /* A sample that was mid-run when the page went away runs again from its start on the next Run. */
  partialize: (s) => ({ n: s.n, box: s.box, samples: s.samples.map((x) => (x.state === "running" ? { ...x, state: "waiting" as const, pred: undefined } : x)) }),
}));

const patch = (id: string, p: Partial<Sample>) => useGen.setState((s) => ({ samples: s.samples.map((x) => (x.id === id ? { ...x, ...p } : x)) }));

/** The key the call needs, and only that one: fal's for a fal model, Replicate's for the rest. */
function keyHeader(model: string): Record<string, string> {
  if (!isFal(model)) return rendererHeader();
  const k = heldKeys(["FAL_KEY"]).FAL_KEY;
  return k ? { "x-fal-key": k } : {};
}

async function gen(model: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
  const r = await fetch("/api/agents/gen", { method: "POST", headers: { "content-type": "application/json", ...keyHeader(model) }, body: JSON.stringify({ ...body, model }) });
  return (await r.json().catch(() => ({ ok: false, message: `The Builder answered ${r.status}.` }))) as Record<string, unknown>;
}

const LOOK_MS = 2500;
const GIVE_UP_MS = 10 * 60_000;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Start one prediction and look until it is back; the outputs, or a reason. */
async function once(model: string, input: Record<string, unknown>, id: string): Promise<{ outputs: string[]; maps?: Partial<Record<MapName, string>>; seconds?: number } | { error: string }> {
  const s = await gen(model, { start: { model, input } });
  if (!s.ok || typeof s.id !== "string") return { error: String(s.message ?? s.reason ?? "Replicate refused it.") };
  patch(id, { pred: s.id });
  const began = Date.now();
  for (;;) {
    await wait(LOOK_MS);
    const l = await gen(model, { look: s.id });
    if (!l.ok) return { error: String(l.message ?? "Could not ask Replicate how it went.") };
    if (l.status === "succeeded") return { outputs: (l.outputs as string[]) ?? [], maps: (l.maps as Partial<Record<MapName, string>> | undefined) ?? undefined, seconds: typeof l.seconds === "number" ? l.seconds : undefined };
    if (l.status === "failed" || l.status === "canceled") return { error: String(l.error ?? `It ${l.status}.`) };
    if (Date.now() - began > GIVE_UP_MS) { void gen(model, { stop: s.id }); return { error: "Not back after ten minutes, so it was stopped." }; }
  }
}

/** A made file's bytes; throws on an error page, or once `quietMs` pass with nothing arriving. A slow file that keeps coming is never cut off: it is already paid for. */
export async function fetchBlob(url: string, quietMs = 30_000): Promise<Blob> {
  const stop = new AbortController();
  let quiet = setTimeout(() => stop.abort(), quietMs);
  try {
    const r = await fetch(url, { signal: stop.signal });
    if (!r.ok) throw new Error(String(r.status));
    if (!r.body) return await r.blob();
    const parts: Uint8Array<ArrayBuffer>[] = [];
    for (const reader = r.body.getReader(); ;) {
      clearTimeout(quiet);
      quiet = setTimeout(() => stop.abort(), quietMs);
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
    }
    return new Blob(parts, { type: r.headers.get("content-type") ?? "" });
  } finally { clearTimeout(quiet); }
}

async function runOne(x: Sample) {
  patch(x.id, { state: "running", error: undefined });
  const m = modelOf(x.model);
  if (!m) return patch(x.id, { state: "failed", error: "Unknown model." });
  let image: string | undefined;
  if (x.kind === "model") {
    patch(x.id, { step: "picture" });
    const first = await once(MODEL_FIRST, modelOf(MODEL_FIRST)!.input(`${x.prompt} ${MODEL_FIRST_WORDS}`, x.seed), x.id);
    if ("error" in first || !first.outputs[0]) return patch(x.id, { state: "failed", error: "error" in first ? first.error : "No picture came back." });
    image = first.outputs[0];
    patch(x.id, { step: "mesh" });
  }
  const got = await once(m.slug, m.input(image ?? x.prompt, x.seed), x.id);
  if ("error" in got) return patch(x.id, { state: "failed", error: got.error });
  if (x.kind === "material") {
    const maps = MAPS.filter((k) => got.maps?.[k]);
    if (!maps.includes("basecolor")) return patch(x.id, { state: "failed", error: "No base colour came back." });
    try {
      for (const k of maps) await blobs.put(`${x.id}.${k}`, await fetchBlob(got.maps![k]!));
      return patch(x.id, { state: "done", file: "image", maps, seconds: got.seconds, pred: undefined });
    } catch {
      return patch(x.id, { state: "failed", error: "The maps were made but could not be collected." });
    }
  }
  const url = got.outputs.find((u) => (x.kind === "model" ? fileKind(u) === "glb" : !!fileKind(u))) ?? got.outputs[0];
  if (!url) return patch(x.id, { state: "failed", error: "Nothing came back." });
  try {
    const blob = await fetchBlob(url);
    await blobs.put(x.id, blob);
    if (image) { try { await blobs.put(`${x.id}.pic`, await fetchBlob(image)); } catch { /* the mesh is what matters */ } }
    patch(x.id, { state: "done", file: x.kind === "model" ? "glb" : (fileKind(url) ?? (blob.type.startsWith("video") ? "video" : "image")), seconds: got.seconds, pred: undefined });
  } catch {
    patch(x.id, { state: "failed", error: "It was made but could not be collected." });
  }
}

const AT_ONCE = 2;
let busy = 0;
/** Takes waiting samples, two at a time, until none wait. */
export function pump() {
  while (busy < AT_ONCE) {
    const next = useGen.getState().samples.find((s) => s.state === "waiting");
    if (!next) return;
    busy++;
    patch(next.id, { state: "running" });
    void runOne(next).finally(() => { busy--; pump(); });
  }
}

/* ---- The files, in IndexedDB (a video is too big for localStorage). ---- */
const DB = "polio-genfeed", STORE = "files";
function db(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
const tx = async <T,>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const d = await db();
  return new Promise((ok, no) => { const q = f(d.transaction(STORE, mode).objectStore(STORE)); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
};
export const blobs = {
  put: (id: string, b: Blob) => tx("readwrite", (s) => s.put(b, id)),
  get: (id: string) => tx<Blob | undefined>("readonly", (s) => s.get(id) as IDBRequest<Blob | undefined>).catch(() => undefined),
  del: (id: string) => Promise.all([id, `${id}.pic`, ...MAPS.map((k) => `${id}.${k}`)].map((k) => tx("readwrite", (s) => s.delete(k)))).catch(() => undefined),
};
