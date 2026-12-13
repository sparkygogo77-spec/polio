/**
 * 📝 NOTEANSWER (J, 12 Dec 2026): a note shows what it led to; tags, fonts and What's new's "seen" stay after a reload with
 * the browser's small store full; the chat pane's thinking line is at the bottom, unfaded, whole on hover; the change card
 * can be reached, scrolled and kept open without opening the pane; `^` makes a chip inside a note; notes group by tag.
 *
 *   node --experimental-strip-types tests/noteanswer.mjs                          part A, no browser
 *   node --experimental-strip-types tests/noteanswer.mjs http://localhost:3773 [shots folder]
 *
 * Covers: helper/feeds/notesRead.ts, src/core/keepSmall.ts, src/features/verdict/{verdictRules,verdictStore}.ts,
 * src/features/agents/{replies,coordpanel,cpages,panel}/*, src/features/whatsnew/merges.ts
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readNotes, ledWords, youGetOf } from "../helper/feeds/notesRead.ts";
import { ledOf, noteWhere } from "../src/features/agents/replies/coordLive.ts";
import { groupsOf } from "../src/features/agents/coordpanel/sentNotes.ts";
import { cleanTag, TAG_NAME_MAX } from "../src/features/verdict/verdictRules.ts";
import { fitSmall } from "../src/core/keepSmall.ts";
import { BEATING, FEED, checker, openPanel } from "./lib/bezel-panel.mjs";

const { check, done } = checker();
const now = Date.now(), iso = (ms) => new Date(ms).toISOString();

/* ------------------------------------------------------------------ part A */
{
  const dir = mkdtempSync(join(tmpdir(), "noteanswer-")), h = join(dir, "handovers");
  mkdirSync(join(h, "open"), { recursive: true }); mkdirSync(join(h, "merge-requests"));
  const t = [1, 2, 3, 4].map((k) => iso(now - 3600_000 * k + k));
  writeFileSync(join(h, "console-presses.json"), JSON.stringify(t.map((at) => ({ at, kind: "say", readAt: iso(now) }))));
  ["ANVIL", "OLDWORD", "PAPER", "BUSY"].forEach((c, k) => writeFileSync(join(h, "open", `${c.toLowerCase()}-brief.md`), `(${t[k]}):\n> words`));
  const mr = (code, at, more = {}) => writeFileSync(join(h, "merge-requests", `${code}.json`), JSON.stringify({ code, youGet: `**${code}** made it in C:/Users/x/y.ts`, at, ...more }));
  mr("ANVIL", iso(now - 60_000), { merged: iso(now - 30_000), merges: "991" });
  mr("OLDWORD", iso(now - 90 * 3600_000));
  writeFileSync(join(h, "open", "paper.md"), "# PAPER\n\n**You get:** a page on wolves.\n**Look at:** it");
  const by = Object.fromEntries(readNotes(dir).map((n) => [n.took[0], n.led]));
  check("A1. a merged chat's closing line, live, with its change and no path", by.ANVIL?.[0].state === "live" && by.ANVIL[0].pr === 991 && by.ANVIL[0].words === "ANVIL made it in a file", JSON.stringify(by.ANVIL));
  check("A1. work from before the note says nothing on it", by.OLDWORD === undefined, JSON.stringify(by.OLDWORD));
  check("A1. a chat that wrote a page: its line and the page", by.PAPER?.[0].state === "doc" && by.PAPER[0].doc === "paper.md" && by.PAPER[0].words === "a page on wolves.", JSON.stringify(by.PAPER));
  check("A1. one still at it has none yet", by.BUSY === undefined);
  check("A1. long words are cut at a word", ledWords("word ".repeat(100)).length <= 302 && youGetOf("no such line") === "");
}
{
  const w = noteWhere(iso(now), [{ at: iso(now - 50), took: ["A", "B", "C"], led: [{ code: "A", words: "done", state: "live" }] }]);
  const led = ledOf(w, [{ code: "B", messages: [{ text: "hi" }, { text: "**You get:** a wheel.\n**Look at:** it" }] }, { code: "C", last: "Run the tests" }]);
  check("A2. the Helper's line, else the chat's own You get, else what it is doing", led.map((l) => `${l.state}:${l.words}`).join("|") === "live:done|said:a wheel.|working:Run the tests", JSON.stringify(led));
  check("A2. what was kept stands when the Helper stops following the note", ledOf(noteWhere(iso(now), []), [], [{ code: "A", words: "done", state: "live" }])[0]?.words === "done");
}
check("A3. words in the second box alone make the tag", cleanTag("", "more variations")?.name === "more variations" && cleanTag(" ", " ") === null && (() => { const t = cleanTag("", "make every one of the options rather different from the rest"); return t.name.length <= TAG_NAME_MAX && t.means.startsWith(`${t.name} `); })());
{
  const full = (cap) => { const m = new Map(); const size = () => [...m].reduce((s, [k, v]) => s + k.length + v.length, 0); return { m, getItem: (k) => m.get(k) ?? null, removeItem: (k) => void m.delete(k), setItem: (k, v) => { const was = m.get(k); m.delete(k); if (size() + k.length + v.length > cap) { if (was !== undefined) m.set(k, was); throw new Error("QuotaExceededError"); } m.set(k, v); } }; };
  const s = full(100); s.setItem("polio.lanes.last", "x".repeat(80));
  check("A4. a full store makes room by dropping the kept feed", fitSmall(s, "fonts", "y".repeat(60)) && !s.m.has("polio.lanes.last"));
  check("A4. and says so when it still does not fit", fitSmall(s, "big", "z".repeat(200)) === false && s.m.get("fonts").length === 60);
}
{
  const g = groupsOf([{ id: 1, tags: ["b"] }, { id: 2 }, { id: 3, tags: ["a", "b"] }], ["a"]);
  check("A5. notes under each of their tags, in his order, the rest loose", g.groups.map((x) => `${x.tag}${x.notes.length}`).join() === "a1,b2" && g.loose.length === 1);
}

const BASE = process.argv[2]?.replace(/\/$/, "");
if (!BASE) done();

/* ------------------------------------------------------------------ part B */
const works = FEED.coordinators[0].chats.find((c) => c.code === "POLISH2"), coord = FEED.coordinators[0].chats[0];
const editAt = iso(now - 20_000), LONG = "Read the whole of the interface notes again and write down every single place where the bottom line is cut off before its end";
BEATING.push(works);
works.log = [{ at: iso(now - 40_000), text: "Look at the wheel", kind: "run" }, { at: editAt, text: "Edited src/features/x/Wheel.tsx", kind: "edit" }, { at: iso(now - 10_000), text: LONG, kind: "run" }];
const T = { ok: true, now, notes: [], chats: [] };
const answers = {
  "/lanes/tokens": T,
  "/lanes/live": { ok: true, now, asks: [], events: [{ at: editAt, chat: works.id, kind: "edit", file: "src/features/x/Wheel.tsx", folder: "work-x", add: Array.from({ length: 80 }, (_, i) => `r${i} = ${i};`).join("\n"), lines: 80, gone: 1 }] },
};
const { browser, page, errors, shoot, rectOf } = await openPanel(BASE, process.argv[3] ?? null, { kept: false, answers });
await page.context().route("**/api/lanes/tokens", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(T) }));
const warned = [];
page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|net::/.test(m.text())) warned.push(m.text().slice(0, 300)); });
const P = "[data-agents-left] ", pane = page.locator(`[data-manager-pane="${works.id}"]`).first();
const box = page.locator(P + "[data-terminal-line]");
try {
  /* the chat pane */
  await pane.waitFor();
  check("B1. nothing of the thinking line on the head, no light over the words", (await pane.locator("[data-manager-pane-head] [data-pane-status]").count()) === 0 && (await page.locator("[data-shine]").count()) === 0);
  const last = pane.locator("[data-one-newest] [data-one-words]").first();
  check("B1. the bottom line is not faded", (await pane.locator("[data-one-newest]").first().evaluate((e) => getComputedStyle(e).opacity)) === "1");
  await last.hover(); await page.waitForTimeout(250);
  check("B1. hovering a cut line shows the whole sentence", (await page.locator("[data-pane-status-whole]").innerText().catch(() => "")) === LONG);
  await shoot("1-whole-line");
  await page.mouse.move(1000, 400);
  const key = pane.locator("[data-step-change]").first(), card = page.locator("[data-step-card]"), open = () => pane.getAttribute("data-open");
  await key.waitFor({ timeout: 15000 });
  const was = await open();
  await key.hover(); await card.waitFor();
  const c = await card.boundingBox(), k = await key.boundingBox();
  await page.mouse.move((k.x + k.width + c.x) / 2, k.y + 4, { steps: 3 }); await page.mouse.move(c.x + 80, c.y + 120, { steps: 5 }); await page.waitForTimeout(700);
  await page.mouse.wheel(0, 300); await page.waitForTimeout(300); await shoot("2-card-scrolled");
  check("B2. the pointer can leave the panel for the card and scroll it", (await card.locator("[data-step-card-scroll]").evaluate((e) => e.scrollTop)) > 100);
  /* 📄 DOCOPEN: the card is up to 920 px wide now: right of it. */ await page.mouse.move(1460, 900); await card.waitFor({ state: "detached" });
  await key.click(); await page.mouse.move(1460, 900); await page.waitForTimeout(800);
  check("B2. a press keeps it open and leaves the pane as it was", (await card.count()) === 1 && (await open()) === was);
  await page.keyboard.press("Escape"); await page.waitForTimeout(150);
  check("B2. Esc shuts it", (await card.count()) === 0);
  await pane.locator("[data-manager-pane-head]").click(); await page.waitForTimeout(500);
  const bar = await pane.evaluate((e) => { const f = e.querySelector("[data-manager-bar]"); return { words: f?.querySelector("[data-say-thinking] [data-pane-status]")?.textContent ?? "", arrow: /›/.test(f?.textContent ?? "") }; });
  check("B3. open, the thinking line is where the arrow was", bar.words.length > 10 && !bar.arrow, JSON.stringify(bar));
  const say = pane.locator("[data-manager-say]");
  await say.hover(); await page.waitForTimeout(250);
  check("B3. and whole on hover", (await page.locator("[data-pane-status-whole]").count()) === 1);
  await shoot("3-open-pane");
  await say.click(); await page.keyboard.type("hello");
  check("B3. typing takes its place", (await pane.locator("[data-say-thinking]").count()) === 0 && (await say.inputValue()) === "hello");
  await say.fill(""); await pane.locator("[data-manager-pane-head]").click();

  /* the notes */
  await box.focus();
  for (const w of ["make the slate grey", "and the wood darker"]) { await page.keyboard.type(w); await page.keyboard.press("Enter"); await page.waitForTimeout(800); }
  const sent = () => page.evaluate(() => JSON.parse(localStorage.getItem("polio.sentNotes.v1")));
  const [n1, n2] = await sent();
  T.notes.push({ at: iso(Date.parse(n1.at) - 30), readAt: iso(now), took: ["VOID"], led: [{ code: "VOID", words: "The slate is grey on every block, lit and unlit.", state: "live", pr: 991, doc: "void.md" }] }, { at: iso(Date.parse(n2.at) - 30), readAt: iso(now), took: [] });
  const point = async () => { const r = await rectOf(P + "[data-void-type-box]"); await page.mouse.move(r.x + 30, r.b - 8, { steps: 4 }); await page.mouse.move(r.x + 40, r.b - 10, { steps: 2 }); await page.locator("[data-note-stack]").waitFor(); };
  await page.mouse.move(1000, 300); await page.waitForTimeout(6000); await point(); await page.waitForTimeout(1500);
  const one = page.locator(`[data-stack-sent="${n1.id}"]`);
  check("B4. the note says what it led to, in the chat's words", /VOID/.test(await one.innerText()) && /slate is grey on every block/.test(await one.innerText()), await one.innerText());
  check("B4. one no chat has says so", /no chat started on it yet/.test(await page.locator(`[data-stack-sent="${n2.id}"]`).innerText()));
  await one.hover(); await page.waitForTimeout(200);
  check("B4. hovering the note shows the whole of it and its page", /live[^]*slate is grey[^]*void\.md/.test(await page.locator("[data-note-led-card]").innerText().catch(() => "")));
  await shoot("4-note-led");
  const second = page.locator(`[data-stack-sent="${n2.id}"] [data-stack-edit]`);
  await second.click(); await page.keyboard.press("End"); await page.keyboard.type(" like ^"); await page.waitForTimeout(200); await page.keyboard.type("but red"); await page.waitForTimeout(200);
  check("B5. ^ typed inside a note is the chip of the note before, and typing goes on after it", (await sent())[1].text === "and the wood darker like [note 1] but red" && (await second.locator("[data-void-inline=note]").count()) === 1, (await sent())[1].text);
  await page.keyboard.press("Escape"); await page.mouse.move(1000, 300); await page.waitForTimeout(700);
  check("B5. what it led to is kept with the note", (await sent())[0].led?.[0]?.pr === 991);

  /* tags, with the small store full */
  await page.evaluate(() => { localStorage.setItem("polio.lanes.last", "x".repeat(2_000_000)); let n = 1_000_000, i = 0; while (n >= 1) { try { localStorage.setItem(`fill${i++}`, "z".repeat(n)); } catch { n = Math.floor(n / 4); } } });
  const isFull = await page.evaluate(() => { try { localStorage.setItem("probe", "p".repeat(200)); return false; } catch { return true; } });
  check("B6. (the store is full)", isFull);
  await page.locator(P + "[data-cpage=notes], " + P + "[data-cpage-key=notes]").first().click();
  const row = (id) => page.locator(`${P}[data-cpage-note="${id}"]`).first();
  await row(n1.id).waitFor();
  await row(n1.id).locator("[data-note-tag-key]").click();
  await page.locator(P + "[data-note-tag-new]").fill("walls"); await page.keyboard.press("Enter"); await page.waitForTimeout(400);
  check("B6. a new tag puts the note in its own dropdown", (await page.locator(`${P}[data-note-tag=walls] [data-cpage-note="${n1.id}"]`).count()) === 1);
  await row(n2.id).locator("[data-cpage-note-drag]").dragTo(page.locator(P + "[data-note-tag-head=walls]")); await page.waitForTimeout(400);
  check("B6. a note dragged on the dropdown joins it", (await page.locator(`${P}[data-note-tag=walls] [data-cpage-note]`).count()) === 2);
  await shoot("5-tags");
  await page.locator(P + "[data-note-tag-head=walls]").click();
  check("B6. the dropdown shuts", (await page.locator(`${P}[data-note-tag=walls] [data-cpage-note]`).count()) === 0);
  await page.evaluate(() => { let n = 100_000, i = 0; while (n >= 1) { try { localStorage.setItem(`more${i++}`, "z".repeat(n)); } catch { n = Math.floor(n / 4); } } window.dispatchEvent(new Event("studio:whats-new")); });
  /* a font, by the panel's own right-click, on the again full store (nothing left to drop: the big store holds it) */
  const name = page.locator(P + "[data-manager-name]").first();
  await page.locator(P + "[data-cpage=chats], " + P + "[data-cpage-key=chats]").first().click(); await name.waitFor();
  const r = await name.boundingBox();
  await page.mouse.click(r.x + 20, r.y + r.height / 2, { button: "right" });
  await page.locator('[data-shard="font"]').click(); const reel = page.locator("[data-panelfont-reel]"); await reel.hover(); await page.mouse.wheel(0, 120); await page.waitForTimeout(700);
  const faceOf = () => page.locator(P + "[data-manager-name]").first().evaluate((e) => getComputedStyle(e).fontFamily);
  const part = await name.getAttribute("data-part-look"), face = await faceOf();
  await page.keyboard.press("Escape"); await page.waitForTimeout(500);
  await page.reload(); await page.locator("[data-agents-key]").first().waitFor({ timeout: 90000 });
  if (!(await page.locator(P + "[data-terminal-line]").count())) await page.locator("[data-agents-key]").first().click();
  const again = page.locator(`${P}[data-part-look="${part}"]`).first(); await again.waitFor({ timeout: 60000 }); await page.waitForTimeout(1500);
  check("B7. a changed font is there after a reload, the store still full", (await again.evaluate((e) => getComputedStyle(e).fontFamily)) === face, face);
  check("B7. so is the new tag", await page.evaluate(() => (localStorage.getItem("polio.verdict.tags") ?? "").includes("walls")));
  check("B8. nothing of these parts complains in the console", !warned.some((w) => /unique "key"|cannot (be|contain)|Maximum update|hydrat/i.test(w)), warned.slice(0, 3).join(" | "));
  check("B8. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) { check("the run", false, String(e).slice(0, 700)); await shoot("stopped"); }
await browser.close();
done();
