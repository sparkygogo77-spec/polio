#!/usr/bin/env node
/**
 * BRINGING A SITE IN, AND IN AGAIN: faults found by the site bug hunt.
 *
 *   · Imported parts are numbered by their place on the page, so one new part
 *     shifts every number after it. The merge that keeps the owner's changes
 *     mixed old and new numbers: two parts with one id, a part the owner added
 *     dropped, and "follows" pointing at the wrong part.
 *   · Words the owner cleared came back with no `content` at all.
 *   · A stray % in an address (50%-off.png) stopped a whole import.
 *   · A Mac's zip carries hidden copies (__MACOSX/._about.html), read as pages.
 *   · An unquoted src or href (minified HTML) was never fetched.
 *   · AGENTS.md and CLAUDE.md are written over only when GitHub says they are not there.
 *
 *   node --experimental-strip-types tests/sitehunt-import.mjs
 */
import { readFileSync } from "node:fs";
import * as reimport from "../src/features/studio/bring-in/reimport.ts";
import { readRepo, referenced } from "../src/features/studio/bring-in/repoImport.ts";
import * as zip from "../src/features/studio/bring-in/zipImport.ts";

const { fingerprint, keepOwnerEdits } = reimport;
let bad = 0;
const check = (name, run) => {
  let ok = false, why = "";
  try { const got = run(); ok = got === true; if (!ok) why = JSON.stringify(got); } catch (e) { why = `threw: ${e.message}`; }
  if (!ok) bad++;
  console.log(`${ok ? "  ok  " : " FAIL "} ${name}${ok ? "" : ` — ${why}`}`);
};

/* A page as the importer numbers it: n_home_text_<place>. */
const page = (hooks, follows = {}) => ({
  nodes: hooks.map((h, i) => ({
    id: `n_home_text_${i + 1}`, pageId: "page_home", content: `words of ${h}`, x: 0, y: i * 20,
    from: { selector: `body > p:nth-of-type(${i + 1})` }, hooks: { "data-hook": h },
    ...(follows[h] ? { follows: { id: `n_home_text_${hooks.indexOf(follows[h]) + 1}`, gap: 4 } } : {}),
  })),
});
const idOf = (d, hook) => d.nodes.find((n) => n.hooks?.["data-hook"] === hook)?.id;
const unique = (d) => new Set(d.nodes.map((n) => n.id)).size === d.nodes.length;
const clone = (x) => JSON.parse(JSON.stringify(x));

const first = page(["a", "b", "c"], { c: "b" });
const second = page(["new", "a", "b", "c"], { c: "b" });

check("a new part at the top leaves every part with an id of its own", () => {
  const { doc } = keepOwnerEdits(clone(first), fingerprint(first), clone(second));
  return (unique(doc) && doc.nodes.length === 4) || doc.nodes.map((n) => n.id);
});
check("a part that follows another still follows the same one", () => {
  const { doc } = keepOwnerEdits(clone(first), fingerprint(first), clone(second));
  const c = doc.nodes.find((n) => n.hooks["data-hook"] === "c");
  return c.follows.id === idOf(doc, "b") || { follows: c.follows.id, b: idOf(doc, "b") };
});
check("a part the owner added survives a new part that wants its id", () => {
  const board = clone(first);
  board.nodes.push({ id: "n_home_text_4", pageId: "page_home", content: "mine", x: 0, y: 90 });
  /* The new page's fourth part is new to the board, and is numbered 4 too. */
  const { doc } = keepOwnerEdits(board, fingerprint(first), page(["a", "b", "c", "fresh"]));
  return (unique(doc) && doc.nodes.some((n) => n.content === "mine") && doc.nodes.some((n) => n.content === "words of fresh")) || doc.nodes.map((n) => [n.id, n.content]);
});
check("the renumbering is not taken for an owner's change the next time", () => {
  const one = keepOwnerEdits(clone(first), fingerprint(first), clone(second));
  const { kept } = keepOwnerEdits(clone(one.doc), fingerprint(one.next ?? second), clone(second));
  return kept.edited.length === 0 || kept.edited;
});
check("words the owner cleared stay cleared, as empty words", () => {
  const board = clone(first);
  board.nodes[0].content = "";
  const { doc } = keepOwnerEdits(board, fingerprint(first), clone(first));
  return doc.nodes[0].content === "" || { content: String(doc.nodes[0].content) };
});
check("both imports record the board with the ids it ended up with", () => {
  const src = readFileSync(new URL("../src/features/studio/bring-in/fromasite/FromASite.tsx", import.meta.url), "utf8");
  return (src.match(/record = fingerprint\(next, /g) ?? []).length === 2;
});

check("a stray % in a page's address does not stop the import", () => {
  const got = referenced('<img src="img/50%-off.png"><img src="img/logo.svg">', "index.html", new Set(["img/50%-off.png", "img/logo.svg"]));
  return JSON.stringify(got) === JSON.stringify(["img/50%-off.png", "img/logo.svg"]) || got;
});
check("a stray % typed in a repository address is not a crash", () => readRepo("https://github.com/a/b/tree/50%/x")?.ref === "50%");
check("unquoted src and href are followed", () => {
  const got = referenced("<link rel=stylesheet href=../css/a.css><img src=../img/b.png>", "web/index.html", new Set(["css/a.css", "img/b.png"]));
  return got.length === 2 || got;
});
check("a file whose name holds a % is found from its address", () => zip.fileFor("img/50%25%20off.png", new Set(["img/50% off.png"]), "") === "img/50% off.png");
check("the zip route leaves the decoding to fileFor", () => !/fileFor\(decodeURIComponent/.test(readFileSync(new URL("../src/app/api/studio/zip/route.ts", import.meta.url), "utf8")));
check("a Mac's hidden copies are not files of the site", () =>
  typeof zip.macJunk === "function" && zip.macJunk("__MACOSX/._about.html") && zip.macJunk("site/._index.html") && zip.macJunk("site/.DS_Store") && !zip.macJunk("site/index.html") && !zip.macJunk("site/._x/index.html"));

console.log(bad ? `\n${bad} failed` : "\nall good");
process.exit(bad ? 1 : 0);
