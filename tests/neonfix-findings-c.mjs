#!/usr/bin/env node
/**
 * ♊ NEONFIX, FINDINGS C: ONE CHECK PER AUDIT FINDING THAT WAS FIXED (Mark up, Research, the board).
 *
 * Each check passes now and failed before its fix. Where the code is pure it is run (the link rule, the kept
 * list's write); the rest is read as source, narrowly, on the lines that were fixed.
 *
 *   node tests/neonfix-findings-c.mjs
 *
 * Covers: src/features/markup/boardEdits.ts, src/features/markup/MarkupLayer.tsx, src/features/markup/model/session.ts, src/features/markup/kept.ts, src/features/research/live.ts, src/features/research/FloatPaper.tsx, src/features/studio/board/DesktopCanvas.tsx, src/features/studio/board/press.ts, src/features/models/float/FloatModels.tsx
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = (p) => readFileSync(join(here, "..", "src", ...p.split("/")), "utf8");
const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok === true);
  console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail && ok !== true ? ` — ${detail}` : ""}`);
};
/** The text of one `const name = (` … up to the next line that starts a sibling at the same indent. */
const part = (text, from, to) => { const a = text.indexOf(from); const b = a < 0 ? -1 : text.indexOf(to, a + from.length); return a < 0 ? "" : text.slice(a, b < 0 ? undefined : b); };

/* ------------------------------------------------------------------ 1. Save changes folds only what it saved */
{
  const save = part(src("features/markup/boardEdits.ts"), "export async function saveBoardChanges", "\n}\n");
  check("1 boardEdits: Save changes takes away only the lines of the changes it saved",
    /if \(e\.board === "line" && \w+\.has\(e\.boardOf \?\? ""\)\) next = without\(next, e\.id\)/.test(save) && !/if \(e\.board === "line"\) next = without\(next, e\.id\)/.test(save));
}

/* ------------------------------------------------------------------ 2. Mark up's drags let go on unmount */
{
  const layer = src("features/markup/MarkupLayer.tsx");
  const grips = ["startDrag", "gripArea", "gripCreate", "gripFocus", "startLook"];
  const bodies = grips.map((g) => part(layer, `  const ${g} = (`, "\n  };\n"));
  const all = bodies.every((b) => /const off = dragListen\(mv, up\);/.test(b) && /\n\s+off\(\);/.test(b) && !/window\.addEventListener\("pointer/.test(b));
  const unmount = /React\.useEffect\(\(\) => \{ const offs = dragOffs\.current; return \(\) => \{ for \(const off of \[\.\.\.offs\]\) off\(\); \}; \}, \[\]\);/.test(layer);
  const listen = part(layer, "const dragListen = (", "\n  };\n");
  /* 🧮 EDITBATCH (12 Dec): the rows' drag is its own hook now, shared by the three edit lists; the same rule holds there. */
  const row = src("features/editbatch/useRowDrag.ts");
  check("2 useRowDrag: the rows' drag takes its listeners and its timer off when its list goes",
    /React\.useEffect\(\(\) => \(\) => stop\.current\?\.\(\), \[\]\);/.test(row) && /stop\.current = off;/.test(row) && /const off = \(\) => \{ window\.clearInterval\(timer\);/.test(row)
    && (row.match(/removeEventListener\("pointer(move|up|cancel)", (mv|up|cancel), true\)/g) ?? []).length === 3 && !/gripRow/.test(layer));
  check("2 MarkupLayer: all five drags listen through one kept cleanup, run on unmount",
    all && unmount && /dragOffs\.current\.add\(off\)/.test(listen) && /dragOffs\.current\.delete\(off\)/.test(listen) && (listen.match(/removeEventListener\("pointer(move|up|cancel)", (mv|up), true\)/g) ?? []).length === 3,
    `drags ${bodies.map((b, i) => `${grips[i]}:${/dragListen/.test(b)}`).join(" ")} unmount ${unmount}`);
}

/* ------------------------------------------------------------------ 3. A model's canvas reader is taken off again */
{
  const session = src("features/markup/model/session.ts");
  const set = part(session, "  setModel(info: ModelInfo) {", "\n  }\n");
  const dispose = part(session, "  dispose() {", "\n  }\n");
  const float = src("features/models/float/FloatModels.tsx");
  check("3 session: setModel keeps the reader's unregister, takes the old one off, and dispose calls it",
    /this\.unread\?\.\(\);\s*this\.unread = registerCanvasReader\(/.test(set) && !/\n\s+registerCanvasReader\(/.test(set) && /this\.unread\?\.\(\);/.test(dispose));
  check("3 FloatModels: a closed model disposes its mark-up before its stage", /\.mark\.dispose\(\);\s*live\.delete\(m\.id\);\s*stage\?\.dispose\(\);/.test(float));
  /* The readers' list itself: the function handed back does take the reader off (and only its own). */
  const shots = await import("../src/features/markup/canvasShots.ts");
  const canvas = { toDataURL: () => { throw new Error("read through its reader only"); }, hasAttribute: () => false };
  const off = shots.registerCanvasReader(canvas, () => "data:own");
  const before = await shots.readCanvas(canvas);
  off();
  const after = await shots.readCanvas(canvas);
  check("3 canvasShots: the unregister that setModel now keeps really takes the reader off", before === "data:own" && after === null, `before ${before} after ${after}`);
}

/* ------------------------------------------------------------------ 4. The kept list is written a moment after, not per change */
{
  const writes = [];
  const store = new Map();
  const on = { window: {}, document: {} };
  globalThis.window = {
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { writes.push(k); store.set(k, String(v)); } },
    addEventListener: (type, f) => { on.window[type] = f; },
  };
  globalThis.document = { visibilityState: "visible", addEventListener: (type, f) => { on.document[type] = f; } };
  const KEY = "polio.markup.kept.v1";
  const seed = { edits: [{ id: 1, kind: "area", note: "", after: [], box: { x: 0, y: 0, w: 10, h: 10 }, elements: [] }], pics: { 1: { sig: "s", picture: { mime: "image/png", data: "AAAA" }, chip: null, missing: [] } }, focus: null, zoom: false, failed: "", first: 3 };
  store.set(KEY, JSON.stringify(seed));
  /* kept.ts reaches files that import without an extension: read through jiti, as tests/account-svg-big.mjs does. */
  const { createJiti } = await import("jiti");
  const kept = await createJiti(import.meta.url, { alias: { "@": join(here, "..", "src") }, moduleCache: false }).import(join(here, "..", "src", "features", "markup", "kept.ts"));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  kept.loadKept();
  await wait(kept.KEPT_WRITE_MS + 120);
  writes.length = 0;

  /* Twelve changes in a row (a note typed key by key): nothing written yet, then one write, of the last one. */
  for (let i = 1; i <= 12; i++) kept.setEdits((all) => all.map((e) => ({ ...e, note: "x".repeat(i) })));
  const during = writes.length;
  await wait(kept.KEPT_WRITE_MS + 120);
  const read = () => JSON.parse(store.get(KEY));
  check("4 kept: twelve changes in a row make one write, a moment after the last", during === 0 && writes.length === 1 && read().edits[0].note === "x".repeat(12), `during ${during}, after ${writes.length}`);
  check("4 kept: the same key and format, pictures in place", writes.every((k) => k === KEY) && read().pics["1"].picture.data === "AAAA" && read().first === 3 && Object.keys(read()).sort().join() === "edits,failed,first,focus,pics,zoom");

  /* Leaving the page, or hiding the tab, writes what waits at once. */
  writes.length = 0;
  kept.setZoom(true);
  on.window.pagehide?.();
  const left = writes.length === 1 && read().zoom === true;
  kept.setZoom(false);
  on.window.beforeunload?.();
  const unloaded = writes.length === 2 && read().zoom === false;
  kept.setZoom(true);
  document.visibilityState = "hidden";
  on.document.visibilitychange?.();
  const hidden = writes.length === 3 && read().zoom === true;
  document.visibilityState = "visible";
  await wait(kept.KEPT_WRITE_MS + 120);
  check("4 kept: pagehide, beforeunload and a hidden tab each write the waiting change at once (and not again later)", left && unloaded && hidden && writes.length === 3, `pagehide ${left} beforeunload ${unloaded} hidden ${hidden} writes ${writes.length}`);

  /* What another tab wrote is read and not written back. */
  writes.length = 0;
  store.set(KEY, JSON.stringify({ ...seed, first: 9 }));
  on.window.storage?.({ key: KEY });
  await wait(kept.KEPT_WRITE_MS + 120);
  check("4 kept: another tab's write is taken in and not written back", kept.useKept.getState().first === 9 && writes.length === 0, `first ${kept.useKept.getState().first}, writes ${writes.length}`);
  delete globalThis.window;
  delete globalThis.document;
}

/* ------------------------------------------------------------------ 5, 6. Research: the right report, a list that is read again */
{
  const live = src("features/research/live.ts");
  const doc = part(live, "export function useResearchDoc", "\n}\n");
  check("5 live: a report read for one id is never shown for another (kept with its id, given back only for it)",
    /useState<\{ id: string; doc: ResearchDoc \| null; reached: boolean \}>\(\{ id, doc: null, reached: false \}\)/.test(doc)
    && /return got\.id === id \? \{ doc: got\.doc, reached: got\.reached \} : \{ doc: null, reached: false \};/.test(doc)
    && /fetchDoc\(id, signal\);\s*if \(signal\.aborted\) return false;/.test(doc));
  const list = part(live, "export function useResearchList", "\n}\n");
  check("6 live: the list is read again every 20 s while on screen and when the page is seen again, one read at a time, stopped on unmount",
    /LIST_EVERY_MS = 20_000/.test(live)
    && /if \(busy\) return;\s*busy = true;/.test(list) && /finally \{ busy = false; \}/.test(list)
    && /document\.visibilityState === "visible"/.test(list)
    && /const every = setInterval\(seenAgain, LIST_EVERY_MS\);/.test(list)
    && /document\.addEventListener\("visibilitychange", seenAgain\);/.test(list)
    && /return \(\) => \{ live = false; page\.abort\(\); clearInterval\(every\); document\.removeEventListener\("visibilitychange", seenAgain\); \};/.test(list));
}

/* ------------------------------------------------------------------ 7. The floating report's drag */
{
  const paper = src("features/research/FloatPaper.tsx");
  const drag = part(paper, "  const drag = (e: React.PointerEvent) => {", "\n  };\n");
  check("7 FloatPaper: the drag ends on pointercancel and on unmount, and a paper with no parent box is not dragged",
    /React\.useEffect\(\(\) => \(\) => dragOff\.current\?\.\(\), \[\]\);/.test(paper)
    && /window\.addEventListener\("pointercancel", up\);/.test(drag) && /window\.removeEventListener\("pointercancel", up\);/.test(drag)
    && /dragOff\.current = up;/.test(drag)
    /* A paper fixed in the shell has no positioned parent and is dragged against the window; any other is not dragged. */
    && /if \(!el\) return;\s*const room = el\.offsetParent instanceof HTMLElement \? el\.offsetParent : null;\s*if \(!room && !inShell\) return;/.test(drag)
    && !/room!/.test(drag) && (drag.match(/\broom\./g) ?? []).length === (drag.match(/\broom \? room\.\w+ : window\./g) ?? []).length && !/box\.current!/.test(drag) && !/offsetParent as HTMLElement/.test(drag));
}

/* ------------------------------------------------------------------ 8, 9, 10. The board */
{
  const board = src("features/studio/board/DesktopCanvas.tsx");
  const move = part(board, "  const onPointerMove = (e: React.PointerEvent | { clientX: number; clientY: number }) => {", "\n  };\n");
  const carry = part(board, "  const carry = React.useCallback(", "}, [snapSelection, seen]);");
  check("8 DesktopCanvas: a move reads the drag the last move left (dragRef) and leaves its own there at once",
    /const drag = dragRef\.current;\s*if \(!drag\) return;/.test(move)
    && /const keepDrag = \(d: Drag\) => \{ dragRef\.current = d; setDrag\(d\); \};/.test(move)
    && (move.match(/keepDrag\(\{ \.\.\.drag,/g) ?? []).length === 4 && !/\bsetDrag\(\{/.test(move)
    && /dragRef\.current = held;\s*setDrag\(held\);/.test(carry));

  const follow = part(board, "const followers = React.useMemo(", "\n  });\n");
  check("9 DesktopCanvas: the fonts' late answer places nothing for a run that is over",
    /let gone = false;/.test(follow) && /const place = \(\) => \{ if \(gone\) return;/.test(follow) && /return \(\) => \{ gone = true; cancelAnimationFrame\(frame\); seen\.disconnect\(\); \};/.test(follow));

  const { linkOpens } = await import("../src/features/studio/board/press.ts");
  const opens = ["https://example.com/a?b=1#c", "http://example.com", "HTTPS://EXAMPLE.COM", "mailto:someone@example.com", "tel:+15550100", "/about", "about.html", "#top", "//example.com/x", "?q=1"];
  const shut = ["javascript:alert(1)", "JavaScript:alert(1)", "  javascript:alert(1)", "java\tscript:alert(1)", "java\nscript:alert(1)", "\u0001javascript:alert(1)", "data:text/html,<script>alert(1)</script>", "vbscript:msgbox(1)", "file:///C:/x", "blob:https://example.com/1", "", "   ", null, undefined];
  const wrongOpen = opens.filter((t) => linkOpens(t) !== t), wrongShut = shut.filter((t) => linkOpens(t) !== null);
  check("10 press: web, mail, phone and relative addresses open", wrongOpen.length === 0, `refused: ${JSON.stringify(wrongOpen)}`);
  check("10 press: javascript:, data:, file: and the rest open nothing, however they are spelt", wrongShut.length === 0, `opened: ${JSON.stringify(wrongShut)}`);
  check("10 press: blanks round a good address are not part of it", linkOpens("  https://example.com \n") === "https://example.com");
  const link = part(board, "  const followLink = (node: StudioNode) => {", "\n  };\n");
  check("10 DesktopCanvas: two presses on a link open only what the rule allows",
    /const href = linkOpens\(link\.target\);/.test(link) && /if \(href\) \{ play\("confirm"\); window\.open\(href, "_blank", "noopener"\); \}/.test(link) && !/window\.open\(link\.target/.test(link));
}

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed} of ${results.length} passed`);
process.exit(failed ? 1 : 0);
