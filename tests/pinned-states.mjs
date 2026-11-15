#!/usr/bin/env node
/**
 * A PART PINNED TO THE WINDOW STANDS WHERE THE WINDOW HAD IT, IN EVERY STATE.
 *
 * J (15 Nov 2026), on sol face: "somethings wrong with the way this bar
 * scrolls and sticks im pretty sure its supposed to stay on the top in the
 * original site". The board drew the site's top bar about 650px down, over
 * the hero, and scrolled, it still rode 650px below the window's top.
 *
 * MEASURED: the capture reads what a press shows after scrolling back to the
 * top, and the read came before the page was there, so every part pinned to
 * the window in that state was written as far down as the window had gone
 * (sol face's progress bar at y 1,215 to 4,576 and its art viewer, a fixed
 * full-window dialog, at 3,528; parasiteonsol's dialogs at 1,463 to 2,476;
 * sunkcoin's sticky header at 377 to 2,210). The board rides a pinned part
 * down from its stored y, so such a copy rides that far below the top.
 * `pinnedStates.ts#unscrollPinned` puts each copy back, as a document is
 * taken in (`docTake.ts#takeDoc`) and as a saved board opens (`persist.ts`).
 *
 * Held here, on the document as `takeDoc` takes it in, for the saved sol face
 * board, every repo fixture, and any capture folder named on the line:
 *   · every fixed copy a press made stands inside the window (900 tall), as
 *     a fixed part can only be, and so does what it holds;
 *   · every sticky copy whose part sits on its own line as the page opens (a
 *     top bar) stands at its place as the page opened;
 *   · the page as it opened does not move by a pixel, and taking it in twice
 *     moves nothing more;
 *   · J's case, rebuilt on sol face: a press read at 641px down writes the
 *     top bar at 655 (its 14 plus the scroll) beside the progress bar at 641:
 *     taken in, the bar is at 14.
 *
 *   node tests/pinned-states.mjs [capture folder …]
 *   (the repo fixtures unpack with `node capture/fixtures/unpack.mjs`)
 *
 * Covers: src/features/studio/pinnedStates.ts, src/features/studio/docTake.ts, src/features/studio/board/store/persist.ts
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { boardDoc, readBoard } from "./lib/board.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const { createJiti } = await import("jiti");
const jiti = createJiti(import.meta.url, { alias: { "@": join(here, "..", "src") } });
const { takeDoc } = await jiti.import(join(here, "..", "src", "features", "studio", "docTake.ts"));

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const WINDOW_H = 900;
const ROOT = process.env.TESTS_ROOT ?? join(here, "..", "capture");
const FIXTURES = ["share-xyz", "trumpmorty-fun", "gotchi-gg", "stonkfun-xyz", "parasiteonsol-fun", "trendtrader-pro"];

const prev = { pages: [{ id: "page_home" }], nodes: [], groups: [], shapes: [], spaces: [], brief: {}, look: {}, motion: [], frameWidth: 1440 };
const defaults = { format: () => ({}), look: () => ({}) };
const take = (doc) => takeDoc(prev, doc, defaults).nodes;

const pressed = (n) => !!n.state && !String(n.state.group ?? "").startsWith("hidden:");
const sel = (n) => (n.from?.selector ?? "").trim();
const holderOf = (s) => { const p = /::?(before|after|marker|frames)$/.exec(s); if (p) return s.slice(0, p.index) || null; const at = s.lastIndexOf(" > "); return at > 0 ? s.slice(0, at) : null; };

function hold(name, doc) {
  const before = doc.nodes;
  const nodes = take(doc);
  const again = take({ ...doc, nodes });
  const twins = new Map();
  for (const n of before) if (!pressed(n) && sel(n) && !twins.has(`${n.pageId}|${sel(n)}`)) twins.set(`${n.pageId}|${sel(n)}`, n);
  /* Fixed copies, and what they hold, inside the window. */
  const fixedSels = new Map();
  for (const n of nodes) if (pressed(n) && n.from?.position === "fixed") fixedSels.set(`${n.pageId}|${n.state.group}|${n.state.option}|${sel(n)}`, n);
  const heldByFixed = (n) => { for (let s = sel(n); s; s = holderOf(s)) if (fixedSels.has(`${n.pageId}|${n.state.group}|${n.state.option}|${s}`)) return true; return false; };
  /* Its top inside the window (what it holds may run on below it, a dialog's long body), or where the page as it opened had it (a skip link kept above the window). */
  const twinY = (n) => twins.get(`${n.pageId}|${sel(n)}`)?.y;
  const outside = nodes.filter((n) => pressed(n) && heldByFixed(n) && (n.y > WINDOW_H + 2 || n.y + n.h < 0) && Math.abs((twinY(n) ?? Infinity) - n.y) > 1);
  const fixedCount = nodes.filter((n) => pressed(n) && n.from?.position === "fixed").length;
  check(`${name}: every fixed part a press shows stands in the window (${fixedCount} fixed copies)`, outside.length === 0, outside.slice(0, 4).map((n) => `${n.id} ${sel(n).slice(-28)} y ${n.y}`).join("; "));
  /* Sticky top bars at their place as the page opened. */
  const bars = nodes.filter((n) => pressed(n) && n.from?.position === "sticky").map((n) => [n, twins.get(`${n.pageId}|${sel(n)}`)]).filter(([n, t]) => t && typeof n.from?.inset?.top === "number" && t.y <= n.from.inset.top + 1);
  const off = bars.filter(([n, t]) => Math.abs(n.y - t.y) > 1);
  check(`${name}: every sticky top bar a press shows is where the page had it (${bars.length})`, off.length === 0, off.slice(0, 4).map(([n, t]) => `${n.id} y ${n.y}, opened at ${t.y}`).join("; "));
  /* The page as it opened untouched; taking twice changes nothing. */
  const byId = new Map(before.map((n) => [n.id, n]));
  const moved = nodes.filter((n) => !pressed(n) && byId.get(n.id) && byId.get(n.id).y !== n.y);
  check(`${name}: the page as it opened does not move`, moved.length === 0, moved.slice(0, 3).map((n) => n.id).join(", "));
  const drift = again.filter((n, i) => n.y !== nodes[i].y);
  check(`${name}: taken in twice, nothing moves again`, drift.length === 0, drift.slice(0, 3).map((n) => n.id).join(", "));
  return nodes;
}

/* The saved sol face board. */
const sol = boardDoc(readBoard("solface"));
hold("sol face (saved board)", sol);

/* J's case on sol face: one press read with the window 641px down. */
{
  const header = sol.nodes.find((n) => sel(n) === "body > header" && n.from?.position === "fixed" && !pressed(n));
  const bar = sol.nodes.find((n) => sel(n) === "body > div:nth-of-type(1)" && n.from?.position === "fixed" && !pressed(n));
  const inHeader = sol.nodes.filter((n) => !pressed(n) && sel(n).startsWith("body > header > "));
  const state = { group: "page_home:gJ", option: 0 };
  const copies = [header, bar, ...inHeader].map((n) => ({ ...n, id: `${n.id}_j`, y: n.y + 641, state }));
  const taken = take({ ...sol, nodes: [...sol.nodes, ...copies] });
  const got = (id) => taken.find((n) => n.id === id);
  check("J's case: the top bar read 641px down is taken in at its own 14", got(`${header.id}_j`)?.y === header.y, `y ${got(`${header.id}_j`)?.y}`);
  check("J's case: the progress bar with it at 0", got(`${bar.id}_j`)?.y === bar.y, `y ${got(`${bar.id}_j`)?.y}`);
  const wrong = inHeader.filter((n) => got(`${n.id}_j`)?.y !== n.y);
  check(`J's case: the bar's ${inHeader.length} parts go with it`, wrong.length === 0, wrong.slice(0, 3).map((n) => n.id).join(", "));
  /* A board already saved that way (J's) is put right as it opens. */
  const { mergeDoc } = await jiti.import(join(here, "..", "src", "features", "studio", "board", "store", "persist.ts"));
  const opened = mergeDoc({ ...sol, nodes: [...sol.nodes, ...copies] }, { nodes: [], pages: sol.pages }).nodes;
  check("J's case: a board saved with the bar read 641px down opens with it at 14", opened.find((n) => n.id === `${header.id}_j`)?.y === header.y, `y ${opened.find((n) => n.id === `${header.id}_j`)?.y}`);
}

/* The repo fixtures, and any capture folder named on the line. */
const folders = [...FIXTURES.map((s) => [s, join(ROOT, "sites", s)]), ...process.argv.slice(2).map((p) => [p.split(/[\\/]/).filter(Boolean).pop(), resolve(p)])];
for (const [name, dir] of folders) {
  const file = join(dir, "site", "document.json");
  if (!existsSync(file)) { console.log(`  skip  ${name}: no capture at ${dir} (node capture/fixtures/unpack.mjs)`); continue; }
  const raw = JSON.parse(readFileSync(file, "utf8"));
  hold(name, raw.state ?? raw);
}

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
