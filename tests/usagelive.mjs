/**
 * 📈 USAGELIVE (J, 11 Dec 2026: "instead of it being time in general we will put all active chats general uptime graph … make
 * godzilla turn into gozilla 2 the same line … the leading icon moves like an actual straight line smooth chart would"):
 * Part 1, no browser: the uptime clock, carried-on lines, wakes told from J's turns, thinking without marks, hand-overs, J's
 * notes out of a brief, the week in the usage read. Part 2 (with a URL): the chart on the Usage page.
 *
 *   PW_DEV=3744 node --import ../shared/pw-args.mjs tests/usagelive.mjs http://localhost:3744
 * Covers: src/features/usage/live/, src/features/agents/graphs/GraphsPage.tsx, src/features/agents/graphs/ColumnGraph.tsx, helper/server/usage.ts
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const M = await import("../src/features/usage/live/liveMath.ts");
const U = await import("../helper/server/usage.ts");
let bad = 0;
const check = (name, ok, detail = "") => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const MIN = 60_000, now = Date.now();
/** Steps a minute apart from `from`; "~" thinks. */
const steps = (from, turn, list, tokens = 100_000) => list.map((what, i) => ({ at: from + i * MIN, tokens, out: 10, kind: what === "~" ? "think" : "tool", what: what === "~" ? "Bash: look" : what, turn }));
const chat = (id, label, runBy, st, turns, more = {}) => ({ id, label, emoji: "🧪", colour: "#ff6bd6", kind: "lane", runBy, steps: st, turns, ...more });
const C = chat("local_c", "C85", null, steps(now - 200 * MIN, 1, ["Read: notes", "~", "~", "Edit: brief", "Edit: brief"]), [{ n: 1, at: now - 200 * MIN, by: "J" }], { kind: "coordinator", colour: "#21ff5a" });
const G1 = chat("local_g", "GODZILLA", "local_c", steps(now - 198 * MIN, 1, ["Read: a", "Edit: a", "Bash: t"]), [{ n: 1, at: now - 198 * MIN, by: "J" }]);
const K = chat("local_k", "KONG", "local_c", [...steps(now - 197.5 * MIN, 1, ["Read: k", "Bash: k"]), ...steps(now - 60 * MIN, 2, ["Bash: again", "Bash: again"])],
  [{ n: 1, at: now - 197.5 * MIN, by: "J" }, { n: 2, at: now - 60 * MIN, by: "wake", wake: { kind: "job", from: [] } }]);
const G2 = chat("local_h", "GODZILLA2", "local_c", steps(now - 4 * MIN, 1, ["Read: b", "~", "Edit: b", "Edit: c", "Bash: t"], 400_000), [{ n: 1, at: now - 4 * MIN, by: "wake", wake: { kind: "message", from: ["local_c"] } }]);
const all = [C, G1, K, G2];
const clock = M.clockOf(all, now), lines = M.linesOf(all, clock, now, [{ pct: 47, at: now - 60 * MIN, id: "local_k" }]);
const line = (id) => lines.find((l) => l.id === id);
check("uptime: three hours with three short stretches of work is under 15 minutes wide", clock.spans.length === 3 && clock.end < 15 * MIN, `${(clock.end / MIN).toFixed(1)} min`);
check("GODZILLA and GODZILLA2 are one line, the second from where the first ended", lines.length === 3 && line("local_g").chats.join() === "local_g,local_h" && line("local_g").total === 2_300_000 && line("local_g").pickups.some((p) => p.kind === "next" && p.cum === 300_000));
check("chats one coordinator started together start at one x", line("local_g").pts[0].u === line("local_k").pts[0].u);
const back = line("local_k").pickups[0];
check("a chat woken again starts from the tokens it was at, with a way back", back?.kind === "woke" && back.cum === 200_000 && back.back < back.u);
check("J's turn and a wake are different marks, and the wake says why", line("local_k").marks.filter((m) => m.kind === "J").length === 1 && line("local_k").marks.find((m) => m.kind === "wake")?.what === "job");
check("thinking makes no mark of its own: they are in the length of what they led to", line("local_c").lengths.map((s) => s.status).join() === "read,edit" && line("local_c").marks.filter((m) => m.kind === "run").map((m) => m.what).join() === "Read,Bash,Edit");
check("the chat that pushed the week over carries the percent", line("local_k").marks.some((m) => m.kind === "week" && m.what === "47"));
check("running: only the one with a step just now", lines.filter((l) => l.running).map((l) => l.id).join() === "local_g");
check("a line never runs backwards", lines.every((l) => l.pts.every((p, i) => !i || (p.u >= l.pts[i - 1].u && p.cum >= l.pts[i - 1].cum))));
check("hand-overs: three new chats and one message, from the coordinator", M.handoffs(all).map((h) => h.kind).sort().join() === "message,new,new,new" && M.handoffs(all).every((h) => h.from === "local_c"));
const x = (u) => u / 1000;
check("marks keep 24 px apart and J's turns win", (() => { const k = M.roomy(line("local_c").marks, x, 24); return k.every((m, i) => !i || x(m.u) - x(k[i - 1].u) >= 24) && k[0].kind === "J"; })());
check("model code", M.modelCode("claude-opus-5-5", "medium") === "O5.5M" && M.modelCode("Fable 5.2", "high") === "F5.2H" && M.modelCode("", "") === "");

const dir = mkdtempSync(join(tmpdir(), "usagelive-")), ho = join(dir, "handovers");
mkdirSync(join(ho, "open"), { recursive: true });
writeFileSync(join(ho, "open", "kong-brief.md"), "# KONG\nMark up (2026-12-11T19:20:15.360Z):\n> [picture 1]make him bigger\n> please\nPictures: x\n\nSaid (2026-12-11T23:26:15.698Z):\n> and louder\nYours: all\n");
writeFileSync(join(ho, "lanes.json"), JSON.stringify({ coordinators: [{ id: "local_c", chats: [{ id: "local_k", brief: "handovers/open/kong-brief.md", model: "Opus 5.5", effort: "high" }] }] }));
writeFileSync(join(ho, "usage.json"), JSON.stringify({ updated: "x", chats: { local_k: { id: "local_k", code: "KONG", kind: "lane", model: "claude-opus-5-5", effortUsed: "medium", to: new Date(now).toISOString(), tokens: { total: 400000 }, jMessages: 1, wakes: { total: 18 }, cost: { total: 1.5 } } } }));
writeFileSync(join(ho, "usage-week.json"), JSON.stringify({ now: 51.2, resetsAt: "x", read: { pct: 51, at: "2026-12-12T01:11:00Z" }, chats: { local_k: { pct: 0.6, cost: 16 } }, steps: [] }));
const u = U.readUsage(ho), k = u.ok ? u.chats[0] : null;
check("the usage read: J's two notes, his turns apart from the wakes, the model that really ran, the week", k?.notes.map((n) => n.words).join("|") === "make him bigger please|and louder" && k.turnsJ === 1 && k.wakes === 18 && k.cost === 1.5 && k.effort === "medium" && u.week?.now === 51.2, JSON.stringify(k?.notes));
rmSync(dir, { recursive: true, force: true });

const url = process.argv[2]?.replace(/\/$/, "");
if (url) {
  const { chromium } = await import("playwright-core");
  const { overlaps, panelBoxes } = await import("./lib/no-overlap.mjs");
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    page.setDefaultTimeout(60_000);
    const errors = []; page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${url}/builder/usage`);
    const chart = page.locator("[data-graphs-page] [data-usage-live]");
    await chart.waitFor({ timeout: 180_000 });
    const row = (c, more) => ({ id: c.id, kind: c.kind, n: null, code: c.label, name: c.label, emoji: c.emoji, colour: c.colour, runBy: c.runBy, from: new Date(c.steps[0].at).toISOString(), to: null, contextEnd: null, contextPeak: null, compactions: 0, tokens: c.steps.reduce((a, s) => a + s.tokens, 0), live: false, model: "claude-opus-5-5", effort: "medium", turnsJ: 1, wakes: 2, cost: 3.5, notes: [{ at: "x", words: "make godzilla roar" }], ...more });
    const week = { now: 51.2, resetsAt: "x", read: { pct: 51, at: new Date(now).toISOString() }, chats: { local_h: { pct: 0.6, cost: 16 } }, steps: [{ pct: 47, at: new Date(now - 60 * MIN).toISOString(), id: "local_k", code: "KONG", emoji: "🧪", measured: true }] };
    const token = (c, extra = []) => { const st = [...c.steps, ...extra]; return { id: c.id, total: 0, out: 0, at: st.at(-1).at, turns: c.turns.map((t) => ({ tokens: 0, steps: 1, ...t })), steps: st }; };
    const shift = Date.now() - now; // the page opened a while after the sample was made
    const moved = (c) => ({ ...c, steps: c.steps.map((s) => ({ ...s, at: s.at + shift })), turns: c.turns.map((t) => ({ ...t, at: t.at + shift })) });
    const seed = (chats) => page.evaluate(({ r, us, w }) => { window.__usagelive.seed({ chats: us, week: w }); window.__tokengraph.seed(r); }, { r: { ok: true, now: Date.now(), chats }, us: all.map((c) => row(c)), w: week });
    await seed(all.map((c) => token(moved(c))));
    await page.locator("[data-live-line]").nth(2).waitFor({ state: "attached" });
    await page.waitForTimeout(1500);
    const head = page.locator('[data-live-head="local_g"]');
    const pos = () => head.evaluate((e) => { const m = new DOMMatrix(getComputedStyle(e).transform); return { x: m.e, y: m.f, n: document.querySelector(`[data-live-start="${e.dataset.liveHead}"] [data-live-count]`).textContent }; });
    const startName = page.locator('[data-live-start="local_g"]');
    check("three lines, the model beside each name (ICONS3: the name stands at its line's start)", (await page.locator("[data-live-line]").count()) === 3 && (await startName.innerText()).includes("O5.5M"), (await startName.innerText()).replace(/\s+/g, " "));
    check("J's turns and wakes are drawn as different marks", (await page.locator('[data-live-mark="J"]').count()) > 0 && (await page.locator('[data-live-mark="wake"]').count()) > 0);
    const part = async (name, fn) => { try { await fn(); } catch (e) { check(name, false, String(e.message).split("\n")[0]); } };
    page.setDefaultTimeout(15_000);
    const box = await page.locator("[data-live-stage]").boundingBox();
    await part("the climb", async () => {
      const before = await pos();
      const g2 = moved(G2);
      await startName.locator("[data-live-count]").evaluate((e) => { window.__counts = []; new MutationObserver(() => window.__counts.push(e.textContent)).observe(e, { childList: true, characterData: true, subtree: true }); });
      await seed([C, G1, K].map((c) => token(moved(c))).concat(token(g2, [{ at: Date.now(), tokens: 2_000_000, out: 10, kind: "tool", what: "Edit: d", turn: 1 }])));
      await page.waitForTimeout(5000);
      const seen = await page.evaluate(() => window.__counts), num = seen.map(parseFloat);
      check("new tokens: the icon climbs through the numbers between, it does not jump", before.n === "2.3M" && num.filter((n) => n > 2.3 && n < 4).length >= 4 && num.every((n, i) => !i || n >= num[i - 1]) && num.at(-1) > 4, `${before.n} → ${seen.join(" ")}`);
    });
    await part("the card", async () => {
      const p = await pos();
      await page.mouse.move(box.x + p.x - 40, box.y + p.y); await page.waitForTimeout(200);
      for (let dy = 0; dy < 200 && !(await page.locator("[data-live-card-of]").count()); dy += 12) await page.mouse.move(box.x + p.x - 25, box.y + p.y + dy);
      const card = (await page.locator("[data-live-card]").innerText()).replace(/\s+/g, " ");
      check("pointing at a line says the model, the effort, whose turn and what it did", /GODZILLA2/.test(card) && /Opus 5\.5 medium/.test(card) && /woke, the coordinator sent it a message: .{1,4}C85/.test(card) && /0\.6% of the week/.test(card) && /a minute/.test(card) && /Read › Bash › Edit/.test(card), card);
      if (process.env.SHOT) await chart.screenshot({ path: process.env.SHOT });
    });
    await part("the note", async () => {
      await page.locator('[data-live-hand="new"]').first().click();
      const note = page.locator("[data-live-note]");
      await note.waitFor({ state: "attached" });
      const at = () => note.evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).e);
      const n0 = await at(); await page.waitForTimeout(900); const n1 = await at().catch(() => null);
      check("a note flies from the coordinator to the chat that took it, with J's words", n1 !== null && Math.abs(n1 - n0) > 5, `${n0} → ${n1}`);
    });
    await part("moving", async () => {
      /* 🏷 ICONS3: the stage may have moved since the start (cards open under it): read where it is now. */
      const box = await page.locator("[data-live-stage]").boundingBox();
      /* 🏷 ICONS3: drags measured on the chart's own width (a 971 px chart sent the old second drag 9 px the wrong way). */
      const at = (f) => box.x + box.width * f;
      await page.mouse.move(at(0.35), box.y + 12); await page.mouse.down(); await page.mouse.move(at(0.62), box.y + 12, { steps: 6 }); await page.mouse.up();
      const start = await page.locator("[data-live-chart]").getAttribute("data-live-follow");
      await page.keyboard.down("Control"); await page.mouse.wheel(0, -400); await page.mouse.wheel(0, -400); await page.keyboard.up("Control");
      /* 🏷 ICONS3: a drag that starts on a step icon (a button) never moves the chart; start on bare chart, wherever the icons are now. */
      const bare = await page.evaluate(([x, top, h]) => { for (let y = top + 12; y < top + h - 20; y += 6) { const e = document.elementFromPoint(x, y); if (e?.hasAttribute("data-live-stage") || e?.closest("[data-live-stage] > svg")) return y; } return top + 12; }, [at(0.4), box.y, box.height]);
      await page.mouse.move(at(0.4), bare);
      await page.mouse.down(); await page.mouse.move(at(0.92), bare, { steps: 6 }); await page.mouse.up();
      check("zoomed in and dragged back, it stops following until Live is pressed", (await page.locator("[data-live-chart]").getAttribute("data-live-follow")) === "0", `at full width: ${start}`);
      await page.locator("[data-live-follow-key]").click();
      check("Live follows again", (await page.locator("[data-live-chart]").getAttribute("data-live-follow")) === "1");
    });
    await part("names", async () => {
      const same = ["local_c", "local_g", "local_k"].map((id, i) => token({ id, turns: [{ n: 1, at: Date.now() - 3 * MIN, by: "J" }], steps: steps(Date.now() - 2.5 * MIN + i, 1, ["Read: a", "Edit: a", "Bash: t"]) }));
      await seed(same); await page.waitForTimeout(9000);
      const tops = (await page.locator("[data-live-name]").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; }))).sort((a, b) => a.top - b.top);
      check("three chats with the same total: their names stand apart", tops.length === 3 && tops.every((t, i) => !i || t.top >= tops[i - 1].top + 11), JSON.stringify(tops.map((t) => Math.round(t.top))));
    });
    /* 🏷 ICONS3 (J's notes 112 and 150). */
    await part("names at the start", async () => {
      const at = await page.locator("[data-live-start]").evaluateAll((els) => els.filter((e) => getComputedStyle(e).visibility === "visible").map((e) => new DOMMatrix(getComputedStyle(e).transform).e));
      const head = await page.locator("[data-live-head]").evaluateAll((els) => els.map((e) => new DOMMatrix(getComputedStyle(e).transform).e));
      check("each name stands at its line's start, left of its head", at.length >= 2 && at.every((x) => x < Math.max(...head) - 40), JSON.stringify({ at: at.map(Math.round), head: head.map(Math.round) }));
    });
    await part("icons apart", async () => {
      const r = await page.locator("[data-live-turn]:not([data-dot])").evaluateAll((els) => els.filter((e) => e.closest("span").style.visibility !== "hidden").map((e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }));
      const hit = r.filter((a, i) => r.some((b, j) => j > i && a[0] < b[2] - 2 && b[0] < a[2] - 2 && a[1] < b[3] - 2 && b[1] < a[3] - 2));
      check("no two step icons lie on each other", hit.length === 0, `${hit.length} of ${r.length}`);
      const z = await page.locator("[data-live-turn]").first().evaluate((e) => Number(e.closest("span").style.zIndex)), zh = await page.locator("[data-live-head]").first().evaluate((e) => Number(e.style.zIndex));
      check("the step icons stand on top of the lines and heads", z > zh, `${z} vs ${zh}`);
    });
    await part("press a line", async () => {
      const p = await pos();
      await page.mouse.click(box.x + p.x - 30, box.y + p.y + 22 - 22);
      await page.waitForTimeout(400);
      let foc = await page.locator("[data-live-chart]").getAttribute("data-live-focus");
      for (let dy = -20; !foc && dy <= 40; dy += 6) { await page.mouse.click(box.x + p.x - 30, box.y + p.y + dy); await page.waitForTimeout(250); foc = await page.locator("[data-live-chart]").getAttribute("data-live-focus"); }
      await page.waitForTimeout(3000);
      const lines = await page.locator("[data-live-line]").evaluateAll((els) => els.map((e) => ({ id: e.dataset.liveLine, lit: e.dataset.lit === "1", o: Number(e.getAttribute("opacity")) })));
      check("a pressed line is brighter and the others stay drawn and visible", !!foc && lines.length === 3 && lines.filter((l) => l.lit).length === 1 && lines.every((l) => l.lit || l.o >= 0.5), JSON.stringify({ foc, lines }));
      if (process.env.SHOTS) await chart.screenshot({ path: `${process.env.SHOTS}/chart-focus.png` });
      const trail = page.locator("[data-live-focus-trail] [data-step-group], [data-live-told] [data-step-group]");
      if (!(await trail.count())) await page.locator("[data-live-turn]:not([data-dot])").first().click();
      const g = page.locator("[data-step-group]").first();
      check("each step in the trail says what its tool is", /: /.test((await g.getAttribute("title")) ?? ""), await g.getAttribute("title"));
      await g.click();
      check("pressing a step lists each of its events with how long it took", (await page.locator("[data-step-row]").count()) > 0 && /(s|min|second|going)$/.test((await page.locator("[data-step-row]").first().innerText()).trim()), await page.locator("[data-step-rows]").innerText().catch(() => ""));
      if (process.env.SHOTS) await page.locator("[data-step-trail]").first().evaluate((e) => e.scrollIntoView());
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/step-trail.png` });
      await page.mouse.click(box.x + p.x - 30, box.y + p.y);
    });
    await part("font and icons", async () => {
      const ch = page.locator("[data-live-chart]");
      const f0 = await ch.getAttribute("data-live-font"), i0 = await ch.getAttribute("data-live-icons");
      await page.locator("[data-live-font-key]").click(); await page.locator("[data-live-icons-key]").click();
      const f1 = await ch.getAttribute("data-live-font"), i1 = await ch.getAttribute("data-live-icons");
      const kept = await page.evaluate(() => localStorage.getItem("polio.liveChart.look"));
      check("one press moves the names to the next font and the icons to the next look, and it is kept", f1 !== f0 && i1 !== i0 && kept?.includes(f1) && kept?.includes(i1), JSON.stringify({ f0, f1, i0, i1, kept }));
      if (process.env.SHOTS) await chart.screenshot({ path: `${process.env.SHOTS}/chart-cycled.png` });
    });
    await part("overlaps", async () => {
      const wide = overlaps(await panelBoxes(page, [["bar", "[data-usage-live-bar]"], ["stage", "[data-live-stage]"], ["card", "[data-live-card]"], ["models", '[data-usage-fold="models"]']]));
      check("no part of it covers another", wide.length === 0, JSON.stringify(wide));
    });
    await part("All time", async () => {
      await page.locator('[data-usage-mode="all"]').click();
      const bars = await page.locator("[data-usage-bar]").evaluateAll((els) => els.map((e) => e.getAttribute("data-usage-bar")));
      const first = (await page.locator("[data-usage-bar]").first().innerText()).replace(/\s+/g, " ");
      check("All time: bars, newest first, with turns and wakes apart", bars.join() === "local_k,local_g,local_c,local_h" && /1 yours 2 wakes/.test(first), `${bars.join()} · ${first}`);
    });
    check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  } finally { await browser.close(); }
}
console.log(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);
