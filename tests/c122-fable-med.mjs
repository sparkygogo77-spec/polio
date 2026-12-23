#!/usr/bin/env node
/**
 * C122 · Stage 3 (Fable 5.2 Medium): what both the Opus High pass and the Fable Low pass missed. Pure node, no server.
 *   node tests/c122-fable-med.mjs
 * Covers: helper/mcp/site.ts, helper/feeds/ideasLedger.ts, helper/feeds/notesRead.ts, helper/cli/ideas.mjs,
 *         src/features/models/engine/sun.ts, src/features/phone/home/light.ts, src/features/mobile/MobileBuilderView.tsx
 */
import "./lib/ts-resolve.mjs";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let bad = 0, n = 0;
const check = (name, ok, more = "") => { n++; if (!ok) bad++; console.log(`  ${ok ? "ok " : "FAIL"} ${name}${ok || !more ? "" : `\n       ${more}`}`); };
const src = (p) => readFileSync(join(ROOT, p), "utf8");

const L = await import("../helper/feeds/ideasLedger.ts");
const N = await import("../helper/feeds/notesRead.ts");
const S = await import("../helper/mcp/site.ts");

const A = "2026-12-22T05:00:00.000Z", B = "2026-12-23T05:36:08.760Z", C = "2026-12-23T19:12:56.478Z";
const presses = [
  { at: A, kind: "say", text: "make the sandbox faster" },
  { at: B, kind: "markup", note: "[picture 1]", edits: [{ n: 1, picture: "open/markup/2026-12-23/053608760-e1.webp" }] },
  { at: C, kind: "note", note: "look at https://polio-two.vercel.app/builder and C:\\Users\\Josh\\secret.txt and file:///C:/Users/Josh/x.png" },
];
const answers = N.answersOf({ notes: [{ n: 1, at: A, kind: "say", answer: "Queued. Study at http://127.0.0.1:3975/astra/study, saved to C:\\Users\\Josh\\out.md", done: false }] });

/* 1. A day the ledger cannot compare must never read as "nothing is lost". */
{
  let asked = 0;
  const ideas = (ask) => { asked++; return L.ideasOf(presses, answers, null, ask); };
  const call = (args) => S.handle({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "ideas.list", arguments: args } }, async () => ({}), ideas);
  const said = (r) => r?.result?.content?.map((c) => c.text ?? "").join(" ") ?? "";

  for (const since of ["last week", "Dec 19", "12/19/2026", "yesterday", 20261219]) {
    asked = 0;
    const r = await call({ since, state: "lost" });
    check(`1a. ideas.list refuses since=${JSON.stringify(since)} instead of answering "0 lost"`, r?.result?.isError === true && asked === 0 && /2026-12-19/.test(said(r)) && !/"lost":0/.test(said(r)), said(r).slice(0, 160));
  }
  const good = await call({ since: "2026-12-22", state: "lost" });
  check("1b. a real day still works", !good?.result?.isError && /"lost":2/.test(said(good)), said(good).slice(0, 160));
  const time = await call({ since: "2026-12-23T00:00:00.000Z" });
  check("1c. so does a whole time, as the notes write theirs", !time?.result?.isError && /"all":2/.test(said(time)), said(time).slice(0, 160));
  const none = await call({});
  check("1d. and no day at all gives every note", !none?.result?.isError && /"all":3/.test(said(none)));
  const st = await call({ state: "unanswered" });
  check("1e. a state that is not one is refused, not taken for \"all\"", st?.result?.isError === true, said(st).slice(0, 120));
  check("1f. state \"all\" is taken as all", !(await call({ state: "all" }))?.result?.isError);

  /* The ledger itself, asked by anything else, never hides every note for a `since` it cannot read. */
  const odd = L.ideasOf(presses, answers, null, { since: "last week" });
  check("1g. the ledger ignores a since it cannot compare (3 notes, not 0)", odd.counts.all === 3 && odd.counts.lost === 2, JSON.stringify(odd.counts));
  check("1h. the Helper's own ?since= reads only a day or a time", L.ideasAsk("/lanes/ideas?since=2026-12-19junk").since === undefined && L.ideasAsk("/lanes/ideas?since=2026-12-19").since === "2026-12-19");

  const cli = spawnSync(process.execPath, [join(ROOT, "helper/cli/ideas.mjs"), "all", "--since", "2026-12-19junk", "--handovers", ROOT], { encoding: "utf8" });
  check("1i. the command line refuses a day with something after it", cli.status === 1 && /Usage/.test(cli.stderr), `${cli.status} ${cli.stderr.slice(0, 120)}`);
}

/* 2. A web address is J's (or the coordinator's) own words: only a path on this PC is taken out. */
{
  const got = L.ideasOf(presses, answers, null, {});
  const c = got.ideas.find((i) => i.at === C), a = got.ideas.find((i) => i.at === A);
  check("2a. a note keeps its web address whole", !!c && c.words.includes("https://polio-two.vercel.app/builder"), c?.words);
  check("2b. a path on this PC is still taken out of a note (also as file:///)", !!c && !/Users|secret|x\.png/.test(c.words) && (c.words.match(/a file/g) ?? []).length === 2, c?.words);
  check("2c. an answer keeps its web address whole", !!a && a.answer.includes("http://127.0.0.1:3975/astra/study"), a?.answer);
  check("2d. a path on this PC is still taken out of an answer", !!a && !/Users|out\.md/.test(a.answer) && a.answer.includes("a file"), a?.answer);
  check("2e. ledWords: an address alone", N.ledWords("Live at https://polio-two.vercel.app now") === "Live at https://polio-two.vercel.app now", N.ledWords("Live at https://polio-two.vercel.app now"));
  check("2f. ledWords: a drive path at the start, and after a bracket", N.ledWords("C:/a/b.txt and (D:\\c\\d.png)") === "a file and (a file)", N.ledWords("C:/a/b.txt and (D:\\c\\d.png)"));
}

/* 3. A note that is only a picture says so. */
{
  const got = L.ideasOf(presses, answers, null, {});
  const b = got.ideas.find((i) => i.at === B);
  check("3. a picture with no words reads as one, with its picture", b?.words === "(a picture, no words)" && b?.picture === "open/markup/2026-12-23/053608760-e1.webp", JSON.stringify(b));
}

/* 4. A change of screen never lifts a view above its own most (the phone's lighter view). */
{
  const { Pace } = await import("../src/features/models/engine/sun.ts");
  const desk = new Pace(1);
  check("4a. the model view still goes up to 2 on a sharper screen, never past it", desk.limit(3) === true && desk.max === 2 && desk.ratio === 2);
  const phone = new Pace(1.5, 0.5); phone.cap = 1.5;
  check("4b. a view capped at 1.5 stays there when the screen says 2 or 3", phone.limit(2) === false && phone.limit(3) === false && phone.max === 1.5 && phone.ratio === 1.5);
  check("4c. and still comes down on a plainer screen", phone.limit(1) === true && phone.max === 1 && phone.ratio === 1 && phone.limit(3) === true && phone.max === 1.5);
  check("4d. the phone's view sets that cap", /stage\.pace\.cap\s*=\s*PHONE_SHARP/.test(src("src/features/phone/home/light.ts")));
}

/* 5. The phone's model viewer draws in the same step as it takes a new size (a new size empties a 3D canvas). */
{
  const s = src("src/features/mobile/MobileBuilderView.tsx");
  const m = /new ResizeObserver\(\(\) => \{([\s\S]*?)\n      \}\);/.exec(s)?.[1] ?? "";
  const size = m.indexOf("renderer.setSize("), draw = m.indexOf("renderer.render(scene, camera)");
  check("5. its size watcher draws after it sizes", size >= 0 && draw > size, m.slice(0, 200));
}

console.log(bad ? `\n${bad} of ${n} checks FAILED` : `\n${n} checks passed`);
process.exit(bad ? 1 : 0);
