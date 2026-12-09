/**
 * 🧱 FALPATINA: fal.ai's models for GENFEED, spread into `GEN_MODELS` (genCore.ts) by one line so the Replicate list
 * and this one never edit the same lines.
 *
 * PATINA (`fal-ai/patina/material`, April 2026, about $0.08 a set at 1024²) makes one seamless tiling material from
 * words: base colour, normal (bumps), roughness, metalness (shine) and height. Inputs and outputs as fal's API tab gives
 * them (read 8 Dec 2026): `prompt`, `seed`, `image_size`, `maps`, `tiling_mode`, `output_format` in; `images[]` out, each
 * `{ url, map_type? }` (the base texture may come without a `map_type`).
 *
 * No imports but types, so `node tests/falpatina.mjs` checks these with no server.
 */
import type { GenModel } from "./genCore.ts";

/** The five maps a PATINA set has, in the order the pane shows them. */
export const MAPS = ["basecolor", "normal", "roughness", "metalness", "height"] as const;
export type MapName = (typeof MAPS)[number];
/** What each map gives the mob, in plain words. */
export const MAP_WORD: Record<MapName, string> = { basecolor: "colour", normal: "bumps", roughness: "roughness", metalness: "shine", height: "height" };

export const FAL_MODELS: readonly GenModel[] = [
  {
    slug: "fal-ai/patina/material", name: "PATINA", kind: "material", about: 0.08,
    input: (prompt, seed) => ({ prompt, seed, image_size: "square_hd", maps: [...MAPS], tiling_mode: "both", output_format: "png" }),
  },
];

/** A fal model runs on fal's queue with the fal key; every other model is Replicate's. */
export const isFal = (slug: string): boolean => slug.startsWith("fal-ai/");
/** fal's queue keeps a request under its app (owner/name), without the model's sub-path. */
export const falApp = (slug: string): string => slug.split("/").slice(0, 2).join("/");

/** A fal key's shape (`<uuid>:<secret>`): a request file or prompt carrying one is refused. */
export const FAL_KEY_SHAPE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{16,}/i;

/** The maps out of a PATINA result: each `images[]` entry by its `map_type`; one without a type is the base colour. */
export function mapsOf(output: unknown): Partial<Record<MapName, string>> {
  const out: Partial<Record<MapName, string>> = {};
  const images = output && typeof output === "object" ? (output as { images?: unknown }).images : null;
  if (!Array.isArray(images)) return out;
  let untyped: string | undefined;
  for (const im of images) {
    if (!im || typeof im !== "object") continue;
    const { url, map_type } = im as { url?: unknown; map_type?: unknown };
    if (typeof url !== "string" || !/^(https:|data:)/.test(url)) continue;
    if (typeof map_type === "string" && (MAPS as readonly string[]).includes(map_type)) out[map_type as MapName] ??= url;
    else untyped ??= url;
  }
  if (!out.basecolor && untyped) out.basecolor = untyped;
  return out;
}

/** The name a map downloads as: the prompt's first words, then the map (`mossy_stone_basecolor.png`). */
export function mapFileName(prompt: string, map: MapName): string {
  const name = prompt.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").split("_").slice(0, 4).join("_").slice(0, 40) || "material";
  return `${name}_${map}.png`;
}
