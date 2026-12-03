/**
 * 🎬 ANIMPOLISH item 4 (J, 3 Dec 03:56, on Home's creature card: "The takes right here are done they need to be revised
 * and put here as animations i can watch and loop for each starting from the position the model preview is already in
 * here seeing it begin moving according to the button i pressed, all of them are listed as other takes i want them to
 * play here and I want the button to pull it into the scene to say Open instead").
 *
 * The rules the card's player follows, kept apart from three.js so a Node test reads them.
 */
import type { LibFile } from "./hubData";

/** The scene button's word (was "In its scene · <scene>"). */
export const SCENE_WORD = "Open";
/** Seconds the preview's pose takes to fade into the pressed clip (and one clip into the next). */
export const FADE = 0.5;

/** Every take that can play in the card (.glb only), once each, newest first. */
export function playableTakes(files: readonly LibFile[]): LibFile[] {
  const seen = new Set<string>();
  return files.filter((f) => f.ext === "glb" && !seen.has(f.path) && (seen.add(f.path), true)).sort((a, b) => b.at - a.at);
}

/** The clips a take's buttons show: every clip but the overlay layers (a tongue flick over the idle), in the file's order. */
export function playableClips(names: readonly string[]): string[] {
  return names.filter((n) => !/(^|_)layer(_|$)/i.test(n));
}

/** "crab_feed_walk" → "feed walk", "titanoboa_threat_rear" → "threat rear": the species word goes, underscores become spaces. */
export function clipLabel(name: string): string {
  const parts = name.split(/[_\s]+/).filter(Boolean);
  const rest = parts.length > 1 ? parts.slice(1) : parts;
  return rest.join(" ").toLowerCase();
}

/** A take's short name on its button: the words it does not share with the take before it in the list (so "mammoth_r3_t2" reads "r3 t2"). */
export function takeLabel(name: string, species: string): string {
  const base = name.replace(/\.(glb|blend)$/i, "");
  const s = species.toLowerCase().replace(/\s+/g, "");
  const out = base.split(/[_\s-]+/).filter((w) => w && w.toLowerCase() !== s && !s.startsWith(w.toLowerCase())).join(" ");
  return out || base;
}

/** The clip a take starts on when its button is pressed: the one playing now if the take has it, else its walk, else its idle, else its first. */
export function firstClip(names: readonly string[], playing: string | null): string | null {
  const list = playableClips(names);
  if (playing && list.includes(playing)) return playing;
  const by = (re: RegExp) => list.find((n) => re.test(n));
  return by(/(^|_)walk$/i) ?? by(/walk/i) ?? by(/idle|rest/i) ?? list[0] ?? null;
}
