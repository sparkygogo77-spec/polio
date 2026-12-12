/**
 * 📝 NOTELINE (J, 11 Dec 2026): the notes open only while he points at the line, slide away when he does not, write themselves in from
 * the last note's end up, and are edited where they stand; the line keeps its place and two lines, the rest rises over it;
 * right click is a wheel with Mark up in it; the Tasks box is gone; a status line shows the lines a change put in and took out.
 *
 *   node --experimental-strip-types tests/noteline.mjs                          part A, no browser
 *   node --experimental-strip-types tests/noteline.mjs http://localhost:3743 [shots folder]
 *
 * Covers: src/features/agents/coordpanel/{noteOpen.ts,EditWords.tsx,NoteStack.tsx,sentNotes.ts},
 * src/features/agents/panel/{MessageVoid.tsx,FeedBox.tsx,StepBits.tsx,stepChanges.ts,PartLookPanel.tsx,fontboard/LookMenu.tsx},
 * src/features/studio/radial/{SmallWheel.tsx,MarkWheel.tsx,RadialMenu.tsx,choices.ts}.
 */
import { wantsNotes, hiddenOf, fitLine } from "../src/features/agents/coordpanel/noteOpen.ts";
import { changeOf, looksByLine, readLooks } from "../src/features/agents/panel/stepChanges.ts";
import { BEATING, FEED, checker, openPanel } from "./lib/bezel-panel.mjs";

const { check, done } = checker();

/* ------------------------------------------------------------------ part A */
const row = { left: 0, right: 500, top: 800, bottom: 870 }, tbox = { left: 0, right: 350, top: 825, bottom: 867 }, stack = { left: 0, right: 500, top: 500, bottom: 800 };
const at = (x, y, open) => wantsNotes({ x, y }, tbox, row, open ? stack : null, open);
check("A1. the line's box opens them; its keys and the chats above do not", at(50, 840, false) && !at(450, 840, false) && !at(50, 780, false));
check("A1. open, the notes and the row keep them; elsewhere does not", at(50, 520, true) && at(450, 840, true) && !at(900, 600, true));
check("A2. the last note's end is written first, then the note above", hiddenOf([10, 10], 0.25).join() === "10,5" && hiddenOf([10, 10], 0.75).join() === "5,0" && hiddenOf([10, 10], 1).join() === "0,0", hiddenOf([10, 10], 0.25).join());
check("A3. the line is two lines at most, the rest rises, half the panel at most", JSON.stringify([fitLine(25, 17, 8, 26, 400), fitLine(42, 17, 8, 26, 400), fitLine(160, 17, 8, 26, 400), fitLine(900, 17, 8, 26, 400)]) === JSON.stringify([{ slot: 26, shown: 26 }, { slot: 42, shown: 42 }, { slot: 42, shown: 160 }, { slot: 42, shown: 400 }]));
const t0 = Date.now(), iso = (ms) => new Date(ms).toISOString();
const ev = (o) => ({ at: iso(t0), chat: "a", kind: "edit", file: "src/x/Wheel.tsx", add: "", lines: 7, gone: 1, ...o });
check("A4. a Changing line finds its own chat's change of that file", changeOf([ev({ chat: "b" }), ev({ at: iso(t0 + 900) }), ev({ file: "src/Other.tsx" })], "a", { at: t0, words: "Edited Wheel.tsx" })?.at === iso(t0 + 900) && changeOf([ev({ at: iso(t0 - 60_000) })], "a", { at: t0, words: "Edited Wheel.tsx" }) === null);
check("A5. a picture goes on the last line before it", looksByLine([{ id: "p", at: 25, what: "" }, { id: "q", at: 1, what: "" }], [{ key: "k1", at: 10 }, { key: "k2", at: 20 }, { key: "k3", at: 30 }]).get("k2")?.length === 1 && Object.keys(readLooks({ ok: false })).length === 0);

const BASE = process.argv[2]?.replace(/\/$/, "");
if (!BASE) done();

/* ------------------------------------------------------------------ part B */
const works = FEED.coordinators[0].chats.find((c) => c.code === "POLISH2");
const editAt = new Date(Date.now() - 20_000).toISOString();
BEATING.push(works);
works.log = [{ at: new Date(Date.now() - 40_000).toISOString(), text: "Look at the wheel", kind: "run" }, { at: editAt, text: "Edited Wheel.tsx", kind: "edit" }];
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAGCAIAAABxZ0isAAAAFklEQVR4nGP4z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==";
/* What the Helper answers: the chat's change, and the picture it looked at. */
const answers = {
  "/lanes/live": { ok: true, now: Date.now(), asks: [], events: [{ at: editAt, chat: works.id, kind: "edit", file: "src/features/x/Wheel.tsx", folder: "work-x", add: "const ring = 8;\nconst hole = 32;", lines: 7, gone: 1 }] },
  "/lanes/looks": { ok: true, chats: { [works.id]: [{ id: "t1-0", at: Date.parse(editAt) + 500, what: "ring.png" }] } },
  "/lanes/looks/pic": { ok: true, mime: "image/png", data: PNG },
};
const { browser, page, errors, shoot, rectOf } = await openPanel(BASE, process.argv[3] ?? null, { kept: false, answers });
const P = "[data-agents-left] ";
const box = page.locator(P + "[data-terminal-line]");
const stackUp = () => page.locator("[data-note-stack]").count();
const off = () => page.mouse.move(1000, 300, { steps: 4 });
const point = async () => { const r = await rectOf(P + "[data-void-type-box]"); await page.mouse.move(r.x + 30, r.b - 8, { steps: 4 }); await page.mouse.move(r.x + 40, r.b - 10, { steps: 2 }); };
const openNotes = async () => { await point(); await page.locator("[data-note-stack]").waitFor({ timeout: 5000 }); };
try {
  check("B1. the Tasks box is gone", (await page.locator("[data-coord-tasks]").count()) === 0 && !/no task list yet/.test(await page.locator("[data-agents-left]").innerText()));

  /* Two notes. */
  await box.focus(); await off();
  for (const w of ["the first note is here", "the second note is a little longer than the first"]) { await page.keyboard.type(w); await page.keyboard.press("Enter"); await page.waitForTimeout(700); }
  await page.waitForTimeout(1500);
  check("B2. typing and sending with the pointer elsewhere opens no notes", (await stackUp()) === 0);
  /* Every frame is kept from before the hover, so a busy PC does not miss the writing-in. */
  await page.evaluate(() => {
    window.__frames = [];
    const f = () => {
      const un = [...document.querySelectorAll("[data-stack-note]")].map((li) => { const w = li.querySelector("[data-stack-typing]"), h = li.querySelector("[data-stack-untyped]"); return w ? { hidden: h?.textContent?.length ?? 0, all: w.textContent.length, first: w.firstElementChild === h } : null; }).filter(Boolean);
      const last = un[un.length - 1];
      if (last && last.hidden > 0 && last.hidden < last.all) window.__frames.push({ last, up: un[un.length - 2] });
      if (performance.now() < end) requestAnimationFrame(f);
    };
    const end = performance.now() + 8000; f();
  });
  await point();
  await page.locator("[data-note-stack]").waitFor({ timeout: 5000 });
  await page.waitForTimeout(1000);
  const mid = await page.evaluate(() => window.__frames[0] ?? null);
  check("B3. hover the line: the last note writes in from its end, the one above still unwritten", !!mid && mid.last.first && mid.up.hidden === mid.up.all, JSON.stringify(mid));
  await page.waitForTimeout(1000);
  await shoot("1-notes-open");
  await page.keyboard.type("typing with them open");
  check("B4. they stay while he types with the pointer there", (await stackUp()) === 1);
  await page.keyboard.press("Control+a"); await page.keyboard.press("Delete");

  await page.locator("[data-note-stack]").evaluate((e) => { e.style.maxHeight = "30px"; });
  const panes = () => page.locator(P + "[data-manager-column-body]").evaluate((e) => e.scrollTop);
  const p0 = await panes(); const st = await rectOf("[data-note-stack]");
  await page.mouse.move(st.x + 60, st.b - 10); for (let k = 0; k < 5; k++) await page.mouse.wheel(0, 200);
  check("B4. scrolling the notes past their end does not scroll the chat panes", (await panes()) === p0 && (await page.locator("[data-note-stack]").evaluate((e) => getComputedStyle(e).overscrollBehaviorY)) === "contain");
  await off(); await page.waitForTimeout(380);
  const slide = await page.evaluate(() => { const e = document.querySelector("[data-note-stack]"); return e ? getComputedStyle(e).transform : "gone"; });
  await page.waitForTimeout(700);
  const back = await page.locator(P + "[data-manager-column-body]").evaluate((e) => ({ lift: e.dataset.notesLift, t: e.style.transform }));
  check("B4. pointer off: they slide down and away, and the chat panes come back", slide !== "none" && (await stackUp()) === 0 && (back.lift ?? "0") === "0" && !back.t, JSON.stringify({ slide, back }));
  await openNotes(); await page.waitForTimeout(1000);

  /* Edit in place. */
  const second = page.locator("[data-stack-sent-words]").last();
  await second.click(); await page.keyboard.press("End"); await page.keyboard.type(" CHANGED");
  const seen = await page.evaluate(() => ({ kept: JSON.parse(localStorage.getItem("polio.sentNotes.v1")).at(-1).text, line: document.querySelector("[data-agents-left] [data-terminal-line]").value }));
  check("B5. a sent note is edited where it stands, and kept; the line is left alone", /CHANGED/.test(seen.kept) && seen.line === "", JSON.stringify(seen));
  await shoot("2-note-edited");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(200);
  check("B5. Enter ends the edit, back in the line", await page.evaluate(() => document.activeElement?.matches("[data-terminal-line]")));
  await page.keyboard.type("draft one"); await page.keyboard.press("Shift+Enter"); await page.keyboard.type("draft two");
  await openNotes(); await page.waitForTimeout(1000);
  await page.locator("[data-stack-line]").first().click(); await page.keyboard.press("End"); await page.keyboard.type(" more");
  check("B5. a line not sent yet is edited up there too", (await box.inputValue()) === "draft one more\ndraft two", JSON.stringify(await box.inputValue()));

  /* Click off. */
  await page.mouse.click(1000, 500);
  await page.waitForTimeout(400);
  check("B6. a click off the panel shuts them", (await stackUp()) === 0);
  await box.click(); await page.keyboard.press("Control+a"); await page.keyboard.press("Delete");

  /* The line keeps its place. */
  const row = () => rectOf(P + "[data-terminal-row]");
  await page.keyboard.type("short"); const r0 = await row();
  await page.keyboard.type(" and then a very long prompt that goes on and on ".repeat(8)); await page.waitForTimeout(300);
  const r1 = await row();
  const long = await page.evaluate((p) => { const g = document.querySelector(p + "[data-void-type-grow]")?.getBoundingClientRect(), o = document.querySelector(p + "[data-void-over]"), r = document.querySelector(p + "[data-terminal-row]").getBoundingClientRect(); const x = g && document.elementFromPoint(g.left + 20, g.top + 8); return { up: g && Math.round(r.top - g.top), ground: o && getComputedStyle(o).backgroundColor, hit: x?.matches("[data-terminal-line]") }; }, P);
  check("B7. a long prompt leaves the line where it is", Math.abs(r0.y - r1.y) < 1 && Math.abs(r0.h - r1.h) < 1, JSON.stringify({ r0, r1 }));
  check("B7. what does not fit stands over the line, on the ground, and takes the mouse", long.up > 40 && !/, 0\)$/.test(long.ground ?? "") && long.hit === true, JSON.stringify(long));
  await shoot("3-long-prompt");
  await page.keyboard.type(" even longer words ".repeat(120)); await page.waitForTimeout(300);
  const top = () => box.evaluate((e) => e.scrollTop);
  const s0 = await top(); const g = await rectOf(P + "[data-void-type-grow]");
  await page.mouse.move(g.x + 40, g.y + 60); await page.mouse.wheel(0, -300); await page.waitForTimeout(200);
  check("B7. past that it scrolls up", s0 > 0 && (await top()) < s0, `${s0} → ${await top()}`);
  await page.keyboard.press("Control+a"); await page.keyboard.press("Delete");

  /* The wheel. */
  await openNotes(); await page.waitForTimeout(1000);
  await page.locator("[data-stack-sent-words]").last().click({ button: "right" });
  const keys = await page.$$eval("[data-small-wheel] [data-shard]", (els) => els.map((e) => e.getAttribute("aria-label")));
  check("B8. right click on the notes opens the wheel, no panel beside it", keys.length >= 8 && keys.includes("Mark up") && keys.includes("Ground") && (await page.locator("[data-small-wheel-tag]").count()) === 0, keys.join());
  await shoot("4-wheel");
  await page.locator('[data-shard="ground"]').click();
  await page.locator('[data-shard="plain"]').click();
  await page.locator("[data-notes-ground-pick='#0d1a14']").click(); await page.waitForTimeout(200);
  check("B8. its Ground key changes the notes' ground while they show", /13, 26, 20/.test(await page.locator("[data-note-stack]").evaluate((e) => getComputedStyle(e).backgroundColor)));
  await page.locator("[data-small-wheel-middle]").click(); await page.locator("[data-small-wheel-middle]").click();
  await page.locator('[data-shard="colour"]').click(); await page.waitForTimeout(300);
  const tag = await rectOf("[data-small-wheel-tag]");
  check("B8. a key's controls stand whole inside the window", tag.x >= 0 && tag.y >= 0 && tag.r <= 1500 && tag.b <= 950, JSON.stringify(tag));
  await shoot("5-wheel-colour");
  await page.keyboard.press("Escape");
  await box.click({ button: "right" });
  check("B8. right click on the line opens it too", (await page.locator("[data-small-wheel][data-part-look-panel='line']").count()) === 1);
  await page.locator('[data-shard="mark"]').click();
  await shoot("6-wheel-markup");
  await page.locator('[data-shard="mark-area"]').click();
  await page.locator('[data-markup-tool="area"][aria-pressed="true"]').first().waitFor({ timeout: 15_000 });
  check("B9. Mark up's Area from the wheel opens Mark up with Area in hand", true);
  await page.keyboard.press("Escape"); await page.waitForTimeout(400);
  if (await page.locator("[data-markup-layer]").count()) { await page.locator("[data-markup-button]").first().click(); await page.waitForTimeout(400); }

  /* Status lines. */
  const pane = page.locator(`[data-manager-pane="${works.id}"]`).first();
  const bit = pane.locator("[data-step-change]").first();
  await bit.waitFor({ timeout: 15_000 });
  check("B10. the Changing line says +7 -1", /\+7\s*-1/.test((await bit.innerText()).replace(/\n/g, " ")), await bit.innerText());
  await bit.hover(); await page.waitForTimeout(250);
  check("B10. hover opens the code", /const ring = 8;/.test(await page.locator("[data-step-card]").innerText()));
  await shoot("7-change-hover");
  await pane.locator("[data-step-look]").first().hover({ timeout: 15_000 });
  check("B10. the picture it looked at, big on hover", (await page.locator("[data-void-picture-big]").count()) === 1);
  const shine = await pane.evaluate((e) => { const w = e.querySelector("[data-shine]"); return { words: w && getComputedStyle(w, "::after").animationName, pane: getComputedStyle(e, "::after").animationName }; });
  check("B11. a light passes over the working words and their pane", shine.words === "noteline-shine" && shine.pane === "noteline-shine", JSON.stringify({ ...shine, glow: await pane.getAttribute("data-glow") }));
  await shoot("8-picture-hover");

  /* The board's own wheel: Write holds Mark up, which turns into its tools. */
  await page.evaluate(() => { const n = [...document.querySelectorAll("[data-node-id]")].find((e) => { const r = e.getBoundingClientRect(); return r.width > 200 && r.top > 100 && r.top < 600; }); const r = n.getBoundingClientRect(); window.__at = [Math.min(r.left + r.width / 2, 1100), r.top + Math.min(60, r.height / 2)]; });
  const spot = await page.evaluate(() => window.__at);
  await page.mouse.click(spot[0], spot[1], { button: "right" }); await page.waitForTimeout(600);
  await page.locator('[data-shard="write"]').click(); await page.waitForTimeout(500);
  await page.locator('[data-shard="mark-up"]').click(); await page.waitForTimeout(400);
  check("B12. the board's wheel has Mark up, which opens its tools as a wheel", (await page.locator("[data-mark-wheel] [data-shard]").count()) === 8);
  await shoot("9-board-markup");
  await page.keyboard.press("Escape");
  check("B13. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) { check("the run", false, String(e).slice(0, 600)); await shoot("stopped"); }
await browser.close();
done();
