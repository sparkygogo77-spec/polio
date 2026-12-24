#!/usr/bin/env node
/**
 * 🧱 SANDROUNDS over the sandbox's placed buttons: while any of Rounds is out (a round, a picture, the icon grid, the
 * unfolded bar) the buttons stay under it, and a menu, a pick or a drag stays over it. The rule and the heights are read
 * out of the source and pressed on a small page in a real browser. No server.
 *
 *   node tests/sandrounds-over-badges.mjs
 */
import { existsSync, readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const read = (p) => readFileSync(new URL(`../src/features/${p}`, import.meta.url), "utf8");
const floats = read("models/float/FloatModels.tsx"), sand = read("hub/sandui/SandUi.tsx"), round = read("sandrounds/RoundUi.tsx"), board = read("sandrounds/Board.tsx");
const pull = (src, re) => { const m = src.match(re); if (!m) throw new Error(`Not in the source any more: ${re}`); return m[1]; };
const css = new Function(`${pull(floats, /(const ROUNDS_OPEN = .*)/)}\n${pull(floats, /(const ROUNDS_OVER_BADGES_CSS = .*)/)}\nreturn ROUNDS_OVER_BADGES_CSS;`)();
const Z = {
  sand: pull(sand, /data-sandui="" style=\{\{[^}]*zIndex: (\d+)/),
  docked: pull(sand, /zIndex: b\.docked \? (\d+)/),
  folder: pull(sand, /data-sandui-edit-folder="" aria-expanded=\{false\}[^\n]*?zIndex: (\d+)/),
  drag: pull(sand, /data-sandui-drag=[^\n]*?zIndex: (\d+)/),
  menu: pull(sand, /data-sandui-placed-menu=\{id\}[\s\S]{0,700}?zIndex: (\d+)/),
  round: pull(round, /data-sandrounds="" data-round=\{open \?\? ""\}[^\n]*?zIndex: (\d+)/),
  bar: pull(round, /data-sandrounds-bar=""[\s\S]{0,300}?zIndex:(\d+)/),
  picture: pull(board, /data-sandrounds-picture=[^\n]*?zIndex: (\d+)/),
  icons: pull(board, /data-sandrounds-icons=[^\n]*?zIndex: (\d+)/),
};

const at = (z) => `style="position:absolute;left:0;top:0;width:100px;height:100px;pointer-events:auto;${z == null ? "" : `z-index:${z}`}"`;
const bar = (expanded, hidden = false) => `<div data-sandrounds-bar="" ${hidden ? 'hidden style="display:none"' : `${at(Z.bar)} data-r`}><span><button aria-expanded="${expanded}"></button></span></div>`;
const card = `<div data-r ${at()}></div>`, picture = `<div data-r data-sandrounds-picture="A" ${at(Z.picture)}></div>`;
/* [name, data-round, what Rounds draws, is it out] */
const ROUNDS = [
  ["bar unfolded", "", bar(true), true],
  ["icon grid, bar folded", "", bar(false) + `<div data-r data-sandrounds-icons="3" ${at(Z.icons)}></div>`, true],
  ["round open, bar folded", "r1", bar(false) + card, true],
  ["round open, bar hidden", "r1", bar(false, true) + card, true],
  ["picture, bar folded", "", bar(false) + picture, true],
  ["picture, bar hidden", "", bar(false, true) + picture, true],
  ["nothing out, bar folded", "", bar(false), false],
  ["nothing out, bar hidden", "", bar(true, true), false],
];
const OVER = {
  "no menu": "",
  "right-click shade": `<div data-o data-sandui-menu-shade="" ${at()}></div>`,
  "button menu": `<div data-o data-sandui-placed-menu="a" ${at(Z.menu)}></div>`,
  pick: `<div data-o data-sandui-picking="" ${at()}></div>`,
  drag: `<div data-o data-sandui-drag="a" ${at(Z.drag)}></div>`,
};

let bad = 0;
const check = (name, ok, detail = "") => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${name}${ok ? "" : ` - ${detail}`}`); };
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch(existsSync(AT) ? { executablePath: AT } : {});
try {
  const page = await browser.newPage();
  for (const [name, id, drawn, out] of ROUNDS) for (const [over, html] of Object.entries(OVER)) {
    await page.setContent(`<style>${css}</style><div data-float-model="m" style="position:absolute;z-index:1;width:300px;height:300px">
      <div data-sandui="" style="position:absolute;inset:0;pointer-events:none;z-index:${Z.sand}">
        <div><button data-b data-sandui-placed="a" ${at(Z.docked)}></button><span data-b ${at(6)}></span></div>
        <button data-b data-sandui-edit-folder="" ${at(Z.folder)}></button>${html}</div>
      <div data-sandrounds="" data-round="${id}" style="position:absolute;inset:0;pointer-events:none;z-index:${Z.round}">${drawn}</div></div>`);
    const { stack, layer } = await page.evaluate(() => ({
      stack: document.elementsFromPoint(60, 60).map((e) => (e.matches("[data-b]") ? "button" : e.matches("[data-o]") ? "over" : e.matches("[data-r]") ? "rounds" : "")).filter(Boolean),
      layer: getComputedStyle(document.querySelector("[data-sandui]")).zIndex,
    }));
    const said = `layer ${layer}, top first: ${stack.join(" > ")}`;
    if (!out) { check(`${name}, ${over}: the sandbox keeps its own layer`, layer === Z.sand, said); continue; }
    const under = stack.lastIndexOf("rounds") < stack.indexOf("button") && stack.filter((x) => x === "button").length === 3 && stack.includes("rounds");
    check(`${name}, ${over}: buttons under Rounds${html ? ", it on top" : ""}`, layer === "auto" && under && stack[0] === (html ? "over" : "rounds"), said);
  }
} finally { await browser.close(); }
console.log(bad ? `\n${bad} failed` : "\nAll passed");
process.exit(bad ? 1 : 0);
