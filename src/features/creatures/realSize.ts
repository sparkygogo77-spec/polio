/**
 * 🦖 C129FIGHT (J, 22 Dec 2026: "the mobs or bosses are … all sized the same which means theres a mistake happening
 * with size"): the bosses are all modelled about 10 to 12 blocks long so their detail is the same, and nothing put them
 * back to life size: the size chart only knows files under creatures/. This is each one's real size, by the name of its
 * file. J's own slider and his size chart still win (`sizes.ts`). Import-free but for the boss names, so Node reads it.
 */
import { basenameOf, giantSpeciesId } from "./giant.ts";

/** One side of it in blocks (1 block = 1 m): `h` tall, or `l` nose to tail. */
export type Real = { h?: number; l?: number };
const REAL: Record<string, Real> = {
  godzilla: { h: 108 }, kong: { h: 102 }, cthulhu: { h: 100 },
  trex: { l: 12.5 }, indominus: { l: 15 }, mammoth: { h: 4 }, megalodon: { l: 17 }, titanoboa: { l: 13 },
};
const ANIMALS: [string, RegExp][] = [["indominus", /indominus/i], ["trex", /t[-_ ]?rex|tyrannosaur/i], ["mammoth", /mammoth/i]];

export function realOf(url: string): Real | null {
  const file = basenameOf(url), id = giantSpeciesId("", url) ?? ANIMALS.find(([, re]) => re.test(file))?.[0];
  return id && !/(^|[_-])(baby|hatchling|calf|pup|young|juvenile|adolescent|teen)([_-]|$)/i.test(file) ? REAL[id] ?? null : null;
}
/** A file this near its real size was made life size on purpose: it is left as it was made. */
export const NEAR = 2.5;
/** The times its own size a file is drawn at to be life size (1: leave it; null: not one of these). */
export function realScale(url: string, own: { h: number; l: number; w: number } | null): number | null {
  const r = realOf(url);
  if (!r || !own) return null;
  /* its longer side on the ground, so a file whose nose was misread still measures right */
  const k = r.h ? r.h / own.h : r.l! / Math.max(own.l, own.w);
  return !Number.isFinite(k) || k <= 0 || (k < NEAR && k > 1 / NEAR) ? 1 : k;
}
