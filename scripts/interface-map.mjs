#!/usr/bin/env node
/**
 * INTERFACE MAP: every named part of the Builder's own screens (and of the
 * Polio console mod) with its box, its words and the source file(s) that draw it.
 *
 * An Interface build is pictures of an app's screens split into named sections.
 * For a chat to change a part straight away it needs the file that draws it;
 * this script makes that map once, read-only (it changes nothing in `src/`).
 *
 *   node scripts/interface-map.mjs                       live Builder + console mod
 *   node scripts/interface-map.mjs --url http://localhost:3000
 *   node scripts/interface-map.mjs --no-live             console mod and the source index only
 *   node scripts/interface-map.mjs --console <folder>    where mods/polio-console is
 *   node scripts/interface-map.mjs --out <file>          default handovers/interface-map.json
 *
 * Live screens are opened headless with this repo's own playwright-core (never
 * J's boards or the built-in pane). Every entry says how sure it is:
 *   box  MEASURED  read off the live page (getBoundingClientRect)
 *   file MEASURED  the part's own data-* attribute is written in that file
 *   file GUESSED   found only by a grep of its words, or by its parent's hook
 * Console parts are read from source (no live render): MEASURED when the
 * anchor (a button key, a banner) is in the file, GUESSED when it is not.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(here, "..");

/* data-* names that say nothing about which part an element is (state, theme switches, Radix plumbing). */
export const NOISE_ATTRS = /^data-(state|radix-|orientation|side|align|disabled|highlighted|placeholder|open|ctx-id|theme|font|glow|glass|blur|contrast|motion|scanlines|noise|streamer|show-scopes|layout|device|value|index|active|selected|on|off|n|count|id)$|^data-radix/;

/* ---- the source index: every data-* written in src/, file and line ---- */

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(tsx?|jsx?|mjs)$/.test(name)) out.push(p);
  }
  return out;
}

/** { files: [{ file, lines[] }], attrs: Map<"data-x", [{ file, line, text }]> } over `srcDir`, paths relative to `root`. */
export function indexSource(srcDir, root = ROOT) {
  const files = [];
  const attrs = new Map();
  for (const abs of walk(srcDir)) {
    const file = relative(root, abs).split(sep).join("/");
    const lines = readFileSync(abs, "utf8").split(/\r?\n/);
    files.push({ file, lines });
    lines.forEach((text, i) => {
      for (const m of text.matchAll(/["'`\s{[(]?(data-[a-z0-9][a-z0-9-]*)/g)) {
        const name = m[1].replace(/-$/, "");
        if (!attrs.has(name)) attrs.set(name, []);
        attrs.get(name).push({ file, line: i + 1, text: text.trim() });
      }
    });
  }
  return { files, attrs };
}

/** Where an attribute (and, when given, its value) is written. Best hits first: a JSX attribute, then its value on that line. */
export function findAttr(index, attr, value = "") {
  const hits = index.attrs.get(attr) ?? [];
  if (!hits.length) return [];
  const score = (h) => {
    let s = 0;
    if (new RegExp(`${attr}(=|:|"\\s*:|\\s+[a-zA-Z{/]|>|/>|$)`).test(h.text) || new RegExp(`["']${attr}["']`).test(h.text)) s += 2;
    if (value && value.length > 1 && h.text.includes(value)) s += 3;
    if (/^\s*(\/\/|\*|\/\*)/.test(h.text)) s -= 3; // a comment that names it
    if (/querySelector|closest\(|\[data-/.test(h.text)) s -= 1; // something that looks it up, not draws it
    return s;
  };
  return [...hits].map((h) => ({ ...h, score: score(h) })).sort((a, b) => b.score - a.score);
}

/** Lines whose literal words contain `words` (at least 4 letters, not code built at run time). */
export function findWords(index, words, limit = 4) {
  const w = String(words ?? "").replace(/\s+/g, " ").trim();
  if (w.length < 4 || w.length > 80 || !/[a-z]{3}/i.test(w)) return [];
  const out = [];
  for (const { file, lines } of index.files) {
    lines.forEach((text, i) => {
      if (out.length < 40 && text.includes(w) && !/^\s*(\/\/|\*|\/\*)/.test(text)) out.push({ file, line: i + 1, text: text.trim().slice(0, 160) });
    });
  }
  /* words written in many places say little: keep the tsx ones first */
  return out.sort((a, b) => Number(b.file.endsWith(".tsx")) - Number(a.file.endsWith(".tsx"))).slice(0, limit);
}

/** The source of one live part: its own hook (MEASURED), else its words (GUESSED), else its nearest hooked parent (GUESSED). */
export function locate(index, part) {
  for (const { name, value } of part.attrs ?? []) {
    const hits = findAttr(index, name, value).filter((h) => h.score > 0);
    if (hits.length) {
      const top = hits.filter((h) => h.score === hits[0].score).slice(0, 3);
      return { sure: "MEASURED", how: `attr ${name}`, files: top.map(({ file, line }) => ({ file, line })) };
    }
  }
  const byWords = findWords(index, part.label || part.text?.split(" ").slice(0, 4).join(" "));
  if (byWords.length) return { sure: "GUESSED", how: "words", files: byWords.map(({ file, line }) => ({ file, line })) };
  if (part.parentAttr) {
    const hits = findAttr(index, part.parentAttr).filter((h) => h.score > 0).slice(0, 2);
    if (hits.length) return { sure: "GUESSED", how: `parent ${part.parentAttr}`, files: hits.map(({ file, line }) => ({ file, line })) };
  }
  return { sure: "GUESSED", how: "none", files: [] };
}

/* ---- sections: the boxes "Section it" will offer per screen ---- */

/** Named sections J will recognise, by the hook that marks them. Present on a screen = MEASURED box. */
export const NAMED_SECTIONS = [
  { name: "Top bar", sel: "[data-app-topbar]" },
  { name: "Studio bar", sel: "[data-studio-bar]" },
  { name: "Side tabs", sel: "[data-side-tabs]" },
  { name: "Side panel", sel: "[data-side-panel]:not([hidden])" },
  { name: "Panel inside", sel: "[data-look-panel], [data-motion-panel], [data-pages-panel], [data-format-panel], [data-pictures-panel], [data-part-panel], [data-site-panel]" },
  { name: "Board", sel: "[data-studio-pane]" },
  { name: "Page window", sel: "[data-page-window]" },
  { name: "Shelf band", sel: "[data-studio-band]" },
  { name: "Mark up bar", sel: "[data-markup-bar]" },
  { name: "Agents (chat)", sel: "[data-agents-tabs], [data-agents-panel], [data-agents-dock]" },
  { name: "Tweets console", sel: "[data-tweet-console][data-open='1']" },
  { name: "Keys panel", sel: "[data-keys-panel][data-open='1']" },
  { name: "Builds list", sel: "[data-builds-list]" },
  { name: "New build row", sel: "[data-start-row]" },
  { name: "Repos", sel: "[data-builds-repos]" },
];

const area = (b) => Math.max(0, b.w) * Math.max(0, b.h);
function overlap(a, b) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? (w * h) / Math.min(area(a), area(b)) : 0;
}

/**
 * Proposals for one screen: the named sections found (MEASURED), then the largest
 * other hooked parts on screen that do not mostly sit inside one already kept (GUESSED).
 */
export function proposeSections(found, parts, viewport, max = 10) {
  const vp = { x: 0, y: 0, w: viewport.width, h: viewport.height };
  const onScreen = (b) => b && overlap(b, vp) > 0.25;
  const kept = found.filter((s) => onScreen(s.box)).map((s) => ({ ...s, sure: "MEASURED", why: `hook ${s.sel}` }));
  const big = parts
    .filter((p) => onScreen(p.box) && area(p.box) >= 0.015 * area(vp) && area(p.box) <= 0.9 * area(vp))
    .sort((a, b) => area(b.box) - area(a.box));
  for (const p of big) {
    if (kept.length >= max) break;
    if (kept.some((k) => overlap(k.box, p.box) > 0.7)) continue;
    kept.push({ name: p.name, box: p.box, sure: "GUESSED", why: `largest hooked part ${p.attrs[0]?.name ?? "?"}`, part: p.id });
  }
  return kept;
}

/* ---- the console mod (source only) ---- */

/** J's names for the console's parts and the code that draws each. */
export const CONSOLE_PARTS = [
  { name: "Bar: Private switch", anchor: /key="privacy"/ },
  { name: "Bar: Words off switch", anchor: /key="words"/ },
  { name: "Bar: Send to coordinator", anchor: /key="send-presses"/ },
  { name: "Bar: Merges", anchor: /barBtn\('merges'/ },
  { name: "Bar: Rounds", anchor: /barBtn\('rounds'/ },
  { name: "Bar: New lane (start)", anchor: /barBtn\('start'/ },
  { name: "Bar: Trash", anchor: /toolButton\('trash'/ },
  { name: "Bar: Scan", anchor: /toolButton\('scan'/ },
  { name: "Bar: Files", anchor: /toolButton\('files'/ },
  { name: "Bar: Tools", anchor: /toolButton\('tools'/ },
  { name: "Bar: Merges waiting", anchor: /toolButton\('waiting'/ },
  { name: "Bar: Loose", anchor: /barBtn\('loose'/ },
  { name: "Coordinator column", anchor: /DRAW A, G to N/ },
  { name: "Column head (C<n>, turn N of 5, New coordinator)", anchor: /DRAW B, D/ },
  { name: "Chat pane", anchor: /VEIL Q-V/ },
  { name: "Chat pane head row", anchor: /DRAW2 2, 5, 6/ },
  { name: "Merge card (column foot)", anchor: /G, M: a merge is its own card/ },
  { name: "Question page (open question)", anchor: /v9 \(J 2026-11-10: "I need to be able to see the entire question/ },
  { name: "Picture round (in a panel)", anchor: /one open picture round inside its panel/ },
  { name: "Picture round slide", anchor: /I: a picture round is a slide over the whole pane/ },
  { name: "Opened picture option (Choose this, Tweak)", anchor: /the opened picture option/ },
  { name: "Iterations view", anchor: /the Iterations view: every round/ },
  { name: "Tool bar and drawers", anchor: /the tool bar and its drawers/ },
  { name: "Lantern tile (Blender bridge cube)", anchor: /the Lantern tile/ },
  { name: "Page arrows (Prev / Next)", anchor: /key="page-prev"/ },
  { name: "New coordinator form", anchor: /The New coordinator form/ },
  { name: "Running now strip", anchor: /^\/\/ "Running now"/, file: "hooks/running.tsx" },
  { name: "Blender panel", anchor: /^\/\/ Pick a pass from LanternLive/, file: "hooks/blender.tsx" },
  { name: "Privacy rules (Private hides)", anchor: /export function (isPrivate|scrub)/, file: "hooks/privacy.ts" },
];

/** Banners (`// ---- words`) in a console file: the sections its author named, by line. */
export function bannersOf(text) {
  const out = [];
  text.split(/\r?\n/).forEach((l, i) => {
    const m = /^\s*\/\/\s*-{3,}\s*(.+?)\s*-*\s*$/.exec(l);
    if (m && m[1].length > 2) out.push({ line: i + 1, title: m[1].slice(0, 140) });
  });
  return out;
}

/** The console mod mapped from source: J-named parts (MEASURED where the anchor is found) plus every banner. */
export function mapConsole(dir) {
  if (!dir || !existsSync(join(dir, "hooks"))) return { dir: dir ?? null, found: false, parts: [], banners: [] };
  const files = readdirSync(join(dir, "hooks")).filter((f) => /\.(tsx?|mjs)$/.test(f)).map((f) => `hooks/${f}`);
  const text = Object.fromEntries(files.map((f) => [f, readFileSync(join(dir, f), "utf8").split(/\r?\n/)]));
  const parts = CONSOLE_PARTS.map(({ name, anchor, file }) => {
    for (const f of file ? [file] : files) {
      const i = (text[f] ?? []).findIndex((l) => anchor.test(l));
      if (i >= 0) return { name, sure: "MEASURED", how: `anchor ${anchor.source}`, files: [{ file: `mods/polio-console/${f}`, line: i + 1 }] };
    }
    return { name, sure: "GUESSED", how: "anchor not found", files: [{ file: `mods/polio-console/${file ?? "hooks/register.tsx"}`, line: null }] };
  });
  const banners = files.flatMap((f) => bannersOf(text[f].join("\n")).map((b) => ({ file: `mods/polio-console/${f}`, ...b })));
  return { dir, found: true, files: files.map((f) => `mods/polio-console/${f}`), parts, banners };
}

/* ---- the live Builder ---- */

/** Screens to read. A step is done on the page before reading it. */
export const SCREENS = [
  { id: "builds", name: "Builds (home)", path: "/" },
  { id: "builder", name: "Builder", path: "/builder" },
  { id: "side-tab:*", name: "Builder, side tab", path: "/builder", each: "[data-side-tab]" },
  { id: "markup", name: "Builder, Mark up on", path: "/builder", click: "[data-markup-button]" },
  { id: "agents", name: "Builder, Agents open", path: "/builder", click: "[data-agents-button]" },
  { id: "models", name: "Models", path: "/models" },
];

/* Runs in the page: every visible element with a naming data-* attribute. */
function readParts(noiseSource) {
  const noise = new RegExp(noiseSource);
  const vis = (el, r) => r.width >= 4 && r.height >= 4 && getComputedStyle(el).visibility !== "hidden" && getComputedStyle(el).display !== "none";
  const out = [];
  const seen = new Map();
  let n = 0;
  for (const el of document.querySelectorAll("body *")) {
    const attrs = [...el.attributes].filter((a) => a.name.startsWith("data-") && !noise.test(a.name)).map((a) => ({ name: a.name, value: a.value.slice(0, 60) }));
    if (!attrs.length) continue;
    const r = el.getBoundingClientRect();
    if (!vis(el, r)) continue;
    const key = attrs[0].name + "=" + attrs[0].value;
    const k = (seen.get(key) ?? 0) + 1;
    seen.set(key, k);
    if (k > 8) continue; // a list of 40 rows: the first few say enough
    let p = el.parentElement, parentAttr = null;
    while (p && !parentAttr) { const a = [...p.attributes].find((x) => x.name.startsWith("data-") && !noise.test(x.name)); if (a) parentAttr = a.name; p = p.parentElement; }
    const text = (el.innerText || el.getAttribute("aria-label") || el.getAttribute("title") || "").replace(/\s+/g, " ").trim();
    const label = (el.getAttribute("aria-label") || el.getAttribute("title") || (el.children.length === 0 ? text : "")).slice(0, 80);
    const name = attrs[0].name.replace(/^data-/, "").replace(/-/g, " ") + (attrs[0].value && attrs[0].value.length < 30 && !/^(true|false|\d+)$/.test(attrs[0].value) ? `: ${attrs[0].value}` : "");
    out.push({ id: `p${++n}`, name, tag: el.tagName.toLowerCase(), attrs, parentAttr, box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, text: text.slice(0, 120), label });
  }
  return out;
}

function readNamed(named) {
  return named.flatMap(({ name, sel, union }) => {
    const els = [...document.querySelectorAll(sel)].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4; });
    if (!els.length) return [];
    const rs = (union ? els : [els[0]]).map((e) => e.getBoundingClientRect());
    const x = Math.min(...rs.map((r) => r.x)), y = Math.min(...rs.map((r) => r.y));
    const box = { x: Math.round(x), y: Math.round(y), w: Math.round(Math.max(...rs.map((r) => r.right)) - x), h: Math.round(Math.max(...rs.map((r) => r.bottom)) - y) };
    const hook = [...els[0].attributes].map((a) => a.name).find((n) => n.startsWith("data-") && sel.includes(`[${n}`)) ?? null;
    return [{ name, sel, hook, box }];
  });
}

async function readScreen(page, index, viewport, screen) {
  const parts = await page.evaluate(readParts, NOISE_ATTRS.source);
  const named = await page.evaluate(readNamed, NAMED_SECTIONS.map(({ name, sel, union }) => ({ name, sel, union: !!union })));
  for (const p of parts) Object.assign(p, { boxSure: "MEASURED" }, locate(index, p));
  for (const s of named) {
    const attr = s.hook ?? /\[(data-[a-z0-9-]+)/.exec(s.sel)?.[1];
    const hits = attr ? findAttr(index, attr).filter((h) => h.score > 0).slice(0, 2) : [];
    s.files = hits.map(({ file, line }) => ({ file, line }));
    s.fileSure = hits.length ? "MEASURED" : "GUESSED";
  }
  const sections = proposeSections(named, parts, viewport);
  for (const s of sections) if (!s.files) s.files = parts.find((p) => p.id === s.part)?.files ?? [];
  return { ...screen, url: page.url(), viewport, parts, sections };
}

export async function mapLive(base, index, viewport = { width: 1600, height: 1000 }) {
  const { createRequire } = await import("node:module");
  const req = createRequire(join(ROOT, "package.json"));
  const { chromium } = req("playwright-core");
  const browser = await chromium.launch({ headless: true });
  const screens = [];
  try {
    const page = await browser.newPage({ viewport });
    const open = async (path) => {
      await page.goto(base.replace(/\/$/, "") + path, { waitUntil: "load", timeout: 60_000 }).catch(() => {});
      await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(1500);
    };
    for (const s of SCREENS) {
      try {
        if (s.each) {
          await open(s.path);
          const attr = /\[(data-[a-z0-9-]+)\]/.exec(s.each)[1];
          const values = await page.$$eval(s.each, (els, a) => els.map((e) => e.getAttribute(a) ?? ""), attr);
          for (const v of values) {
            await page.click(`[${attr}="${v}"]`).catch(() => {});
            await page.waitForTimeout(700);
            const word = await page.$eval(`[${attr}="${v}"]`, (e) => e.innerText.trim()).catch(() => v);
            screens.push(await readScreen(page, index, viewport, { id: s.id.replace("*", v), name: `${s.name}: ${word}`, path: s.path, step: `press ${attr}="${v}"` }));
          }
          continue;
        }
        await open(s.path);
        if (s.click) {
          const ok = await page.click(s.click, { timeout: 5000 }).then(() => true, () => false);
          if (!ok) { screens.push({ id: s.id, name: s.name, path: s.path, missing: `nothing to press at ${s.click}` }); continue; }
          await page.waitForTimeout(1200);
        }
        if (/404|not found/i.test(await page.title())) { screens.push({ id: s.id, name: s.name, path: s.path, missing: "page not found" }); continue; }
        screens.push(await readScreen(page, index, viewport, { id: s.id, name: s.name, path: s.path, step: s.click ? `press ${s.click}` : undefined }));
      } catch (e) {
        screens.push({ id: s.id, name: s.name, path: s.path, missing: String(e?.message ?? e).slice(0, 200) });
      }
    }
  } finally {
    await browser.close();
  }
  return screens;
}

/* ---- run ---- */

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
}

export function summarise(screens) {
  const parts = screens.flatMap((s) => s.parts ?? []);
  return {
    screens: screens.length,
    parts: parts.length,
    partsMeasured: parts.filter((p) => p.sure === "MEASURED").length,
    partsGuessed: parts.filter((p) => p.sure === "GUESSED" && p.files.length).length,
    partsNoFile: parts.filter((p) => !p.files.length).length,
  };
}

async function main() {
  const base = arg("url", "https://polio-two.vercel.app");
  const out = resolve(arg("out", join(ROOT, "handovers", "interface-map.json")));
  const consoleDir = resolve(arg("console", join(ROOT, "..", "mods", "polio-console")));
  const viewport = { width: Number(arg("width", 1600)), height: Number(arg("height", 1000)) };
  const index = indexSource(join(ROOT, "src"));
  const live = process.argv.includes("--no-live") ? [] : await mapLive(base, index, viewport);
  let commit = null;
  if (live.length) commit = await fetch(base.replace(/\/$/, "") + "/api/version").then((r) => r.json()).then((j) => j.commit ?? j.sha ?? null, () => null);
  const consoleMap = mapConsole(existsSync(consoleDir) ? consoleDir : null);
  const map = {
    about: "Each named part of the Builder's screens and of the Polio console mod, with its box, words and the source file(s) that draw it. sure: MEASURED (own data-* hook found in that file; box read live) or GUESSED (by its words or its parent's hook). Made by scripts/interface-map.mjs; read-only.",
    made: new Date().toISOString(),
    builder: { url: base, commit, summary: summarise(live), screens: live },
    console: consoleMap,
  };
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(map, null, 1) + "\n");
  const s = map.builder.summary;
  console.log(`interface map: ${s.screens} screens, ${s.parts} parts (${s.partsMeasured} file MEASURED, ${s.partsGuessed} GUESSED, ${s.partsNoFile} no file); console ${consoleMap.found ? `${consoleMap.parts.filter((p) => p.sure === "MEASURED").length}/${consoleMap.parts.length} parts, ${consoleMap.banners.length} banners` : "not found"} → ${relative(process.cwd(), out)}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
