/**
 * 💬 COORDCHAT (J, 11 and 12 Dec 2026): the coordinator's chat shows what it says and does now with its task list ticking;
 * every question is a small row there and nowhere else in the panel; a sent note shows sent, read and which chat took it;
 * `^` points at the note before; replies are rated from 1 to 10 with keys, and parts of them commented on.
 *
 *   node --experimental-strip-types tests/coordchat.mjs                          part A, no browser
 *   node --experimental-strip-types tests/coordchat.mjs http://localhost:3762 [shots folder]
 *
 * Covers: helper/feeds/{tokens.ts,notesRead.ts}, src/features/agents/replies/*,
 * src/features/agents/panel/{MessageVoid.tsx,TurnAsk.tsx,QuoteComposer.tsx}, src/features/agents/coordpanel/NoteStack.tsx,
 * src/features/agents/AgentsManager.tsx
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { doingWords, elapsed, nowOf, noteWhere, pointBack, altScore, rateWords, alreadySaid } from "../src/features/agents/replies/coordLive.ts";
import { areaOf, cutMass, foldLogs, massHeight, nextOrder } from "../src/features/agents/replies/massShape.ts";
import { foldLine, newFold } from "../helper/feeds/tokens.ts";
import { readNotes } from "../helper/feeds/notesRead.ts";
import { FEED, checker, openPanel } from "./lib/bezel-panel.mjs";

const { check, done } = checker();
const now = Date.now(), iso = (ms) => new Date(ms).toISOString();

/* ------------------------------------------------------------------ part A */
{
  const f = newFold();
  const say = (content, stop, at) => foldLine(f, JSON.stringify({ type: "assistant", timestamp: iso(at), message: { id: `m${at}`, stop_reason: stop, content, usage: { input_tokens: 1, output_tokens: 1 } } }));
  foldLine(f, JSON.stringify({ type: "user", timestamp: iso(now - 9000), message: { content: "go" } }));
  say([{ type: "text", text: "Starting the five chats.\n\nThen C:\\Users\\x\\secret.txt" }], "tool_use", now - 8000);
  say([{ type: "tool_use", name: "mcp__ccd_turn__update_plan", input: { items: [{ content: "Start five chats", status: "in_progress" }, { content: "Read every note", status: "pending" }] } }, { type: "tool_use", name: "SendMessage", input: {} }], "tool_use", now - 7000);
  check("A1. the feed has what the chat said last (no path) and does now, its turn still running", f.live.busy && /^Starting the five chats\.\n\nThen …$/.test(f.live.said) && f.live.doing === "SendMessage", JSON.stringify(f.live));
  const v = nowOf({ id: "a", at: now, steps: f.steps, plan: f.plan, live: f.live }, now);
  check("A1. the view: its words, its list, \"Messaging another chat\"", v?.busy && v.doing === "Messaging another chat" && v.plan.items.length === 2 && /^Starting/.test(v.said), JSON.stringify(v));
  say([{ type: "text", text: "All five run." }], "end_turn", now - 1000);
  const w = nowOf({ id: "a", at: now, steps: f.steps, plan: f.plan, live: f.live }, now);
  check("A1. the turn over: nothing typed or timed any more", !f.live.busy && w && !w.busy && !w.doing && !w.said);
  check("A1. a stopped app does not stay \"working\"", nowOf({ id: "a", at: now, steps: [], live: { ...f.live, busy: true } }, now + 3600_000) === null);
  check("A1. an older Helper still gives the newest step", nowOf({ id: "a", at: now, steps: [{ at: now, what: "Read: lanes.json", kind: "tool" }], plan: f.plan }, now)?.doing === "Reading lanes.json");
}
check("A2. plain words for a step", doingWords("Bash: Run the tests + 2 more") === "Run the tests" && doingWords("Edit: Pane.tsx") === "Changing Pane.tsx" && doingWords("said: hi") === "" && elapsed(200_000) === "3m 20s");
check("A2. words already in the chat are not shown twice", alreadySaid("**All five** run.", ["All five run."]) && !alreadySaid("New words", ["All five run."]));
{
  const dir = mkdtempSync(join(tmpdir(), "coordchat-")), h = join(dir, "handovers");
  mkdirSync(join(h, "open"), { recursive: true });
  const a = iso(now - 60_000), b = iso(now - 40_000), c = iso(now - 20_000);
  writeFileSync(join(h, "console-presses.json"), JSON.stringify([{ at: a, kind: "say", readAt: b }, { at: b, kind: "markup" }, { at: c, kind: "note" }, { at: c, kind: "model" }]));
  writeFileSync(join(h, "open", "anvil-brief.md"), `Said (${b}):\n> words`);
  const notes = readNotes(dir);
  check("A3. notes: read from its row, taken from the brief that quotes it; other presses left out", notes.length === 3 && notes[0].readAt === b && notes[1].took.join() === "ANVIL" && !notes[2].readAt && !notes[2].took.length, JSON.stringify(notes));
  check("A3. each sent note finds its own press", noteWhere(iso(Date.parse(a) + 80), notes).stage === "read" && noteWhere(iso(Date.parse(b) + 900), notes).stage === "taken" && noteWhere(iso(Date.parse(c) + 5), notes).stage === "sent" && noteWhere(iso(now - 3600_000), notes).stage === "sent");
}
{
  const st = [{ i: 0, words: "one" }, { i: 1, words: "two" }, { i: 3, words: "later" }];
  const p = pointBack("same as ", "same as ^", 9, 2, st);
  check("A4. ^ is the note before the one being written, never a later one", p?.text === "same as [note 2] " && p.words === "two" && p.caret === p.text.length, JSON.stringify(p));
  check("A4. ^ again goes one further back; none before, or inside a word, it stays", pointBack("[note 2] ", "[note 2] ^", 10, 2, st)?.token === "[note 1]" && pointBack("", "^", 1, 0, st) === null && pointBack("x2", "x^2", 2, 2, st) === null);
}
check("A5. Alt+1 to Alt+0 rate 1 to 10, a plain digit does not", altScore({ altKey: true, code: "Digit3" }) === 3 && altScore({ altKey: true, code: "Digit0" }) === 10 && altScore({ altKey: false, code: "Digit3" }) === null);
check("A5. a rating says what to do next", /3\/10.*Do not write replies like it.*too long/.test(rateWords(3, iso(now), "I'll tell you", "too long")));

{
  const six = cutMass(6), seven = cutMass(7), whole = areaOf(cutMass(1)[0].points), same = six.filter((c, i) => JSON.stringify(c.points) === JSON.stringify(seven[i].points)).length;
  check("A6. a new note splits one piece, the rest stay, and the pieces always make the whole shape", same === 5 && Math.abs(seven.reduce((s, c) => s + c.area, 0) - whole) < 1 && Math.min(...cutMass(40).map((c) => c.area)) > 50, String(same));
  check("A6. big while notes wait, small beside its words; a read one leaves a gap until the next note", massHeight(8, false) > 150 && massHeight(8, true) < 60 && nextOrder(["a", "b"], ["b"]).join() === "a,b" && nextOrder(["a", "b"], ["b", "c"]).join() === "b,c" && nextOrder(["a"], []).length === 0);
  check("A7. a run of log lines is its newest and a count", foldLogs(["them", "log", "log", "log", "you", "log"]).join() === "0,-1,-1,2,0,0");
}

const BASE = process.argv[2];
if (!BASE) done();

/* ------------------------------------------------------------------ part B */
const coord = FEED.coordinators[0].chats[0], lane = FEED.coordinators[0].chats[2];
coord.messages = [{ at: iso(now - 3600_000), text: "An older reply of mine." }, { at: iso(now - 600_000), text: "I will tell you what landed on your next message." }];
delete coord.whole;
FEED.decisions.push(
  { id: "q-lane", about: lane.name, owner: lane.id, question: "Which bubble shape do you want for the notes that rise over the line while you type a long prompt?", what: "The shape only.", options: [{ key: "a", label: "Round" }, { key: "b", label: "Square" }, { key: "c", label: "Cloud" }, { key: "d", label: "None" }], askedAt: iso(now - 900_000) },
  { id: "q-coord", about: coord.name, owner: coord.id, question: "Start the guns first?", options: [{ key: "a", label: "Yes" }, { key: "b", label: "No" }], askedAt: iso(now - 300_000) },
);
const T = { ok: true, now, notes: [], chats: [{ id: coord.id, total: 1, out: 1, at: now, turns: [{ n: 1, at: now - 200_000, by: "J", tokens: 1, steps: 1 }], steps: [{ at: now, tokens: 1, out: 1, kind: "tool", what: "SendMessage", turn: 1 }],
  plan: { at: now, done: false, items: [{ content: "Start five chats", status: "completed" }, { content: "Re-read every note", status: "in_progress" }, { content: "Leave start cards", status: "pending" }] },
  live: { said: "I'm only writing the new briefs and sending the running chats their additions.", saidAt: now, doing: "SendMessage", doingAt: now, turnAt: now - 200_000, busy: true } }] };
const answers = { "/lanes/tokens": T, "/lanes/watch": { ok: true, now, chats: { [coord.id]: { spent: null, helpers: [], ask: { ask: "Switch this chat, then say go?", recap: "Nothing has been audited yet.", options: ["Go", "Not now"], at: now - 60_000 } } }, jobs: [] } };
const { browser, page, errors, shoot, rectOf, posts } = await openPanel(BASE, process.argv[3] ?? null, { kept: false, answers });
const P = "[data-agents-left] ";
try {
  await page.context().route("**/api/lanes/tokens", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(T) }));
  const n = (sel) => page.locator(P + sel).count();
  check("B1. the chats' panes hold no question, and nothing is in a red dashed box", (await n("[data-manager-column-body] [data-small-ask]")) === 0 && (await n("[data-pane-asks]")) === 0 && (await n("[data-manager-carried]")) === 0);
  /* A chat's cube count opens its row in the coordinator's chat. */
  const cube = page.locator(`${P}[data-manager-pane="${lane.id}"] [data-manager-cube]`).first();
  if (await cube.count()) { await cube.click(); await page.waitForTimeout(900); check("B1. a chat's cube opens its question in the coordinator's chat", (await page.locator(`${P}[data-small-ask="q-lane"]`).getAttribute("data-open")) === "1"); await page.locator(`${P}[data-small-ask="q-lane"] [data-small-ask-title]`).click(); }
  else await page.locator(P + "[data-plus-key], " + P + "[data-terminal-plus]").first().click();
  await page.locator(P + "[data-coord-live]").waitFor({ timeout: 15_000 });
  await page.waitForTimeout(2500);

  check("B2. its words typed in whole", /sending the running chats their additions\.$/.test(await page.locator(P + "[data-coord-said]").innerText()));
  check("B2. its task list: one ticked, one turning, one waiting", (await page.locator(P + "[data-coord-live] [data-coord-task]").evaluateAll((l) => l.map((e) => e.dataset.coordTask).join())) === "completed,in_progress,pending");
  const t1 = await page.locator(P + "[data-coord-elapsed]").innerText(); await page.waitForTimeout(1200);
  check("B2. what it does now, with the time running", /Messaging another chat/.test(await page.locator(P + "[data-coord-doing]").innerText()) && t1 !== (await page.locator(P + "[data-coord-elapsed]").innerText()), t1);
  T.chats[0].plan.items[1].status = "completed"; T.chats[0].plan.items[2].status = "in_progress"; T.chats[0].live.doing = "Read: lanes.json";
  await page.waitForTimeout(6500);
  check("B2. the list ticks and the words shift as it works", (await page.locator(P + "[data-coord-live] [data-coord-task=completed]").count()) === 2 && /Reading lanes\.json/.test(await page.locator(P + "[data-coord-doing]").innerText()));
  T.chats[0].steps = [{ at: now - 300_000, what: "Read: old.md", kind: "tool" }, { at: now - 150_000, what: "Read: lanes.json", kind: "tool" }, { at: now - 60_000, what: "Write: mkproject.mjs", kind: "tool" }].map((s) => ({ ...s, tokens: 1, out: 1, turn: 1 }));
  await page.waitForTimeout(5600);
  await page.locator(P + "[data-coord-steps-key]").click();
  const st = await page.locator(P + "[data-coord-steps] > li").allInnerTexts();
  check("B2. the arrow opens this turn's steps, no older ones", st.length === 2 && /Reading lanes\.json/.test(st[0]) && /Writing mkproject\.mjs/.test(st[1]), JSON.stringify(st));
  await shoot("1-live");
  await page.locator(P + "[data-coord-steps-key]").click();
  check("B2. and shuts them", (await page.locator(P + "[data-coord-steps]").count()) === 0);

  const hs = await page.locator(P + "[data-small-ask]").evaluateAll((l) => l.map((e) => ({ id: e.dataset.smallAsk, h: e.getBoundingClientRect().height, over: e.scrollWidth - e.clientWidth })));
  check("B3. every question is one small row (under 80 px), once", hs.length === 5 && hs.every((x) => x.h < 80 && x.over <= 0), JSON.stringify(hs));
  const turn = page.locator(P + "[data-turn-ask]").first();
  await turn.locator("[data-small-ask-title]").click(); await turn.locator("[data-small-ask-edit=Go]").click();
  await page.waitForTimeout(150);
  await page.keyboard.type(", on Sonnet"); await page.keyboard.press("Enter"); await page.waitForTimeout(500);
  check("B3. an answer is changed before it goes", posts.some((p) => p.kind === "say" && p.target === coord.id && p.text === "Go, on Sonnet"), JSON.stringify(posts.at(-1)));
  const q = page.locator(`${P}[data-small-ask="q-coord"]`);
  await q.locator("[data-small-ask-option=a]").click(); await q.locator("[data-small-ask-send]").click(); await page.waitForTimeout(500);
  check("B3. a letter and Send answer a question", posts.some((p) => p.id === "q-coord" && p.answer === "a"), JSON.stringify(posts.at(-1)));

  /* Rating. */
  const newest = page.locator(P + "[data-reply-rate-open]");
  await page.locator(P + "[data-terminal-line]").focus();
  await page.keyboard.press("Alt+3"); await page.waitForTimeout(500);
  check("B4. Alt+3 in the line rates the newest reply, the line left alone", (await newest.getAttribute("data-reply-score")) === "3" && posts.some((p) => p.kind === "note" && /rated your reply 3\/10/.test(p.text) && /what landed/.test(p.text)) && (await page.locator(P + "[data-terminal-line]").inputValue()) === "");
  await page.locator(P + "[data-reply-why]").fill("say what is live"); await page.keyboard.press("Enter"); await page.waitForTimeout(400);
  check("B4. his why goes with it", posts.some((p) => /J's words on it: say what is live/.test(p.text ?? "")));
  await page.locator(P + "[data-reply-rate] button[title='Rate this reply']").first().click();
  check("B4. an older reply opens its own ten", (await page.locator(P + "[data-reply-rate-open]").count()) === 1 && (await newest.getAttribute("data-reply-score")) === "");

  /* A part of a question can be selected and commented on. */
  await page.locator(`${P}[data-small-ask="q-lane"] [data-small-ask-title]`).evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
  await page.waitForTimeout(300);
  check("B5. selected words of a question can be noted on, for the chat that asks", (await page.locator(`[data-quote-comment="${lane.id}"]`).count()) === 1);
  await page.evaluate(() => getSelection().removeAllRanges());

  /* Notes: sent, read, taken; and ^. */
  const line = page.locator(P + "[data-terminal-line]");
  await line.focus(); await page.keyboard.type("make the slate grey"); await page.keyboard.press("Enter"); await page.waitForTimeout(700);
  const mine = page.locator(P + "[data-void-line=you]", { hasText: "make the slate grey" }).locator("xpath=following-sibling::li[1]").locator("[data-note-ticks]");
  check("B6. a sent note says it waits, under it in the chat", (await mine.getAttribute("data-note-ticks")) === "sent");
  const at = await page.evaluate(() => JSON.parse(localStorage.getItem("polio.sentNotes.v1")).at(-1).at);
  check("B9. with the chat open no notes box stands over its words", (await page.locator("[data-note-stack]").count()) === 0);
  const mass = page.locator(P + "[data-note-mass]");
  check("B9. the waiting note is a piece of the shape, in its own colour", (await mass.getAttribute("data-note-mass")) === "1" && (await mass.locator("[data-mass-piece]").count()) === 1);
  await line.focus(); await page.keyboard.type("and the wood darker"); await page.keyboard.press("Enter"); await page.waitForTimeout(900);
  const inks = await mass.locator("[data-mass-piece]").evaluateAll((l) => l.map((e) => e.dataset.massInk));
  check("B9. the next note splits it, in another colour", inks.length === 2 && inks[0] !== inks[1], inks.join());
  await mass.locator("[data-mass-piece]").first().hover();
  check("B9. pointing at a piece shows its words", /make the slate grey/.test(await mass.locator("[data-mass-words]").innerText()));
  const apart = await page.evaluate(() => { const b = (s) => document.querySelector("[data-agents-left] " + s)?.getBoundingClientRect(); const m = b("[data-note-mass]"), d = b("[data-coord-doing]"), t = b("[data-void-keys]"); return { under: m.top - d.bottom, over: t.top - m.bottom }; });
  const clear = await page.evaluate(() => { const b = (s) => document.querySelector("[data-agents-left] " + s)?.getBoundingClientRect(); const w = b("[data-mass-words]"), k = b("[data-void-keys]"); return w && w.bottom <= k.top + 1; });
  check("B9. those words stand whole over the keys", clear === true);
  check("B9. the shape is in the chat's flow: under its words, over the keys, on neither", apart.under >= 0 && apart.over >= 0, JSON.stringify(apart));
  await shoot("2-mass");
  const at2 = await page.evaluate(() => JSON.parse(localStorage.getItem("polio.sentNotes.v1")).at(-1).at);
  T.notes.push({ at: iso(Date.parse(at2) - 30), took: [] });
  await page.evaluate(() => { window.__flew = 0; new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) if (n.dataset?.massFlying) window.__flew++; }).observe(document.body, { childList: true }); });
  T.notes.push({ at: iso(Date.parse(at) - 40), readAt: iso(Date.now()), took: [] }); await page.locator(P + "[data-coord-landed]").waitFor({ timeout: 9000 }).catch(() => {});
  const fl = { flew: await page.evaluate(() => window.__flew), landed: await page.locator(P + "[data-coord-landed]").getAttribute("data-coord-landed", { timeout: 500 }).catch(() => null), left: await mass.getAttribute("data-note-mass") };
  check("B9. once read, its piece flies into the coordinator's words and lands as its number", fl.flew === 1 && /^N\d+$/.test(fl.landed ?? "") && fl.left === "1", JSON.stringify(fl));
  await shoot("2b-landed");
  check("B6. read by the coordinator, it turns read", (await mine.getAttribute("data-note-ticks")) === "read");
  T.notes[1].took = [lane.code]; await page.waitForTimeout(6000);
  check("B6. then it names the chat that took it", (await mine.getAttribute("data-note-took")) === lane.code && new RegExp(lane.code).test(await mine.innerText()));
  await shoot("2-taken");
  await line.focus(); await page.keyboard.type("darker than ^"); await page.waitForTimeout(250);
  const place = await page.evaluate(() => JSON.parse(localStorage.getItem("polio.sentNotes.v1")).length);
  check("B7. ^ becomes the note before", (await line.inputValue()) === `darker than [note ${place}] `, await line.inputValue());
  await page.keyboard.press("Enter"); await page.waitForTimeout(600);
  check("B7. and is sent with that note's words", posts.some((p) => new RegExp(`darker than \\[note N${place}: "and the wood darker"\\]`).test(p.text ?? "")), JSON.stringify(posts.at(-1)));
  await line.focus(); await page.keyboard.press("Escape"); await page.waitForTimeout(500);
  const r = await rectOf(P + "[data-void-type-box]");
  await page.mouse.move(r.x + 30, r.b - 8, { steps: 4 }); await page.mouse.move(r.x + 40, r.b - 10, { steps: 2 });
  await page.locator("[data-note-stack]").waitFor({ timeout: 5000 }); await page.waitForTimeout(1500);
  check("B6. the note over the line shows the same", (await page.locator("[data-note-stack] [data-note-ticks=taken]").count()) >= 1);
  await shoot("3-notes");
  await page.locator(P + "[data-terminal-plus]").first().click();

  T.chats[0].live.busy = false; T.chats[0].plan.done = true; T.chats[0].plan.items.forEach((x) => { x.status = "completed"; });
  await page.waitForTimeout(6000);
  check("B8. its turn over, the list folds to one line", /3 of 3 done/.test(await page.locator(P + "[data-coord-live]").innerText()) && (await n("[data-coord-doing]")) === 0);
  check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 1600)); await shoot("fail"); } finally { await browser.close(); }
done();
