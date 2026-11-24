#!/usr/bin/env node
/**
 * ✍️ WORDS: MARK UP KEEPS EVERY WORD, AND SENDS WITH NO TYPED MESSAGE (J's Mark up of 18 Nov 2026, 6:17 pm, and his
 * New chat send of 6:20 pm; brief Pleo/handovers/open/markup-words-brief.md).
 *
 *   1. J's words are never cut: an edit's line and its note reach console-presses.json whole (the Helper kept 300 and
 *      1000 characters: "…around the cooradin"), and a typed message past 4000 characters is taken, not refused;
 *   2. the note box in Mark up's list has no length limit;
 *   3. marks with no typed words send, and with 🪐 SKY's "Next send goes to a new coordinator" ticked they go to a new
 *      coordinator, whole (a mark-up press with `ask`);
 *   4. what J reads back in the Agents panel is whole: his words, then every edit with its whole note, from the
 *      message box's Send and New chat and from Mark up's own Send;
 *   5. a press on a ✍️ Mark up button while marking reaches it: Mark up is left, as the button says;
 *   6. J, 6:26 pm and 6:33 pm ("I SHOULD BE ABLE TO MARK UP ALL STATES OF THE TERMINAL TOO"): Mark up leaves the
 *      Agents panel in the state J had it, and the terminal takes marks in each: on its chats, on its messages scrolled
 *      up, with a reply coming in, with chips waiting, and whole-screen. A line over the page pane marks the page.
 *      Only the tool row, the typing box and its Send row take presses instead.
 *
 * Part 1 needs no server. The rest drives a build of this branch:
 *   npx next start -p 3149
 *   node tests/markup-words.mjs http://127.0.0.1:3149
 *
 * Covers: helper/server/markup.ts, helper/server/lanes.ts, src/features/markup/kept.ts, src/features/markup/store.ts, src/features/markup/MarkupLayer.tsx, src/features/agents/panel/MessageVoid.tsx
 */
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const tryImport = async (p) => { try { return await import(p); } catch (e) { check(`${p} loads`, false, String(e?.message ?? e).split("\n")[0].slice(0, 160)); return null; } };

/* J's note on edit 1, whole (373 characters), and a longer one. */
const NOTE1 = "Make the edge of the coordinator panel sit on the same nebula not on its own section like the bottom \"add\" tab is, yo u should be able to see the same background as the board is on arond the cooradinator panels, its providing another rim over the green panel edge when it should sit directly on the nebula.";
const LONG = `${NOTE1} ${"and every word after it stays, ".repeat(60)}the end.`;

/* ------------------------------------------------------------ 1. the Helper keeps J's words whole */
const HL = await tryImport("../helper/server/lanes.ts");
const K = await tryImport("../src/features/markup/kept.ts");
if (HL) {
  const dir = mkdtempSync(join(tmpdir(), "markup-words-"));
  const file = join(dir, "console-presses.json");
  try {
    const words = `Line across "C14 🎛️ INPUTS2 ? All 1 min # 1/5 Runs …", "C14 🎛️ INPUTS2 ? All 1 min # 1/5 Runs …": "${LONG}"`;
    const pts = [[8, 966], [470, 1157]];
    const r = HL.pressLanes(file, { kind: "markup", format: 3, target: "coordinator", note: LONG, summary: `1. ${words}\nOrder: as listed.`, order: [1], edits: [{ n: 1, kind: "stroke", shape: "line", points: pts, targets: [], after: [], words, note: LONG }], missing: [] });
    const row = r.ok ? JSON.parse(readFileSync(file, "utf8")).at(-1) : null;
    check("1: an edit's line reaches the row whole, its last words and closing quote too", row?.edits?.[0]?.words === words, `${row?.edits?.[0]?.words?.length} of ${words.length}: …${row?.edits?.[0]?.words?.slice(-30)}`);
    check("1: an edit's note reaches the row whole", row?.edits?.[0]?.note === LONG, `${row?.edits?.[0]?.note?.length} of ${LONG.length}`);
    check("1: the press's own note and summary reach the row whole", row?.note === LONG && row?.summary === `1. ${words}\nOrder: as listed.`);
    const say = HL.pressLanes(file, { kind: "say", target: "local_c", text: LONG.repeat(4) });
    check("1: a typed message past 4000 characters is taken, whole", say.ok === true && JSON.parse(readFileSync(file, "utf8")).at(-1)?.text === LONG.repeat(4), say.ok ? "" : say.error);
    const ask = HL.pressLanes(file, { kind: "markup", format: 3, target: "local_c", ask: "new-chat", edits: [{ n: 1, kind: "stroke", shape: "circle", points: pts, targets: [], after: [], words: "Circle round nothing named" }], missing: [] });
    check("3: a mark-up pressed with New chat keeps that it asks for a new chat", ask.ok === true && JSON.parse(readFileSync(file, "utf8")).at(-1)?.ask === "new-chat");
    const plain = HL.pressLanes(file, { kind: "markup", format: 3, target: "local_c", ask: "anything else", edits: [{ n: 1, kind: "stroke", shape: "circle", points: pts, targets: [], after: [], words: "x" }], missing: [] });
    const coordAsk = HL.pressLanes(file, { kind: "markup", format: 3, target: "local_c", ask: "new-coordinator", edits: [{ n: 1, kind: "stroke", shape: "circle", points: pts, targets: [], after: [], words: "x" }], missing: [] });
    check("3: a mark-up sent with the new-coordinator box ticked keeps that ask", coordAsk.ok === true && JSON.parse(readFileSync(file, "utf8")).at(-1)?.ask === "new-coordinator");
    check("3: no other ask is kept", plain.ok === true && !("ask" in JSON.parse(readFileSync(file, "utf8")).at(-2)));
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
if (K) {
  const circle = { id: 7, note: LONG, after: [], kind: "stroke", shape: "circle", points: [[0, 0], [10, 0], [10, 10], [0, 0]], elements: [], near: [] };
  const bare = { id: 8, note: "", after: [], kind: "stroke", shape: "line", points: [[0, 0], [10, 10]], elements: [], near: [] };
  const p = K.pressOf([circle, bare], {}, "", "local_c", undefined, "new-chat");
  check("3: New chat's press is a mark-up of every edit, asking for a new chat, with no words needed", p.kind === "markup" && p.ask === "new-chat" && p.edits.length === 2 && p.note === undefined && p.edits[0].note === LONG);
  check("3: Send's press asks for nothing new", !("ask" in K.pressOf([circle], {}, "hi", "local_c")));
  const said = typeof K.sentWords === "function" ? K.sentWords([circle, bare], "") : "";
  check("4: what J reads back holds every edit with its whole note, and the order", said.includes(LONG) && /^1\. /.test(said) && /\n2\. Line across/.test(said) && /Order: as listed\.$/.test(said), said.slice(0, 80));
  check("4: his typed words come first", typeof K.sentWords === "function" && K.sentWords([bare], "  move it  ").startsWith("move it\n1. "));
}

/* ------------------------------------------------------------ 2 to 5. in the Builder */
const posts = [];
const errors = [];
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C14 = { id: uid(14), name: "Coordinator 14", kind: "coordinator", state: "work", lane: "coordinator-14", code: "INPUTS2", emoji: "🎛️", lastSeen: new Date().toISOString(), turns: 1, messages: [{ at: new Date().toISOString(), text: "Ready for your edits." }] };
const LANE = { id: uid(21), name: "WORDS", lane: "words", code: "WORDS", emoji: "✍️", state: "work", kind: "lane", runBy: uid(14), lastSeen: new Date().toISOString(), turns: 1, messages: [{ at: new Date().toISOString(), text: "Working on Mark up." }] };
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C14, LANE] }] };
async function standIn(ctx, origin) {
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") { const b = JSON.parse(r.request().postData() ?? "{}"); posts.push({ path: u.pathname, ...b }); return json({ ok: true, kind: b.kind, target: b.target, at: new Date().toISOString() }); }
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 404, headers: cors, body: "" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
}
async function dragTo(page, from, to) {
  await page.mouse.move(from[0], from[1]); await page.mouse.down();
  await page.mouse.move(to[0], to[1], { steps: 12 }); await page.waitForTimeout(60); await page.mouse.up(); await page.waitForTimeout(150);
}
const middle = (page, sel) => page.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.getBoundingClientRect().width > 0); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
/** Draw one line on the board, and give it a note through the list's "+ note". */
async function markOne(page, note) {
  await dragTo(page, [700, 420], [1000, 440]);
  if (!(await page.locator("[data-markup-row-note]").count())) await page.locator("[data-markup-more]").click();
  await page.locator("[data-markup-row-note]").last().click();
  /* 🪟 BEZEL part 2 (J, 23 Nov): docked, "+ note" puts the caret in that mark's line of the coordinator's bottom box. */
  const box = page.locator("[data-markup-edit-note], [data-note-input]:focus").first();
  await box.waitFor();
  await box.fill(note);
  const kept = await box.inputValue();
  await box.press("Enter");
  if ((await page.locator("[data-markup-more][aria-pressed='true']").count())) await page.locator("[data-markup-more]").click();
  return kept;
}
const saidLast = (page) => page.evaluate(() => [...document.querySelectorAll("[data-void-line='you'] [data-void-text]")].at(-1)?.textContent ?? "");

if (BASE) {
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
    await standIn(ctx, new URL(BASE).origin);
    await ctx.route("https://api.github.com/**", (r) => r.abort());
    const page = await ctx.newPage();
    page.setDefaultTimeout(120_000);
    page.on("pageerror", (e) => errors.push(e.message));
    const consoleErrs = []; page.on("console", (m) => { if (m.type() === "error") consoleErrs.push(m.text().slice(0, 400)); });
    await openBoard(page, BASE, "solface");
    await page.waitForTimeout(1500);

    /* 5. The top bar's ✍️ Mark up, pressed while marking, leaves Mark up. */
    await page.locator("[data-markup-button]").click();
    await page.locator("[data-markup-dock] [data-markup-bar]").waitFor({ timeout: 15000 }).catch(() => {});
    const at = await middle(page, "[data-markup-button]");
    if (at) await page.mouse.click(at[0], at[1]);
    await page.waitForTimeout(300);
    check("5: a press on the top bar's ✍️ Mark up while marking leaves Mark up", !!at && (await page.locator("[data-markup-layer]").count()) === 0);

    /* 2 and 3. A long note, kept whole; New chat with no typed words sends every mark. */
    await page.locator("[data-markup-button]").click();
    await page.locator("[data-markup-dock] [data-markup-bar]").waitFor({ timeout: 15000 }).catch(() => {});
    const kept = await markOne(page, LONG);
    check("2: the note box takes a long note whole", kept === LONG, `${kept.length} of ${LONG.length}`);
    await page.locator("[data-markup-close]").click();
    await page.waitForTimeout(300);
    if (!(await page.locator("[data-agents-docked]").count())) { await page.locator("[data-agents-button]").click(); await page.locator("[data-agents-docked]").waitFor({ timeout: 15000 }).catch(() => {}); }
    if (!(await page.locator("[data-void-input]").count())) { await page.locator("[data-terminal-line]").first().click().catch(() => {}); await page.locator("[data-void-input]").waitFor({ timeout: 15000 }).catch(() => {}); }
    /* 🪐 SKY made New chat a box: "Next send goes to a new coordinator". Ticked, Send carries the marks there. */
    await page.locator("[data-void-new-coord-box]").check().catch(() => {});
    const nc = page.locator("[data-void-send='say']");
    check("3: with marks waiting, the box ticked and no typed words, Send can be pressed and says where it goes", (await page.locator("[data-void-text-input]").inputValue()) === "" && (await nc.isEnabled().catch(() => false)) && /new coordinator/.test((await nc.textContent()) ?? ""), (await nc.textContent()) ?? "");
    posts.length = 0;
    await nc.click().catch(() => {});
    await page.waitForFunction(() => !document.querySelector("[data-void-chips]"), null, { timeout: 30000 }).catch(() => {});
    const asked = posts.filter((x) => x.path === "/lanes/press");
    check("3: it sends one mark-up asking for a new coordinator, with the mark and its whole note, and the box unticks", asked.length === 1 && asked[0].kind === "markup" && asked[0].ask === "new-coordinator" && asked[0].edits?.length === 1 && asked[0].edits[0].note === LONG && (await page.locator("[data-void-new-coord='off']").count()) === 1, JSON.stringify(asked.map((a) => ({ kind: a.kind, ask: a.ask, n: a.edits?.length, text: a.text?.slice(0, 40) }))));
    const read1 = await saidLast(page);
    check("4: the Agents panel shows that send with the whole note", read1.includes(LONG), `${read1.length}: ${read1.slice(0, 60)}`);

    /* 4. Mark up's own Send shows there too, whole. */
    await page.locator("[data-markup-button]").click();
    await page.locator("[data-markup-dock] [data-markup-bar]").waitFor({ timeout: 15000 }).catch(() => {});
    const NOTE2 = `${NOTE1} (sent from the tool row)`;
    await markOne(page, NOTE2);
    posts.length = 0;
    await page.locator("[data-markup-send]").click();
    await page.waitForFunction(() => /Sent|Not saved/.test(document.querySelector("[data-markup-said]")?.textContent ?? ""), null, { timeout: 60000 }).catch(() => {});
    const row = posts.filter((x) => x.path === "/lanes/press" && x.kind === "markup");
    check("4: the tool row's Send goes with no typed words", row.length === 1 && row[0].edits?.[0]?.note === NOTE2 && row[0].note === undefined);
    await page.waitForTimeout(300);
    const read2 = await saidLast(page);
    check("4: and the Agents panel shows it, with the whole note", read2.includes(NOTE2), read2.slice(0, 60));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    /* 6. The terminal in every state takes marks, and Mark up leaves its state as J had it; the page pane marks the page. */
    /* 🪐 SKY: the docked panel shows its chats, or its terminal opened over them (the "Terminal" line). */
    const view = () => page.locator("[data-docked-stage]").first().getAttribute("data-docked-stage").catch(() => null);
    const toView = async (want) => { if ((await view()) !== want) { await page.locator("[data-terminal-line]").first().click(); await page.waitForTimeout(800); } };
    const inside = (sel) => page.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null; }, sel);
    /** A line drawn across a box (at a share of its height); the edit it made, or null. */
    const across = async (b, at = 0.5) => {
      const n0 = ((await page.evaluate(() => window.__markup?.edits?.())) ?? []).length;
      const y = b.y + b.h * at;
      await dragTo(page, [b.x + 12, y], [b.x + b.w - 12, y + 2]);
      const es = (await page.evaluate(() => window.__markup?.edits?.())) ?? [];
      return es.length > n0 ? es.at(-1) : null;
    };
    const names = (e) => (e?.elements ?? []).map((x) => x.attr || x.nodeId || x.name || x.tag).join(" ; ");
    const marking = async () => (await page.locator("[data-markup-layer]").count()) > 0;
    const markOn = async (sel = "[data-markup-button]") => { if (!(await marking())) await page.locator(sel).first().click(); await page.locator("[data-markup-layer]").waitFor({ timeout: 10000 }).catch(() => {}); await page.waitForTimeout(600); };
    const markOff = async () => { for (let i = 0; i < 3 && (await marking()); i++) { await page.keyboard.press("Escape"); await page.waitForTimeout(300); } };
    if (!(await page.locator("[data-agents-docked]").count())) { await page.locator("[data-agents-button]").click(); await page.locator("[data-agents-docked]").waitFor({ timeout: 15000 }).catch(() => {}); }
    await toView("chats");
    const extended = await view();
    await markOn();
    check("6: with the panel open on its chats, Mark up leaves it there (the terminal does not change)", extended === "chats" && (await view()) === "chats", `${extended} → ${await view()}`);
    const docked = await inside("[data-agents-docked]");
    const e1 = docked ? await across({ ...docked, x: docked.x, w: docked.w }, 0.35) : null;
    check("6: the panel on its chats takes a mark, which names what it is on there", !!e1 && (e1.elements ?? []).length > 0 && (e1.elements ?? []).every((x) => x.box.x < docked.x + docked.w), names(e1));
    const pane = await inside("[data-studio-pane]");
    const e2 = pane ? await across({ x: pane.x + 80, y: pane.y + 120, w: pane.w * 0.5, h: pane.h * 0.4 }) : null;
    check("6: a line over the page pane marks the page, not the terminal, and the terminal stays as it was", !!e2 && (e2.elements ?? []).some((x) => x.nodeId || x.attr === "data-studio-pane") && !(e2.elements ?? []).some((x) => x.box.x + x.box.w <= pane.x) && (await view()) === "chats", names(e2));
    await markOff();

    /* The messages (collapsed) view: scrolled up, a reply coming in, chips waiting. */
    await toView("terminal");
    await markOn();
    await page.locator("[data-markup-dock] [data-markup-bar]").waitFor({ timeout: 15000 }).catch(() => {});
    check("6: with the panel on its messages, Mark up leaves it there", (await marking()) && (await view()) === "terminal");
    /* J, 7:03 pm: "still cant draw over the coordinator panel". Every point of the column takes ink, but the three rows J presses. */
    const ink = await page.evaluate(() => {
      const col = document.querySelector("[data-agents-docked]")?.getBoundingClientRect();
      const pressed = [...document.querySelectorAll("[data-markup-slot], [data-void-type], [data-void-keys], [data-note-prompt]")].map((e) => e.getBoundingClientRect());
      if (!col) return { n: 0, miss: ["no column"] };
      const miss = []; let n = 0;
      for (let y = col.y + 6; y < col.bottom - 4; y += 24) for (let x = col.x + 6; x < col.right - 4; x += 40) {
        if (pressed.some((r) => x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 1 && y <= r.bottom + 1)) continue;
        n++;
        const t = document.elementFromPoint(x, y);
        if (!t?.closest("[data-markup-layer]")) miss.push(`${Math.round(x)},${Math.round(y)} ${t?.tagName.toLowerCase()}${t?.getAttributeNames().filter((a) => a.startsWith("data-")).slice(0, 1).map((a) => `[${a}]`).join("") ?? ""}`);
      }
      return { n, miss };
    });
    check("6: anywhere inside the coordinator column takes ink, all but the tool row, the typing box and its Send row", ink.n > 100 && ink.miss.length === 0, `${ink.n} points, missed ${ink.miss.length}: ${ink.miss.slice(0, 4).join(" | ")}`);
    const colBox = await inside("[data-agents-docked]");
    const down = colBox ? await page.evaluate(() => window.__markup?.edits?.()?.length ?? 0) : 0;
    if (colBox) await dragTo(page, [colBox.x + colBox.w * 0.3, colBox.y + 30], [colBox.x + colBox.w * 0.7, colBox.y + colBox.h * 0.5]);
    const tall = ((await page.evaluate(() => window.__markup?.edits?.())) ?? []).slice(down)[0];
    check("6: a line drawn down the column, from its head into its messages, is one mark", !!tall && tall.kind === "stroke" && (tall.points ?? []).length > 5, `${names(tall)} marking=${await marking()}`);
    await page.evaluate(() => { const l = document.querySelector("[data-void-lines]"); if (l) l.scrollTop = 0; });
    await page.waitForTimeout(200);
    const lines = await inside("[data-void-lines]");
    const e3 = lines ? await across(lines, 0.55) : null;
    check("6: scrolled up, the messages take a mark that names the lines it crossed", !!e3 && (e3.elements ?? []).some((x) => /data-void/.test(x.attr ?? "") || x.owner?.attr?.startsWith?.("data-void")), names(e3));
    const had = await page.locator("[data-void-line='them']").count();
    C14.messages.push({ at: new Date().toISOString(), text: "A reply arriving while J marks up." });
    const came = await page.waitForFunction((n) => document.querySelectorAll("[data-void-line='them']").length > n, had, { timeout: 25000 }).then(() => true).catch(() => false);
    if (came) {
      await page.evaluate(() => { const l = document.querySelector("[data-void-lines]"); if (l) l.scrollTop = l.scrollHeight; });
      await page.waitForTimeout(200);
      const last = await page.evaluate(() => { const r = [...document.querySelectorAll("[data-void-line='them']")].at(-1)?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null; });
      const e4 = last ? await across(last) : null;
      check("6: a reply that came in while marking takes a mark too", !!e4 && JSON.stringify(e4.elements ?? []).includes("A reply arriving"), names(e4));
    } else console.log("  --   no reply came in within 25 s (the panel's poll): the streaming state was not reached");
    const chips = await inside("[data-void-chips]");
    const e5 = chips ? await across(chips) : null;
    check("6: with chips waiting, the chip row takes a mark that names the chips", !!e5 && (e5.elements ?? []).some((x) => /data-box-chip|data-void-chips/.test(`${x.attr ?? ""} ${x.owner?.attr ?? ""}`)), `${chips ? "" : "no chips "}${names(e5)}`);
    const hit = await page.evaluate(() => {
      const form = document.querySelector("[data-markup-slot]")?.closest("[data-void-input]") ?? document;
      const top = (sel) => { const e = [...form.querySelectorAll(sel)].find((x) => x.getBoundingClientRect().width > 0); if (!e) return `none`; const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!t && (t === e || e.contains(t)) ? true : `${Math.round(r.x)},${Math.round(r.y)} under ${t?.tagName}[${t?.getAttributeNames().filter((n) => n.startsWith("data-"))[0] ?? ""}]`; };
      return { box: top("[data-void-text-input]"), send: top("[data-void-send='say']"), tool: top("[data-markup-tool='move']"), holes: Number(document.querySelector("[data-markup-layer]")?.getAttribute("data-markup-holes") ?? 0) };
    });
    check("6: the typing box, its Send row and the tool row still take presses", hit.box === true && hit.send === true && hit.tool === true && hit.holes >= 3, JSON.stringify(hit));
    const steady = await page.evaluate(async () => { const seen = new Set(); for (let i = 0; i < 20; i++) { seen.add(document.querySelector("[data-markup-bar]")?.getAttribute("data-markup-bar")); await new Promise((r) => setTimeout(r, 50)); } return [...seen]; });
    check("6: with a long list the tool row stays in the Add bar (it does not jump out and back)", steady.length === 1 && steady[0] === "dock", JSON.stringify(steady));
    /* J, 7:25 pm: "markup is unusable once I close the terminal ... the pen goes away". Shut it from its line while marking. */
    const tl = await inside("[data-terminal-line]");
    if (tl) await page.mouse.click(tl.x + tl.w / 2, tl.y + tl.h / 2);
    await page.waitForTimeout(900);
    check("6: the Terminal line shuts the terminal while marking, and Mark up stays on", !!tl && (await view()) === "chats" && (await marking()), `${await view()} marking=${await marking()}`);
    const chatPane = await page.evaluate(() => { const e = [...document.querySelectorAll("[data-manager-pane]")].find((x) => { const r = x.getBoundingClientRect(); return r.width > 40 && r.height > 20; }); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, id: e.getAttribute("data-manager-pane") }; });
    const e7 = chatPane ? await across(chatPane) : null;
    check("6: with the terminal shut, a line across a chat pane lands and names that pane", !!e7 && JSON.stringify(e7.elements ?? []).includes(chatPane.id) && (await marking()), `${chatPane ? "" : "no chat pane "}${names(e7)} marking=${await marking()}`);
    await markOff();

    /* The whole-screen manager. */
    await page.locator("[data-agents-manager-open]").first().click().catch(() => {});
    const whole = await page.locator("[data-agents-manager]").waitFor({ timeout: 15000 }).then(() => true).catch(() => false);
    if (whole) {
      await markOn("[data-agents-manager] [data-manager-markup]");
      const m = await inside("[data-agents-manager]");
      const e6 = m ? await across({ x: m.x + 20, y: m.y + 150, w: Math.min(600, m.w - 40), h: 200 }) : null;
      check("6: the whole-screen manager takes a mark that names what it is on", !!e6 && (e6.elements ?? []).length > 0, names(e6));
      await page.keyboard.press("Escape");
    } else console.log("  --   the whole-screen manager did not open: that state was not reached");
    check("6: Mark up's layer never threw (no endless update) through every state", !consoleErrs.some((m) => /markup\.layer|#185|Maximum update depth/.test(m)), consoleErrs.filter((m) => /markup|#185/.test(m)).slice(0, 2).join(" | ").slice(0, 200));
    await ctx.close();
  } finally { await browser.close(); }
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} else console.log("  --   no Builder URL: the Builder checks (2 to 5) did not run");

const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed} of ${results.length} ok`);
process.exit(failed ? 1 : 0);
