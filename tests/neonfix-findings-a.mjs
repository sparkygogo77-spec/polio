#!/usr/bin/env node
/**
 * ♊ NEONFIX, findings A: the code-audit findings that held, each with one check that fails on the code as it was.
 * No server, no browser: `folders.ts` is plain data and is loaded as the other checks load it (`tests/cpanel-files3.mjs`);
 * the rest are React or store files, so each is a narrow read of the fixed lines.
 *
 *   1. builds/store.ts        New site runs on one line others wait for; the callers that navigate await it
 *   2. builds/thumbs.tsx      one IndexedDB connection, forgotten when it fails or closes
 *   3. QuestionInChat.tsx     (through SendRound) the picks stay when the answer was not taken
 *   4. RenameLabel.tsx        Escape (or Enter's own save) stops the blur that follows from saving
 *   5. files/data.ts          a model's picture: the request stops with its tile, no blob URL is left, 202 is bounded
 *   6. files/data.ts          the model list gives up on a silent Helper, and a forced read starts over
 *   7. files/folders.ts       several numbered saves of one model open the newest
 *   9. graphs/GraphsPage.tsx  the Usage stage is fitted on change, not on every frame
 *   (8, UsageStrip's colour in a <style>: not a bug, `colourFor` only ever answers a colour of its own; checked here too.)
 *
 *   node tests/neonfix-findings-a.mjs
 *
 * Covers: src/features/builds/store.ts, src/features/builds/thumbs.tsx, src/features/builds/StartRow.tsx,
 * src/features/builds/index.ts, src/features/agents/coordpanel/QuestionInChat.tsx,
 * src/features/agents/coordpanel/RenameLabel.tsx, src/features/agents/coordpanel/files/data.ts,
 * src/features/agents/coordpanel/files/folders.ts, src/features/agents/graphs/GraphsPage.tsx,
 * src/core/lib/fitStage.ts, src/features/verdict/roundSend.ts
 */
import { readFileSync } from "node:fs";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${ok === true || !detail ? "" : ` — ${detail}`}`); };
const src = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");
/** The text from `from` up to (not including) the next `to`. */
const part = (text, from, to) => { const a = text.indexOf(from); if (a < 0) return ""; const b = text.indexOf(to, a + from.length); return text.slice(a, b < 0 ? undefined : b); };

/* 1 */
{
  const store = src("features/builds/store.ts");
  const create = part(store, "      create: (name, opts) => {", "      open: async (id) => {");
  check("1. New site's save and swap run on one line, and the id still comes back at once",
    /making\.then\(\(\) => get\(\)\.save\(\)\)/.test(create) && /making = made\.catch\(/.test(create) && /return id;/.test(create) && !/void get\(\)\.save\(\)\.then/.test(create), create.slice(0, 200));
  check("1. …open and remove wait for a New site still on its way",
    /open: async \(id\) => \{\s*await making;/.test(store) && /remove: async \(id\) => \{\s*await making;/.test(store));
  check("1. …and both callers that navigate await it first",
    /create\(\);\s*void siteMade\(\)\.then\(\(\) => ctx\.navigate\(then\)\)/.test(src("features/builds/StartRow.tsx"))
    && /create\(\);[\s\S]{0,200}await siteMade\(\);[\s\S]{0,300}ctx\.navigate\("\/builder"\)/.test(src("features/builds/index.ts")));
}

/* 2 */
{
  const thumbs = src("features/builds/thumbs.tsx");
  check("2. card pictures share one IndexedDB connection, forgotten on error, close and versionchange",
    (thumbs.match(/indexedDB\.open\(/g) ?? []).length === 1 && /if \(opened\) return opened;/.test(thumbs)
    && /req\.onerror = \(\) => \{ forget\(\);/.test(thumbs) && /db\.onclose = forget;/.test(thumbs) && /db\.onversionchange = \(\) => \{ forget\(\); db\.close\(\); \};/.test(thumbs));
}

/* 3 */
{
  /* 🎚 RATESEND: the card's picks are drafts now and SendRound sends them, so this sends some and looks at what is left. */
  const card = src("features/agents/coordpanel/QuestionInChat.tsx");
  check("3. the card sends through SendRound, with its own answer road, and clears nothing itself",
    /<SendRound \{\.\.\.sendOf\(s, onChoose\)\} \/>/.test(card) && !/clearPicks|clearDrafts/.test(card));
  await import("./lib/ts-resolve.mjs");
  const live = globalThis.fetch;
  globalThis.fetch = async () => new Response('{"ok":true}', { headers: { "content-type": "application/json" } });
  try {
    const { sendRound } = await import("../src/features/verdict/roundSend.ts"), { setDraft, useDrafts } = await import("../src/features/verdict/drafts.ts");
    const { rowsOf } = await import("../src/features/verdict/draftRules.ts");
    const left = () => rowsOf(useDrafts.getState().all, "nf3").map((r) => r.option).sort().join();
    let asked = "";
    setDraft("nf3", "a", { pick: true }); setDraft("nf3", "b", { pick: true });
    const no = await sendRound({ id: "nf3", onPicks: async (p) => { asked = Object.values(p).flat().sort().join(); return "Not saved: the Helper isn't running on this PC."; } });
    check("3. the picks stay when the answer was not taken", asked === "a,b" && /^Not/.test(no) && left() === "a,b", JSON.stringify([asked, no, left()]));
    const yes = await sendRound({ id: "nf3", onPicks: async () => "" });
    check("3. …and are cleared once it was", !/^Not/.test(yes) && left() === "", JSON.stringify([yes, left()]));
  } finally { globalThis.fetch = live; }
}

/* 4 */
{
  const label = src("features/agents/coordpanel/RenameLabel.tsx");
  check("4. Escape marks the box as left, and a save after that does nothing",
    /const save = async \(\) => \{\s*if \(left\.current\) return;\s*left\.current = true;/.test(label)
    && /e\.key === "Escape"\) \{ e\.preventDefault\(\); left\.current = true;/.test(label)
    && /left\.current = false; setText\(shown\); setSays\(""\); setEditing\(true\)/.test(label));
}

/* 5, 6 */
{
  const data = src("features/agents/coordpanel/files/data.ts");
  const preview = part(data, "export function usePreview(", "\n}\n");
  check("5. a model's picture: the request stops with its tile, and no blob URL is made for a tile that went",
    /signal: stop\.signal/.test(preview) && /gone = true; stop\.abort\(\);/.test(preview)
    && /const blob = await r\.blob\(\);\s*if \(gone\) return;\s*made = URL\.createObjectURL\(blob\);/.test(preview)
    && /catch \{[\s\S]*?if \(gone\) return;[\s\S]*?usePreviewsOld\.setState\(\{ old: true \}\)/.test(preview));
  check("5. …and a picture still being drawn is asked for a bounded number of times, each wait longer",
    /if \(tries < PREVIEW_TRIES\) t = window\.setTimeout\(ask, previewWait\(tries\+\+\)\)/.test(preview) && !/setTimeout\(ask, 3000\)/.test(preview));
  /* The wait itself, run as written (one plain line of arithmetic). */
  const waitSrc = /export const previewWait = \(n: number\): number => ([^;]+);/.exec(data)?.[1] ?? "";
  const wait = waitSrc ? new Function("n", `return ${waitSrc};`) : null;
  const tries = Number(/export const PREVIEW_TRIES = (\d+);/.exec(data)?.[1] ?? NaN);
  check("5. …3 s first, never shorter than the last, 30 s at most",
    !!wait && wait(0) === 3000 && wait(1) > wait(0) && wait(50) === 30_000 && Array.from({ length: 30 }, (_, i) => wait(i + 1) >= wait(i)).every(Boolean) && tries > 0 && tries <= 60, `${waitSrc} · ${tries}`);

  const read = part(data, "export async function readModelList(", "\nexport function useModelFolders(");
  check("6. the model list: a forced read starts over while one is reading",
    /if \(!force && \(s\.state === "reading" \|\| /.test(read) && !/if \(s\.state === "reading" \|\|/.test(read) && /reading\?\.abort\(\);/.test(read));
  check("6. …every read gives up after a while (the list and /health), and only the newest one writes the state",
    /setTimeout\(\(\) => mine\.abort\(\), refresh \? MODELS_REFRESH_MS : MODELS_READ_MS\)/.test(read) && /signal: mine\.signal/.test(read)
    && /\/health`, \{ cache: "no-store", signal: health\.signal \}/.test(read) && (read.match(/if \(!newest\(\)\) return;/g) ?? []).length >= 4
    && /finally \{\s*clearTimeout\(giveUp\);/.test(read));
}

/* 7: behaviour */
{
  const F = await import("../src/features/agents/coordpanel/files/folders.ts");
  const f = (name, ext, at, size = 1) => ({ name, path: `creatures/crab/${name}.${ext}`, ext, size, at });
  const one = F.onePerModel([f("1367_crab", "blend", 100), f("1368_crab", "blend", 300), f("1366_crab", "blend", 50)]);
  check("7. three numbered saves of one model are one tile that opens the newest save",
    one.length === 1 && one[0].path === "creatures/crab/1368_crab.blend" && one[0].blendPath === "creatures/crab/1368_crab.blend" && one[0].at === 300 && !one[0].both, JSON.stringify(one));
  const two = F.onePerModel([f("crab", "glb", 10), f("1367_crab", "blend", 100), f("1368_crab", "blend", 300), f("crab_old", "glb", 5)]);
  const crab = two.find((x) => x.name === "crab");
  check("7. …beside its .glb it still opens the .glb, and saves as the newest .blend",
    two.length === 2 && !!crab && crab.path === "creatures/crab/crab.glb" && crab.blendPath === "creatures/crab/1368_crab.blend" && crab.both && crab.at === 300, JSON.stringify(two));
  const tie = F.onePerModel([f("1_wall", "blend", 7), f("2_wall", "blend", 7)]);
  check("7. …saves of the same moment keep the first listed, as before", tie.length === 1 && tie[0].path === "creatures/crab/1_wall.blend", JSON.stringify(tie));
}

/* 8: not a bug, and why */
{
  const strip = src("features/usage/UsageStrip.tsx"), live = src("features/agents/livework/live.ts");
  const colourFor = part(live, "export function colourFor(", "\n}\n");
  check("8. (not a bug) the colour lit on a pane only ever comes from colourFor: a #rrggbb of the chat's, a named one, or the swarm's",
    /const colour = colourFor\(chat\.id, chat\.colour\);/.test(strip) && (strip.match(/lightPane\(/g) ?? []).length === 4
    && /lightPane\(chat\.id, colour\)/.test(strip) && (strip.match(/lightPane\(null, "", chat\.id\)/g) ?? []).length === 2
    && /if \(\/\^#\[0-9a-f\]\{6\}\$\/\.test\(o\)\) return o;\s*if \(NAMED\[o\]\) return NAMED\[o\];\s*return SWARM\[/.test(colourFor), colourFor);
}

/* 9 */
{
  /* ⚡ GROUNDWORK moved the fitting to fitStage, which the skill tree shares; the page starts it and lets it go. */
  const page = part(src("features/agents/graphs/GraphsPage.tsx"), "function GraphsStage(", "export function GraphsPage(");
  const stage = part(src("core/lib/fitStage.ts"), "export function fitStage(", "\n}\n");
  const fit = part(stage, "const fit = () => {", "\n  };");
  check("9. the Usage stage is fitted when its room changes, at most once a frame, never on every frame",
    /const unfit = fitStage\(box, 120\);/.test(page) && !/requestAnimationFrame/.test(page) && !!fit && !/requestAnimationFrame/.test(fit) && /const soon = \(\) => \{ if \(!raf\) raf = requestAnimationFrame\(fit\); \};/.test(stage)
    && /new ResizeObserver\(soon\)/.test(stage) && /addEventListener\("resize", soon\)/.test(stage) && /sizes\.observe\(pane\)/.test(stage), fit.slice(0, 300));
  check("9. …the same fit as before, and everything it listens to is let go when the page closes",
    /Math\.max\(least, Math\.round\(r\.height - below\)\)/.test(fit) && /getPropertyValue\("--console-h"\)/.test(fit)
    && /sizes\.disconnect\(\); changes\.disconnect\(\); window\.removeEventListener\("resize", soon\); window\.removeEventListener\("transitionend", soon\);/.test(stage)
    && /return \(\) => \{[^\n]* unfit\(\);/.test(page));
}

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
