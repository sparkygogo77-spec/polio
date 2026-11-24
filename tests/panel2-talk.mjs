#!/usr/bin/env node
/**
 * 🎛️ PANEL2 part 2 (J's Builder mark-up, 24 Nov 2026, presses 18:44:32Z and 18:48:32Z; brief
 * Pleo/handovers/open/panel2-brief.md, items 10 to 13), against a stand-in Helper:
 *
 *   10. J's own message in the coordinator's conversation is folded to one line; open, each edit is its own line that
 *       opens alone; no "Line across" / "Circle round" words; an edit said twice shows once;
 *   11. − and + (and Ctrl and the wheel) size the conversation's text; the size is kept; a chat's own terminal follows;
 *   12. the question pictures and rounds sit at the end of the conversation, not in a strip above the line; a chat's
 *       memory row sits at the end of its own conversation, not in its head;
 *   13. no "Saved on your PC…" line over the terminal line after a send.
 *
 *   node --import file:///C:/Users/that_/Downloads/Pleo-laptop/Pleo/shared/pw-args.mjs tests/panel2-talk.mjs http://localhost:3166 [shots-dir]
 *
 * Covers: src/features/agents/coordpanel/talk.tsx, src/features/agents/panel/MessageVoid.tsx, src/features/agents/panel/Boxes.tsx,
 * src/features/agents/AgentsManager.tsx (the chat card's pill row)
 */
import { checker, openPanel, ROUND } from "./lib/bezel-panel.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3166").replace(/\/$/, "");
const { check, done } = checker();
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C25 = { id: uid(25), name: "Coordinator 25", lane: "coordinator-25", code: "C25", emoji: "🧭", kind: "coordinator", state: "work", lastSeen: ago(1), turns: 1, whole: ["I'll tell you what landed on your next message."] };
const CHAT = { id: uid(31), name: "POLISH2", lane: "polish2", code: "POLISH2", kind: "lane", state: "work", runBy: C25.id, area: "Builder", lastSeen: ago(2), turns: 1, note: "Working on polish2.", steps: 40, budget: 120,
  messages: [{ at: ago(9), text: "Started on the head." }, { at: ago(4), text: "The head is built; testing it now." }], history: [{ at: ago(9), text: "Read the brief" }, { at: ago(5), text: "Edited AgentsManager.tsx" }] };
const FEED = { decisions: [], merges: [], checks: [], iterations: [ROUND], coordinators: [{ id: "c", name: "Coordinator", chats: [C25, CHAT] }] };
const NOTE = [
  "lets tidy the panel",
  '1. Line across "Orbit · 20 chats", "Show chats by colour" +5: "bring the chat colour filter down into the pane"',
  '2. Circle round "C26": "make C26 renamable"',
  '3. Circle round "C26": "make C26 renamable"',
  '4. Line across "Say something to C26": "remove warning now"',
].join("\n");
const SAID = [{ at: ago(3), kind: "say", text: NOTE, to: C25.id }];

const { browser, page, errors, shoot, posts } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
try {
  const ctx = page.context();
  const cors = { "access-control-allow-origin": new URL(BASE).origin, vary: "Origin" };
  await ctx.route("http://127.0.0.1:47821/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await page.evaluate((said) => { localStorage.setItem("polio.manager.said", JSON.stringify(said)); localStorage.removeItem("polio.agents.convZoom"); }, SAID);
  await page.reload();
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 });
  if (!(await page.locator("[data-agents-left] [data-terminal-line]").count())) await page.locator("[data-agents-key]").first().click();
  await page.locator("[data-agents-left] [data-terminal-line]").waitFor({ timeout: 60_000 });
  await page.locator(`[data-agents-left] [data-manager-pane="${CHAT.id}"]`).waitFor({ timeout: 30_000 });
  await page.waitForTimeout(800);

  /* 12. (lane chat) the memory row is not in the chat's head; it is at the end of its conversation. */
  const pane = `[data-agents-left] [data-manager-pane="${CHAT.id}"]`;
  const headPill = await page.locator(`${pane} [data-manager-pane-head] [data-manager-pill]`).count();
  check("12. a chat's memory row is not in its head", headPill === 0, String(headPill));
  await page.locator(`${pane} [data-manager-say]`).click();
  await page.waitForTimeout(500);
  const end = await page.evaluate((sel) => { const t = document.querySelector(`${sel} [data-card-terminal]`); const last = t?.lastElementChild; return { terminal: !!t, lastIsPills: !!last?.hasAttribute("data-card-pills"), pill: !!last?.querySelector("[data-manager-pill]") }; }, pane);
  check("12. it sits at the very end of the chat's conversation", end.terminal && end.lastIsPills && end.pill, JSON.stringify(end));

  /* Open the coordinator's send screen. */
  await page.locator("[data-terminal-plus]").click();
  await page.waitForTimeout(600);
  await shoot("talk-1");

  /* 10. J's note: folded, then each edit alone. */
  const you = page.locator("[data-agents-left] [data-void-line='you']").last();
  const shut = await you.evaluate((li) => ({ state: li.querySelector("[data-you-note]")?.getAttribute("data-you-note"), text: li.textContent ?? "", h: Math.round(li.getBoundingClientRect().height) }));
  check("10. J's message is folded to one short line", shut.state === "shut" && shut.h <= 50 && /lets tidy the panel/.test(shut.text) && /3 edits/.test(shut.text), JSON.stringify(shut));
  await you.locator("[data-you-fold]").click();
  const opened = await you.evaluate((li) => ({ edits: li.querySelectorAll("[data-you-edit]").length, openOnes: li.querySelectorAll("[data-you-edit][data-open='1']").length, text: li.textContent ?? "" }));
  check("10. open, an edit said twice shows once, and none is open yet", opened.edits === 3 && opened.openOnes === 0, JSON.stringify(opened));
  check("10. no 'Line across' or 'Circle round' words", !/Line across|Circle round/.test(opened.text) && /make C26 renamable/.test(opened.text), opened.text.slice(0, 200));
  await you.locator("[data-you-edit='1'] button").click();
  const one = await you.evaluate((li) => ({ open: [...li.querySelectorAll("[data-you-edit][data-open='1']")].map((e) => e.getAttribute("data-you-edit")) }));
  check("10. a press opens that one edit alone", one.open.length === 1 && one.open[0] === "1", JSON.stringify(one));
  await you.locator("[data-you-edit='2'] button").click();
  const two = await you.evaluate((li) => [...li.querySelectorAll("[data-you-edit][data-open='1']")].map((e) => e.getAttribute("data-you-edit")));
  check("10. opening another folds the first", two.length === 1 && two[0] === "2", JSON.stringify(two));

  /* 11. Text size. */
  const size = () => page.evaluate(() => parseFloat(getComputedStyle(document.querySelector("[data-agents-left] [data-void-lines]")).fontSize));
  const before = await size();
  await page.locator("[data-void-zoom='in']").click();
  await page.locator("[data-void-zoom='in']").click();
  const bigger = await size();
  check("11. + makes the conversation's text bigger", bigger > before + 1.5, `${before} → ${bigger}`);
  const box = await page.locator("[data-agents-left] [data-void-lines]").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.keyboard.down("Control"); await page.mouse.wheel(0, 120); await page.keyboard.up("Control");
  await page.waitForTimeout(300);
  const wheeled = await size();
  check("11. Ctrl and the wheel make it smaller", wheeled < bigger, `${bigger} → ${wheeled}`);
  const kept = await page.evaluate(() => localStorage.getItem("polio.agents.convZoom"));
  check("11. the size is kept in this browser", kept === "1.1", String(kept));
  const card = await page.evaluate((sel) => parseFloat(getComputedStyle(document.querySelector(`${sel} [data-card-terminal]`)).fontSize), pane);
  check("11. a chat's own terminal follows the same size", Math.abs(card - 11 * 1.1) < 0.3, String(card));

  /* 12. (coordinator) the pictures and rounds at the end of the conversation, not a strip over the line. */
  const boxes = await page.evaluate(() => { const ol = document.querySelector("[data-agents-left] [data-void-lines]"); const form = document.querySelector("[data-agents-left] [data-void-input]"); const last = ol?.lastElementChild; return { inForm: form?.querySelectorAll("[data-void-boxes]").length, atEnd: !!last?.hasAttribute("data-void-boxes-end"), empty: last?.querySelectorAll("[data-void-box-kind='empty']").length, scroll: last ? getComputedStyle(last.querySelector("[data-void-boxes]")).overflowX : "" }; });
  check("12. the pictures sit at the end of the conversation", boxes.atEnd && boxes.inForm === 0, JSON.stringify(boxes));
  check("12. no sideways scroller and no empty boxes", boxes.empty === 0 && boxes.scroll !== "auto", JSON.stringify(boxes));

  /* 13. A send leaves no "Saved on your PC" line over the terminal line. */
  await page.locator("[data-agents-left] [data-terminal-line]").fill("thanks");
  await page.locator("[data-void-send='say']").click();
  await page.waitForTimeout(700);
  const sent = posts.some((p) => p.path === "/lanes/press" && p.kind === "say" && p.text === "thanks");
  await page.locator("[data-terminal-plus]").click();
  await page.waitForTimeout(400);
  const says = await page.evaluate(() => [...document.querySelectorAll("[data-agents-left] [data-void-says]")].map((e) => e.textContent ?? "").join(" | "));
  check("13. after a send, no 'Saved on your PC' line over the terminal line", sent && !/Saved on your PC/.test(says), JSON.stringify({ sent, says }));
  await shoot("talk-2");

  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 300)); }
finally { await browser.close(); }
done();
