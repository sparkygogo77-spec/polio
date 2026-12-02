/**
 * 🗂 QCARDS round `qcards-1` (J, 28 Nov 2026, circled round the Lanterns list: "I want my questions or iteratiosn to be
 * seperated into boxes depending on how many images there are or files per question, lets make the question the first
 * tab … make the model files the answers and checkable and finalizable on second click as the pick to save, markup
 * count on it should be visible for each card … dont have another question or model generation mix with another set
 * … big words for the questions and … a slider or something to size the grid up and down").
 *
 * The plain part: which model files answer which question. A Blender chat logs a round in lanes.json with its option
 * keys (B1, B2, B3) and names its files in the title ("Play: Lanterns, webswing_b_b1 / b2 / b3"). A file answers that
 * round when its stem (the name without its last `_part`, "webswing_b") is named in the title and its last part is one
 * of the round's keys. Files no round names are a box of their own, one per stem: one model run never mixes with
 * another.
 */
import type { PictureRound } from "../../lanes";

export interface QFile { name: string; path: string; at: number }
export interface QBox<F extends QFile = QFile> {
  /** The round's id, or `stem:<stem>` for files no round names. */
  id: string;
  /** The question, in his words: the round's first sentence, or the stem in plain words. */
  question: string;
  /** The whole round title, for the hover. */
  full: string;
  round: string | null;
  files: F[];
  /** Each file's option key in its round ("" for a stem box). */
  keys: Record<string, string>;
  /** The round's chosen option key, if J chose already. */
  chosen: string;
  newest: number;
}

export const stemOf = (name: string) => name.replace(/_[^_]+$/, "");
export const lastOf = (name: string) => (/_([^_]+)$/.exec(name)?.[1] ?? "");

/** The round's question in big words: after the chat's name, before "Play:", its first sentence. */
export function questionWords(title: string): string {
  const body = title.replace(/\s*Play:.*$/s, "").replace(/^[^:]{0,60}:\s*/, "").trim();
  const first = /^(.+?[.!?])(\s|$)/.exec(body)?.[1] ?? body;
  const out = first.replace(/[.]$/, "");
  return out ? out[0]!.toUpperCase() + out.slice(1) : title;
}

/** The round that names this file, newest round first. */
export function roundOf(name: string, rounds: readonly PictureRound[]): { round: PictureRound; key: string } | null {
  const stem = stemOf(name).toLowerCase(), last = lastOf(name).toLowerCase(), whole = name.toLowerCase();
  for (let i = rounds.length - 1; i >= 0; i--) {
    const r = rounds[i]!;
    /* The round's own file ("webswing_b.blend" beside webswing_b_b1…): in its box, as no option. */
    if (whole.includes("_") && r.title.toLowerCase().includes(`${whole}_`)) return { round: r, key: "" };
    if (!stem || !last) continue;
    if (!r.title.toLowerCase().includes(`${stem}_`)) continue;
    const o = r.options.find((x) => x.key.toLowerCase() === last);
    if (o) return { round: r, key: o.key };
  }
  return null;
}

/** Every file in a box: by its round, else by its stem; newest box first; inside a box, by option key or name. */
export function questionBoxes<F extends QFile>(files: readonly F[], rounds: readonly PictureRound[]): QBox<F>[] {
  const boxes = new Map<string, QBox<F>>();
  for (const f of files) {
    const hit = roundOf(f.name, rounds);
    /* 🗂 SHELF: a .blend's save number ("1367_crab3r2_wreck") does not make it a run of its own. */
    const plain = f.name.replace(/^\d+_/, "");
    const id = hit ? hit.round.id : `stem:${stemOf(plain) || plain}`;
    let b = boxes.get(id);
    if (!b) {
      const stem = stemOf(plain) || plain;
      b = hit
        ? { id, question: questionWords(hit.round.title), full: hit.round.title, round: hit.round.id, files: [], keys: {}, chosen: hit.round.chosen, newest: 0 }
        : { id, question: stem.replace(/_/g, " "), full: `${stem}: files no round names yet`, round: null, files: [], keys: {}, chosen: "", newest: 0 };
      boxes.set(id, b);
    }
    b.files.push(f);
    b.keys[f.path] = hit?.key ?? "";
    b.newest = Math.max(b.newest, f.at);
  }
  const out = [...boxes.values()];
  /* Options by key; a file that is no option (the round's own .blend) last. */
  for (const b of out) b.files.sort((x, y) => Number(!b.keys[x.path]) - Number(!b.keys[y.path]) || (b.keys[x.path] || x.name).localeCompare(b.keys[y.path] || y.name, undefined, { numeric: true }));
  return out.sort((a, b) => b.newest - a.newest);
}

/* ---------------------------------------------------------------- the press: check, then pick */

/**
 * 🎛 ROUNDDESK (J, 30 Nov 2026: "left clicking through was also picking them for me, make the pick a right click
 * action then"): a left press only checks an answer (and opens it); it never picks, however often it comes.
 */
export function pressAnswer(checked: readonly string[], path: string): string[] {
  return checked.includes(path) ? [...checked] : [...checked, path];
}
/** A right press makes the answer the round's pick; a right press on the pick lets it go. Nothing is sent: Submit round sends. */
export function rightPress(picked: string, path: string): string {
  return picked === path ? "" : path;
}

/* ---------------------------------------------------------------- the layouts and the grid size */

export const LAYOUTS = ["shelf", "fit", "rows", "tabs"] as const;
export type Layout = (typeof LAYOUTS)[number];
/* 🗂 SHELF (J, 1 Dec: "group by the animal and then within that group the rounds, so I don't see two at once"): the
 * folders by animal are the default now; J picked question tabs on 29 Nov, and they stay one press away. */
export const LAYOUT_PICK: Layout = "shelf";
export const LAYOUT_NAMES: Record<Layout, string> = { shelf: "Folders by animal", fit: "Boxes sized by answers", rows: "One row per question", tabs: "Question tabs" };
export const SIZE_MIN = 70, SIZE_MAX = 220, SIZE_START = 95;

/** "fit": how many columns of answers fit, and how many each box spans (its answers, at most every column). */
export function fitSpans(counts: readonly number[], width: number, size: number, gap = 8): { cols: number; spans: number[] } {
  const cols = Math.max(1, Math.floor((width + gap) / (size + gap)));
  return { cols, spans: counts.map((n) => Math.max(1, Math.min(cols, n))) };
}
