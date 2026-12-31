#!/usr/bin/env node
/**
 * 📖 TERMTABS in the real Builder: a coordinator's message marks its new words; pointing at one opens its tab without
 * taking the caret; the 5-bar rail slides out of the tab's right side; a rating changes what is marked and is still there
 * after a reload; ✕ and Esc close it; the three looks and Off; the same marks in the group chat; and the Words side of
 * the Learning Studio (level check, index, recall round, start over).
 *
 *   npx next dev --webpack -p 3877
 *   node --import ./tests/lib/ts-resolve.mjs tests/terms-tab.mjs http://localhost:3877 [shots-dir]
 *
 * Covers: src/features/terms/*, src/features/agents/panel/ChatText.tsx, src/features/learning/LearningHubPage.tsx
 */
import { CHECK_IDS } from "../src/features/terms/glossary.ts";
import { FEED, checker, openPanel } from "./lib/bezel-panel.mjs";

const { check, done } = checker();
const BASE = process.argv[2] ?? "http://localhost:3877", KEY = "polio.terms.v1";
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const coord = FEED.coordinators[0].chats[0];
const WORDS = "The hook stopped a merge, so the type check ran again. A second hook is quiet. See `mesh` in src/atlas/worktree.ts.";
coord.messages = [{ at: ago(9), text: "The cache was cleared before the deploy." }, { at: ago(2), text: WORDS }];
FEED.coordinators[0].chats[1].note = "Working on the rig and its atlas.";
const group = { ok: true, coordinators: [{ id: coord.id, name: "Coordinator 25", role: "coordinator" }], messages: [{ id: "g1", fromId: coord.id, to: "all", at: ago(1), text: "The rig and its atlas are finished." }] };
const { browser, page, errors, shoot, posts } = await openPanel(BASE, process.argv[3] ?? null, { kept: false, answers: { "/lanes/groupchat": { ...group, state: group } } });
const kept = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), KEY);
const line = page.locator("[data-chat-line=them]").filter({ hasText: "stopped a merge" }).first();
const mark = (id) => line.locator(`[data-term="${id}"]`);
const tab = page.locator("[data-term-tab]"), rail = page.locator("[data-term-rail]");
const away = async () => { await page.mouse.move(1490, 500); await page.waitForTimeout(600); };
const box = (l) => l.boundingBox();

/** The docked panel starts as its line alone: open the messages above it. */
const openMessages = async () => {
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 });
  if (!(await page.locator("[data-agents-left] [data-terminal-line]").isVisible().catch(() => false))) await page.locator("[data-agents-key]").first().click();
  await page.locator("[data-agents-left] [data-terminal-line]").waitFor(); await page.waitForTimeout(800);
  if (!(await page.locator("[data-agents-left] [data-void-lines]").isVisible().catch(() => false))) await page.locator("[data-agents-left] [data-terminal-toggle]").click();
  await line.waitFor(); await page.waitForTimeout(500);
};
page.setDefaultTimeout(12_000);
try {
await openMessages();
await mark("hook").waitFor();
const ids = await line.locator("[data-term]").evaluateAll((all) => all.map((e) => e.getAttribute("data-term")));
check("the new words are marked, each once, none in code or a path", JSON.stringify(ids) === JSON.stringify(["hook", "merge", "type-check"]), ids.join(" "));
check("the message still reads the same", (await line.innerText()).includes("The hook stopped a merge, so the type check ran again. A second hook is quiet."));

/* ---- A: point, read, rate */
const typing = page.locator("[data-agents-left] [data-void-text-input]");
await typing.click(); await page.keyboard.type("half a thought");
await mark("hook").hover(); await tab.waitFor();
check("pointing at a word opens its tab", (await tab.getAttribute("data-term-tab")) === "hook");
check("the tab says what it is and where it is in his", /small check/.test(await tab.innerText()) && /In yours:/.test(await tab.innerText()));
check("the caret stays in the message box", await page.evaluate(() => /TEXTAREA|INPUT/.test(document.activeElement?.tagName ?? "")));
await page.keyboard.type(" 3");
check("a number typed there is a number, not a rating", !(await kept())?.rows?.hook?.r && /thought 3$/.test(await typing.inputValue()), await typing.inputValue());
check("the rail is in until the tab is pointed at", (await rail.getAttribute("data-term-rail")) === "in");
await tab.locator("[data-term-plain]").hover(); await page.waitForTimeout(450);
check("pointing at the tab slides the rail out", (await rail.getAttribute("data-term-rail")) === "out");
const bars = await page.locator("[data-term-rate]").evaluateAll((all) => all.map((b) => { const r = b.getBoundingClientRect(), i = b.firstElementChild.getBoundingClientRect(); return { x: r.x, w: r.width, h: r.height, bar: i.height }; }));
check("five bars, rising, each 14+ wide with a 28+ tall press area", bars.length === 5 && bars.every((b, i) => b.w >= 14 && b.h >= 28 && (!i || (b.bar > bars[i - 1].bar && b.x > bars[i - 1].x))), JSON.stringify(bars));
const card = await tab.evaluate((e) => { const r = e.firstElementChild.getBoundingClientRect(); return { x: r.x, y: r.y, r: r.right, b: r.bottom }; });
const rb = await box(rail), type = await box(typing);
const frame = await tab.evaluate((e) => { const c = getComputedStyle(e.closest("[data-radix-popper-content-wrapper]").firstElementChild); return `${c.backgroundColor} ${c.backgroundImage} ${c.backdropFilter} ${c.boxShadow.replace(/rgba\(0, 0, 0, 0\) 0px 0px 0px 0px(, )?/g, "")}`; });
check("the room the rail slides into is clear: no blur, ground or shadow", /^rgba\(0, 0, 0, 0\) none none (none)?$/.test(frame.trim() + (frame.endsWith(" ") ? " " : "")), frame);
check("the rail stands on the tab's right side, touching it", Math.abs(rb.x - card.r) < 1.5);
check("the tab and rail are inside the window", card.x >= 0 && card.y >= 0 && rb.x + rb.width <= 1500);
check("neither covers the message box", card.b <= type.y || card.y >= type.y + type.height, `tab ends ${card.b.toFixed(0)}, box starts ${type.y.toFixed(0)}`);
await page.locator('[data-term-rate="4"]').hover();
check("a bar says what it means when pointed at", (await page.locator("[data-term-rate-word]").innerText()) === "Helpful");
await page.waitForTimeout(250); await shoot("1-tab-and-rail");
await page.locator('[data-term-rate="4"]').click();
await page.locator("[data-term-said]").waitFor();
check("a rating is answered in the tab, which stays open", /comes back in 3 days/.test(await page.locator("[data-term-said]").innerText()) && (await tab.count()) === 1);
const sent = posts.find((p) => p.kind === "term-rate");
check("the rating goes to the Helper with his level", sent?.path === "/lanes/press" && sent.target === "hook" && sent.score === 4 && sent.topic === "scripting" && sent.level === 1, JSON.stringify(sent));
await away();
check("moving off closes it, and the rated word is no longer marked", (await tab.count()) === 0 && (await mark("hook").count()) === 0 && (await mark("merge").count()) === 1);

/* ---- press, ✕, Esc, keys */
await mark("merge").click(); await tab.waitFor(); await away();
check("a pressed tab stays when the pointer leaves", (await tab.count()) === 1);
await page.locator("[data-term-close]").click(); await page.waitForTimeout(300);
check("✕ closes it", (await tab.count()) === 0 && (await kept()).rows.merge.shut === 1);
await away();
await mark("merge").focus(); await page.keyboard.press("Enter"); await tab.waitFor(); await page.waitForTimeout(350);
check("Enter opens it with the rail out", (await rail.getAttribute("data-term-rail")) === "out");
for (let i = 0; i < 4 && !(await page.evaluate(() => document.activeElement?.hasAttribute("data-term-rate"))); i++) await page.keyboard.press("Tab");
check("Tab reaches the bars", await page.evaluate(() => document.activeElement?.getAttribute("data-term-rate") === "1"));
await page.keyboard.press("Escape"); await page.waitForTimeout(300);
check("Esc closes it and the panel stays", (await tab.count()) === 0 && (await line.isVisible()));
await mark("merge").focus(); await page.keyboard.press("Enter"); await tab.waitFor(); await page.keyboard.press("1"); await page.locator("[data-term-said]").waitFor();
check("the 1 key rates it too obvious", (await kept()).rows.merge.known === true);
await page.keyboard.press("Escape"); await away();

/* ---- after a reload */
await page.reload({ waitUntil: "load" });
await openMessages();
await mark("type-check").waitFor();
check("after a reload both ratings hold: only the third word is marked", (await line.locator("[data-term]").count()) === 1);

/* ---- the looks */
const look = async (m) => { await page.locator("[data-agents-left] [data-words-key]").first().click(); await page.locator(`[data-words-mode="${m}"]`).click(); await page.keyboard.press("Escape"); await away(); };
await look("quiet");
await mark("type-check").hover(); await page.waitForTimeout(700);
check("Quiet: pointing opens nothing", (await mark("type-check").count()) === 1 && (await tab.count()) === 0);
await mark("type-check").click(); await tab.waitFor();
check("Quiet: a press does", (await tab.count()) === 1);
await page.keyboard.press("Escape"); await look("strip");
const strip = line.locator("[data-term-strip]");
check("Under the message: no marks in the words, one line with the count", (await strip.innerText()) === "New words: 1" && (await mark("type-check").count()) === 0);
await strip.locator("[data-term-strip-key]").click(); await strip.locator('[data-term="type-check"]').hover(); await tab.waitFor();
check("Under the message: its words open the same tab", (await tab.getAttribute("data-term-tab")) === "type-check");
await shoot("2-strip"); await away(); await look("off");
check("Off: nothing marked anywhere", (await page.locator("[data-term], [data-term-strip]").count()) === 0);
await look("inline");
check("back to In the text", (await mark("type-check").count()) === 1);

/* ---- the group chat */
if (await page.locator("[data-agents-left] [data-void-lines]").isVisible()) await page.locator("[data-agents-left] [data-terminal-toggle]").click();
await page.locator('[data-cpage-key="hub"]').first().click();
const atlas = page.locator('[data-allinone-chatbox] [data-term="atlas"]');
const has = () => atlas.first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
await page.locator('[data-chat-view]:not([aria-pressed="true"])').first().click();
check("the group chat marks its words too (Notes)", await has() && (await atlas.count()) === 1);
await shoot("3-group");
await page.locator('[data-chat-view="agents"]').click();
const all = page.locator("[data-allinone-chatbox] button", { hasText: /^Expand all/ }); await all.waitFor(); await all.click();
const stacked = await atlas.first().waitFor({ state: "attached" }).then(() => true, () => false); // the list may be scrolled past it
check("and in the stacked view (Agents)", stacked, stacked ? "" : (await page.locator("[data-allinone-chatbox]").innerText()).replace(/\s+/g, " ").slice(0, 700));
if (!stacked) await shoot("3b-stacked");

/* ---- the Words side of the Learning Studio */
await page.goto(`${BASE}/learn`, { waitUntil: "load" });
await page.locator('[data-learn-tab="words"]').click();
await page.locator("[data-words-check]").waitFor();
check("the level check is the first thing there", (await page.locator("[data-words-overall]").count()) === 0);
await shoot("4-level-check");
const easy = new Set(["bug", "texture", "fps", "prompt", "deploy", "api", "process"]);
for (const id of CHECK_IDS) { await page.locator(`[data-words-check-word="${id}"]`).waitFor(); await page.locator(`[data-words-answer="${easy.has(id) ? "explain" : id === "mesh" ? "heard" : "new"}"]`).click(); }
await page.locator("[data-words-overall]").waitFor();
const levels = Object.fromEntries(await page.locator("[data-words-topic]").evaluateAll((all) => all.map((e) => [e.dataset.wordsTopic, Number(e.dataset.wordsTopicLevel)])));
check("24 answers set each topic's level", levels.web === 3 && levels.pc === 2 && levels.scripting === 1 && levels["3d"] === 1, JSON.stringify(levels));
check("the index counts his words", /^\d+\/\d+\/\d+$/.test(await page.locator("[data-words-counts]").getAttribute("data-words-counts")));
check("the word he found helpful is coming back", /hook[\s\S]*in 3 days/.test(await page.locator("[data-words-back]").innerText()));
await shoot("5-words");
await page.locator("[data-words-play]").click();
await page.locator('[data-words-recall="hook"]').waitFor();
check("a recall round gives three meanings", (await page.locator("[data-words-choice]").count()) === 3);
await page.locator('[data-words-choice="hook"]').click();
check("the right one moves the word on", /Right/.test(await page.locator("[data-words-recall-said]").innerText()) && (await kept()).rows.hook.step === 2);
await page.locator("[data-words-next]").click(); await page.locator('[data-words-recall="done"]').waitFor();
/* Its layout follows its own width (the pane beside the C-Panel can be any size), so the pane is what is squeezed here. */
for (const w of [362, 520, 760]) {
  const off = await page.evaluate((w) => {
    const root = document.querySelector(".ls-root"), p = document.querySelector("[data-words-page]"); root.style.width = `${w}px`;
    const right = root.getBoundingClientRect().right;
    const out = [...p.querySelectorAll("*")].filter((e) => e.getBoundingClientRect().right > right + 1 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline")).map((e) => e.textContent.slice(0, 30));
    root.style.width = ""; return out;
  }, w);
  check(`nothing runs off the side in a ${w} px pane`, !off.length, off.slice(0, 4).join(" | "));
}
await page.locator("[data-words-reset]").click();
check("start over asks first", !!(await kept()).checked);
await page.locator("[data-words-reset-yes]").click(); await page.locator("[data-words-check]").waitFor();
check("then forgets it all", Object.keys((await kept()).rows).length === 0 && !(await kept()).checked);
check("no page errors", !errors.length, errors.join(" | ").slice(0, 400));
} catch (e) { await shoot("failed"); check("the run got to the end", false, String(e.message).slice(0, 500)); }
await browser.close();
done();
