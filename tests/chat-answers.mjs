#!/usr/bin/env node
/**
 * 🔤 CHATTEXT Part 2, P2.1: A CHAT'S END-OF-TURN QUESTION AND ITS ANSWER BUTTONS IN THE BUILDER TERMINAL (J, 27 Nov
 * 2026: "can i put these buttons in the builder terminal that gives me all the options of answers?"; brief
 * Pleo/handovers/open/chattext-brief.md, Part 2).
 *
 *   A. the Helper reads the question from the chat's transcript: open after a wrap-up with an `ask`, closed by J's next
 *      message or a wrap-up with none, never by a tool result; GET /lanes/watch carries it on the chat's row;
 *   B. the coordinator's terminal shows it with every answer as a button; a press sends that answer to that chat (a say
 *      press) and the question folds away; a chat the coordinator runs shows its own the same way.
 *
 *   npx next dev --webpack -p 3113
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/chat-answers.mjs http://localhost:3113 [shots-dir]
 *
 * Covers: helper/server/turnAsk.ts, helper/server/watch.ts, src/features/agents/watch/watch.ts,
 *         src/features/agents/panel/TurnAsk.tsx, src/features/agents/panel/MessageVoid.tsx
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checker, openPanel } from "./lib/bezel-panel.mjs";

const { check, done } = checker();

/* ------------------------------------------------------------------ part A: the Helper */
const A = await import("../helper/server/turnAsk.ts");
const W = await import("../helper/server/watch.ts");
const at = (m) => new Date(Date.UTC(2026, 10, 27, 23, m)).toISOString();
const wrap = (m, input) => JSON.stringify({ type: "assistant", timestamp: at(m), message: { role: "assistant", content: [{ type: "tool_use", id: `t${m}`, name: "mcp__ccd_turn__wrap_up", input }] } });
const result = (m) => JSON.stringify({ type: "user", timestamp: at(m), message: { role: "user", content: [{ type: "tool_result", tool_use_id: `t${m - 1}`, content: "Box shown." }] } });
const said = (m, text) => JSON.stringify({ type: "user", timestamp: at(m), message: { role: "user", content: [{ type: "text", text }] } });
const ASK = { recap: "Its model is not switched yet.", ask: "Switch it to Fable 5.2 in that chat's model menu?", actions: [{ label: "Done" }, { label: "Keep it on Opus" }, { action: "commit" }] };
const open = A.askInLines([said(1, "do it"), wrap(2, ASK), result(3)]);
check("A. a wrap-up with an ask is an open question, with its answers", open?.ask === ASK.ask && JSON.stringify(open.options) === JSON.stringify(["Done", "Keep it on Opus", "commit"]) && open.recap === ASK.recap && open.at === Date.parse(at(2)), JSON.stringify(open));
check("A. J's next message closes it", A.askInLines([wrap(2, ASK), result(3), said(5, "done")]) === null);
check("A. a later wrap-up with no ask closes it", A.askInLines([wrap(2, ASK), said(5, "go on"), wrap(8, { recap: "All done." })]) === null);
check("A. a path in its words stays on the PC", !/Users/.test(A.askInLines([wrap(2, { ask: "Open C:\\Users\\Josh\\x.md now?", actions: [] })])?.ask ?? "Users"));

const root = mkdtempSync(join(tmpdir(), "chat-answers-"));
try {
  const pleo = join(root, "Pleo"), projects = join(root, "projects");
  mkdirSync(join(pleo, "agents", "hooks", "sessions"), { recursive: true });
  mkdirSync(join(projects, "C--Pleo"), { recursive: true });
  const sid = "11111111-2222-4333-8444-555555555555", row = "local_aaaaaaaa-0000-4000-8000-000000000000";
  writeFileSync(join(pleo, "agents", "hooks", "sessions", `${sid}.json`), JSON.stringify({ session_id: sid, hostId: row, lastSeen: new Date().toISOString() }));
  writeFileSync(join(projects, "C--Pleo", `${sid}.jsonl`), [said(1, "do it"), wrap(2, ASK), result(3), ""].join("\n"));
  const r = W.readWatch({ pleo, projects });
  check("A. GET /lanes/watch carries the open question on the chat's row", r.chats[row]?.ask?.ask === ASK.ask && r.chats[row].ask.options.length === 3, JSON.stringify(r.chats[row]?.ask ?? null));
} finally { rmSync(root, { recursive: true, force: true }); }

/* ------------------------------------------------------------------ part B: the Builder */
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) done();
const { browser, page, errors, shoot, posts } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const L = "[data-agents-left] ";
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const C25 = { id: "local_00000025-0000-4000-8000-000000000000", name: "Coordinator 25", lane: "coordinator-25", state: "work", kind: "coordinator", code: "C25", emoji: "🧭", lastSeen: ago(2), turns: 1, messages: [...Array.from({ length: 30 }, (_, i) => ({ at: ago(200 - i * 6), text: `Step ${i + 1}: a long enough line from the coordinator to wrap over two lines of the terminal box.` })), { at: ago(3), text: "Tell me done once you've switched it." }] };
const CHAT = { id: "local_00000030-0000-4000-8000-000000000000", name: "DOWNLOAD", code: "DOWNLOAD", emoji: "📥", lane: "download", state: "work", kind: "lane", runBy: C25.id, area: "Builder", note: "Working on download.", lastSeen: ago(3), turns: 1 };
/* 🔤 Part 4: a chat whose own coordinator has finished (as INFOLINE under C29 on 27 Nov): its question shows here too. */
const C29 = { id: "local_00000029-0000-4000-8000-000000000000", name: "Coordinator 29", code: "C29", lane: "coordinator-29", state: "done", kind: "coordinator", lastSeen: ago(300), turns: 1 };
const ORPHAN = { id: "local_00000041-0000-4000-8000-000000000000", name: "INFOLINE", code: "INFOLINE", emoji: "📊", lane: "infoline", state: "work", kind: "lane", runBy: C29.id, lastSeen: ago(20), turns: 1,
  messages: [{ at: ago(21), text: "Six model marks are ready to look at. A is real planets by size; B to F are the other attempts, each a little bolder than the one before." }] };
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C25, CHAT, C29, ORPHAN] }] };
const feedBody = JSON.stringify({ feed: FEED, beats: [], now: Date.now() });
const cors = { "access-control-allow-origin": new URL(BASE).origin, vary: "Origin" };
const WATCH = { ok: true, now: Date.now(), jobs: [], chats: {
  [C25.id]: { spent: null, helpers: [], ask: { ask: ASK.ask, recap: ASK.recap, options: ["Done", "Keep it on Opus"], at: Date.now() - 60_000 } },
  [CHAT.id]: { spent: null, helpers: [], ask: { ask: "Ship the download card now?", recap: "", options: ["Yes, ship it"], at: Date.now() - 600_000 } },
  [ORPHAN.id]: { spent: null, helpers: [], ask: { ask: "Which of the six model marks do you pick?", recap: "Six attempts at the model mark, from close to bold, are in the round.", options: ["A, real planets", "More attempts"], at: Date.now() - 900_000 } },
} };
await page.route("http://127.0.0.1:47821/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: feedBody }));
await page.route("http://127.0.0.1:47821/lanes/watch", (r) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(WATCH) }));
await page.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: feedBody }));
try {
  await page.reload();
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 90_000 });
  if (!(await page.locator(`${L}[data-terminal-line]`).isVisible().catch(() => false))) await page.locator("[data-agents-key]").first().click();
  await page.locator(`${L}[data-terminal-line]`).waitFor({ timeout: 60_000 });
  if (!(await page.locator(`${L}[data-void-lines]`).isVisible().catch(() => false))) await page.locator(`${L}[data-terminal-toggle]`).click();
  const card = page.locator(`${L}[data-turn-ask="${C25.id}"]`);
  await card.waitFor({ timeout: 20_000 }).catch(() => {});
  await shoot("answers-1");
  const seen = await page.evaluate(() => [...document.querySelectorAll("[data-agents-left] [data-turn-ask]")].map((c) => ({ id: c.getAttribute("data-turn-ask"), q: c.querySelector("[data-turn-ask-question]")?.textContent, options: [...c.querySelectorAll("[data-turn-ask-option]")].map((b) => b.textContent) })));
  const byId = Object.fromEntries(seen.map((x) => [x.id, x]));
  check("B. the coordinator's question shows in its terminal", byId[C25.id]?.q === ASK.ask, JSON.stringify(seen));
  check("B. with every answer as a button", JSON.stringify(byId[C25.id]?.options) === JSON.stringify(["Done", "Keep it on Opus"]), JSON.stringify(byId[C25.id]?.options));
  check("B. a chat it runs shows its own question too; oldest first, as the messages are", byId[CHAT.id]?.options[0] === "Yes, ship it" && seen.map((x) => x.id).join() === [ORPHAN.id, CHAT.id, C25.id].join(), JSON.stringify(seen.map((x) => x.id.slice(6, 14))));
  /* 🔤 Part 4 */
  const orphan = page.locator(`${L}[data-turn-ask="${ORPHAN.id}"]`);
  check("P4.1 a chat whose coordinator finished shows its question here too", (await orphan.count()) === 1 && JSON.stringify(await orphan.locator("[data-turn-ask-option]").allInnerTexts()) === JSON.stringify(["A, real planets", "More attempts"]));
  const recap = await orphan.locator("[data-turn-ask-recap]").evaluate((el) => ({ text: el.textContent, ws: getComputedStyle(el).whiteSpace }));
  check("P4.3 its end-of-turn recap shows whole", recap.text.startsWith("Six attempts") && recap.ws === "pre-wrap", JSON.stringify(recap));
  const reply = orphan.locator("[data-turn-ask-reply]");
  const r0 = await reply.evaluate((el) => ({ h: el.getBoundingClientRect().height, state: el.getAttribute("data-turn-ask-reply") }));
  await reply.click();
  const r1 = await reply.evaluate((el) => ({ h: el.getBoundingClientRect().height, state: el.getAttribute("data-turn-ask-reply"), text: el.textContent }));
  check("P4.3 the chat's reply sits under its question, folded, whole when pressed", r0.state === "folded" && r1.state === "open" && r1.h > r0.h && /a little bolder/.test(r1.text), JSON.stringify({ r0, r1: { h: r1.h, state: r1.state } }));
  const link = await card.locator("[data-turn-ask-open]").getAttribute("href");
  check("P4.2 'Answer now in Claude' opens that very chat in the app", link === `claude://code/continue?session=${C25.id}`, link);
  const after = await card.locator("[data-turn-ask-after]").innerText();
  check("P4.2 the card says plainly what a press does", /saves your answer/.test(after) && /when you next message it/.test(after) && /open the chat/.test(after), after);
  await shoot("answers-p4");
  /* 🔤 Part 5 */
  const place = await page.evaluate(() => {
    const out = {};
    for (const c of document.querySelectorAll("[data-agents-left] [data-turn-ask]")) {
      const prev = c.previousElementSibling, inList = !!c.closest("[data-void-lines]"), inForm = !!c.closest("[data-void-input]");
      out[c.getAttribute("data-turn-ask")] = { inList, inForm, prev: prev?.getAttribute("data-void-at") ?? prev?.tagName ?? null, prevText: (prev?.textContent ?? "").slice(0, 30) };
    }
    return out;
  });
  check("P5.1 every question card is in the messages, none over the box he types in", Object.values(place).length === 3 && Object.values(place).every((x) => x.inList && !x.inForm), JSON.stringify(place));
  /* Where each should be: after the last of the coordinator's messages written before its question was asked. */
  const lastBefore = (t) => C25.messages.filter((m) => Date.parse(m.at) <= t).pop()?.at;
  const want = { c25: lastBefore(WATCH.chats[C25.id].ask.at), orphan: lastBefore(WATCH.chats[ORPHAN.id].ask.at) };
  check("P5.1 each sits where it was asked: after the last line written before it", place[C25.id]?.prev === want.c25 && place[ORPHAN.id]?.prev === want.orphan && want.c25 !== want.orphan, JSON.stringify({ got: { c25: place[C25.id]?.prev, orphan: place[ORPHAN.id]?.prev }, want }));
  const scrolls = await page.locator(`${L}[data-void-lines]`).evaluate((el) => {
    const card = el.querySelector("[data-turn-ask]"), t0 = card.getBoundingClientRect().top;
    el.scrollTop -= 200;
    return { moved: Math.round(card.getBoundingClientRect().top - t0) };
  });
  check("P5.1 a card scrolls with the text", scrolls.moved > 150, JSON.stringify(scrolls));
  await page.locator(`${L}[data-void-lines]`).evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await page.waitForTimeout(200);
  const jump = page.locator(`${L}[data-ask-jump]`);
  check("P5.2 an arrow at the terminal's edge counts the open questions", (await jump.getAttribute("data-ask-jump")) === "3" && (await jump.locator("[data-ask-jump-count]").innerText()) === "3");
  const ups = [];
  for (let i = 0; i < 3; i++) {
    await jump.locator("[data-ask-jump-up]").click();
    await page.waitForTimeout(700);
    /* The card it went to (newest mark), and whether it is whole in view. */
    ups.push(await page.evaluate(() => { const l = document.querySelector("[data-agents-left] [data-void-lines]").getBoundingClientRect(); const c = [...document.querySelectorAll("[data-agents-left] [data-turn-ask][data-turn-ask-shown]")].sort((a, b) => Number(b.getAttribute("data-turn-ask-shown")) - Number(a.getAttribute("data-turn-ask-shown")))[0]; if (!c) return null; const r = c.getBoundingClientRect(); return r.top >= l.top - 2 && r.bottom <= l.bottom + 2 ? c.getAttribute("data-turn-ask").slice(6, 14) : `${c.getAttribute("data-turn-ask").slice(6, 14)} out of view`; }));
  }
  check("P5.2 up goes to the next question up, then the one before (newest first)", ups[0] === C25.id.slice(6, 14) && ups[1] === CHAT.id.slice(6, 14) && ups[2] === ORPHAN.id.slice(6, 14), JSON.stringify(ups));
  await jump.locator("[data-ask-jump-down]").click();
  await page.waitForTimeout(700);
  const down = await page.evaluate(() => { const l = document.querySelector("[data-agents-left] [data-void-lines]").getBoundingClientRect(); const c = [...document.querySelectorAll("[data-agents-left] [data-turn-ask][data-turn-ask-shown]")].sort((a, b) => Number(b.getAttribute("data-turn-ask-shown")) - Number(a.getAttribute("data-turn-ask-shown")))[0]; const r = c.getBoundingClientRect(); return { id: c.getAttribute("data-turn-ask").slice(6, 14), inView: r.top >= l.top - 2 && r.bottom <= l.bottom + 2 }; });
  check("P5.2 down comes back to the next one below", down.id === CHAT.id.slice(6, 14) && down.inView, JSON.stringify(down));
  await jump.locator("[data-ask-jump-down]").click();
  await jump.locator("[data-ask-jump-down]").click();
  await page.waitForTimeout(800);
  const atEnd = await page.locator(`${L}[data-void-lines]`).evaluate((el) => Math.round(el.scrollHeight - el.scrollTop - el.clientHeight));
  check("P5.2 past the newest question, down goes back to the newest line", atEnd < 30, String(atEnd));
  await page.locator(`${L}[data-void-lines]`).evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await page.waitForTimeout(300);
  await card.locator("[data-turn-ask-option='Keep it on Opus']").click();
  await page.waitForTimeout(800);
  const p = posts.filter((x) => x.path === "/lanes/press").pop();
  check("B. a press sends that answer to that chat, as Send does", p?.kind === "say" && p.target === C25.id && p.text === "Keep it on Opus", JSON.stringify(p ?? null));
  check("B. and the open card goes", (await card.count()) === 0);
  const folded = page.locator(`${L}[data-void-lines] [data-turn-ask-done="${C25.id}"]`);
  const fb = await folded.boundingBox().catch(() => null);
  check("P5.3 in its place, one line: Answered: Keep it on Opus", (await folded.count()) === 1 && /Answered: Keep it on Opus/.test(await folded.innerText()) && !!fb && fb.height < 24, JSON.stringify(fb));
  check("P5.2 the count goes down by one", (await page.locator(`${L}[data-ask-jump]`).getAttribute("data-ask-jump")) === "2");
  const line = await page.locator(`${L}[data-void-line='you']`).last().innerText().catch(() => "");
  check("B. his answer shows in the terminal as his line", /Keep it on Opus/.test(line), line);
  await page.locator(`${L}[data-turn-ask="${CHAT.id}"] [data-turn-ask-option='Yes, ship it']`).click();
  await page.waitForTimeout(800);
  const p2 = posts.filter((x) => x.path === "/lanes/press").pop();
  check("B. the chat's answer goes to that chat", p2?.target === CHAT.id && p2.text === "Yes, ship it", JSON.stringify(p2 ?? null));
  await shoot("answers-2");
  check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 300)); }
finally { await browser.close(); }
done();
