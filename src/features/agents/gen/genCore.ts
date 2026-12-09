/**
 * 🎞 GENFEED (J, 8 Dec: "I ALSO want chat lanes to become capable of requesting image generations with my replicate
 * API key that I will have imported in the builder"): the rules, with no imports, so `node tests/genfeed.mjs` checks
 * them with no server.
 *
 * The road: a chat writes a request file (`handovers/open/research/genq-<LANE>.json`, written by
 * `node src/features/agents/gen/ask.mjs`); the Helper already serves it to the Builder (`/lanes/file/…`); the chat's
 * pane shows what it asked; J presses Iterations to queue N samples and Run to spend; the Builder calls
 * `/api/agents/gen` with the Replicate key from Keys riding on the call (`x-replicate-key`), and the results land in
 * that pane. The key never leaves the Builder: a chat only ever names what, how many and which model.
 */

import { FAL_MODELS } from "./falModels.ts";

export type GenKind = "picture" | "animation" | "model" | "material";

export interface GenModel {
  slug: string;
  name: string;
  kind: GenKind;
  /** About what one sample costs, in dollars (Replicate, Dec 2026; the report `genfeed` names the sources). */
  about: number;
  /** The model's own input for one sample. */
  input: (prompt: string, seed: number) => Record<string, unknown>;
}

/** GPT Image 2.5's own fields (each model's schema on replicate.com, 8 Dec). It takes no seed; the size goes in `aspect_ratio`. */
const gptImage = (prompt: string) => ({ prompt, aspect_ratio: "1024x1024", quality: "high", output_format: "png", background: "auto" });

/** The leading models per kind, first is the default. A 3D sample is a picture first, then this mesh model. */
export const GEN_MODELS: readonly GenModel[] = [
  { slug: "black-forest-labs/flux-2-pro", name: "FLUX.2 Pro", kind: "picture", about: 0.03, input: (prompt, seed) => ({ prompt, aspect_ratio: "1:1", output_format: "png", seed }) },
  { slug: "google/nano-banana-pro", name: "Nano Banana Pro", kind: "picture", about: 0.15, input: (prompt) => ({ prompt, aspect_ratio: "1:1", output_format: "png" }) },
  { slug: "bytedance/seedream-4", name: "Seedream 4", kind: "picture", about: 0.03, input: (prompt) => ({ prompt, aspect_ratio: "1:1" }) },
  /* 🖼 GENIMG25: `about` is about right only: fal's price for high quality at 1024² (Sept 2026); Replicate shows none. */
  { slug: "openai/gpt-image-2.5-flare", name: "GPT Image 2.5 Flare", kind: "picture", about: 0.053, input: (prompt) => gptImage(prompt) },
  { slug: "openai/gpt-image-2.5-sunburst", name: "GPT Image 2.5 Sunburst", kind: "picture", about: 0.053, input: (prompt) => gptImage(prompt) },
  { slug: "kwaivgi/kling-v2.5-turbo-pro", name: "Kling 2.5 Turbo Pro", kind: "animation", about: 0.35, input: (prompt) => ({ prompt, duration: 5, aspect_ratio: "1:1" }) },
  { slug: "google/veo-3.1-fast", name: "Veo 3.1 Fast", kind: "animation", about: 1.2, input: (prompt, seed) => ({ prompt, aspect_ratio: "16:9", seed }) },
  { slug: "minimax/hailuo-02", name: "Hailuo 02", kind: "animation", about: 0.27, input: (prompt) => ({ prompt, duration: 6, resolution: "768p" }) },
  { slug: "wan-video/wan-2.5-t2v", name: "Wan 2.5", kind: "animation", about: 0.25, input: (prompt, seed) => ({ prompt, duration: 5, seed }) },
  ...FAL_MODELS,
  { slug: "tencent/hunyuan3d-2mv", name: "Hunyuan3D 2 (from a FLUX.2 picture)", kind: "model", about: 0.2, input: (image) => ({ front_image: image, file_type: "glb", remove_background: true }) },
];

/** The picture a 3D sample starts from, and what it is told so the mesh model gets one clean object. */
export const MODEL_FIRST = "black-forest-labs/flux-2-pro";
export const MODEL_FIRST_WORDS = "One single object, whole and centred, seen from the front, on a plain white background, nothing else in the picture.";

export const modelOf = (slug: string): GenModel | null => GEN_MODELS.find((m) => m.slug === slug) ?? null;
export const defaultModel = (kind: GenKind): GenModel => GEN_MODELS.find((m) => m.kind === kind)!;
/** Only these may be run: the route refuses any other slug. */
export const allowed = (slug: string): boolean => GEN_MODELS.some((m) => m.slug === slug);

/** What a chat may ask for. */
export interface GenAsk { id: string; kind: GenKind; prompt: string; models: string[]; n: number; at: number }

/** How many samples one press queues, as the Iterations button offers them (4 is the default: report `genfeed`). */
export const ITERATIONS = [1, 2, 4, 6, 8] as const;
export const DEFAULT_N = 4;
export const MAX_N = 8;
/** At most this many asks are read from one file (an odd file never floods the pane). */
export const MAX_ASKS = 20;

const KINDS: readonly GenKind[] = ["picture", "animation", "model", "material"];
const LANE = /^[A-Za-z0-9_-]{1,40}$/;
export const laneOk = (lane: string) => LANE.test(lane);
/** Where a chat's request file is, under handovers/ (the Helper serves `open/research/<name>.json` already). */
export const requestPath = (lane: string) => `open/research/genq-${lane.toLowerCase()}.json`;

/** The request file read safely: anything odd dropped, the key never looked for (a file carrying one is refused). */
export function asksOf(body: unknown): GenAsk[] {
  if (!body || typeof body !== "object") return [];
  if (/r8_[A-Za-z0-9]{10,}/.test(JSON.stringify(body))) return [];
  const list = (body as { asks?: unknown }).asks;
  const out: GenAsk[] = [];
  for (const a of Array.isArray(list) ? list.slice(-MAX_ASKS) : []) {
    if (!a || typeof a !== "object") continue;
    const x = a as Record<string, unknown>;
    const kind = KINDS.includes(x.kind as GenKind) ? (x.kind as GenKind) : "picture";
    const prompt = typeof x.prompt === "string" ? x.prompt.trim().slice(0, 1500) : "";
    const id = typeof x.id === "string" && /^[A-Za-z0-9_-]{1,60}$/.test(x.id) ? x.id : "";
    if (!prompt || !id) continue;
    const named = (Array.isArray(x.models) ? x.models : typeof x.model === "string" ? [x.model] : []).filter((s): s is string => typeof s === "string" && modelOf(s)?.kind === kind);
    const n = typeof x.n === "number" && Number.isFinite(x.n) ? Math.max(1, Math.min(MAX_N, Math.round(x.n))) : DEFAULT_N;
    out.push({ id, kind, prompt, models: named.length ? [...new Set(named)] : [defaultModel(kind).slug], n, at: typeof x.at === "number" ? x.at : 0 });
  }
  return out;
}

/**
 * The sample box: J's own words round the chat's prompt ("the highlighted box that will encase the prompt within a
 * prompt"). `before` + the chat's prompt + `after`, one space apart, empty sides dropped.
 */
export interface SampleBox { before: string; after: string }
export const DEFAULT_BOX: Record<GenKind, SampleBox> = {
  picture: { before: "", after: "" },
  animation: { before: "", after: "Smooth, looping motion." },
  model: { before: "", after: "" },
  material: { before: "", after: "" },
};
export const wrap = (box: SampleBox | undefined, prompt: string): string => [box?.before?.trim(), prompt.trim(), box?.after?.trim()].filter(Boolean).join(" ");

export interface PlannedSample { askId: string; kind: GenKind; model: string; prompt: string; seed: number; index: number }

/**
 * N samples for one ask, each its own: a different seed each, and spread across the models the ask names, in turn,
 * so "a set of unique animations from the leading models" is one press. `seedOf` is handed in so a test is exact.
 */
export function plan(ask: GenAsk, n: number, box: SampleBox | undefined, seedOf: (i: number) => number = () => Math.floor(Math.random() * 2 ** 31)): PlannedSample[] {
  const count = Math.max(1, Math.min(MAX_N, Math.round(n)));
  const prompt = wrap(box, ask.prompt);
  return Array.from({ length: count }, (_, i) => ({ askId: ask.id, kind: ask.kind, model: ask.models[i % ask.models.length]!, prompt, seed: seedOf(i), index: i }));
}

/** About what a set costs: a 3D sample is its picture plus its mesh. */
export function costOf(samples: readonly { kind: GenKind; model: string }[]): number {
  let sum = 0;
  for (const s of samples) sum += (modelOf(s.model)?.about ?? 0) + (s.kind === "model" ? modelOf(MODEL_FIRST)!.about : 0);
  return Math.round(sum * 100) / 100;
}
export const dollars = (d: number) => (d < 1 ? `about ${Math.round(d * 100)}¢` : `about $${d.toFixed(2)}`);

/** What kind of file came back, from its address (Replicate's delivery names keep the extension). */
export function fileKind(url: string): "image" | "video" | "glb" | null {
  const ext = url.split("?")[0]!.split(".").pop()?.toLowerCase() ?? "";
  if (["png", "jpg", "jpeg", "webp", "gif"].includes(ext)) return "image";
  if (["mp4", "webm", "mov"].includes(ext)) return "video";
  if (ext === "glb") return "glb";
  return null;
}

/** A prediction's output as a list of addresses, whatever shape the model hands back. */
export function outputsOf(output: unknown): string[] {
  const out: string[] = [];
  const add = (v: unknown) => {
    if (typeof v === "string" && /^(https:|data:)/.test(v)) out.push(v);
    else if (Array.isArray(v)) v.forEach(add);
    else if (v && typeof v === "object") Object.values(v).forEach(add);
  };
  add(output);
  return out;
}
