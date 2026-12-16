/**
 * 🧭 FABLEPANEL (J, 16 Dec 2026): the live chart's coordinator eras (Gemini as G1, G2 …), each chat's name on its own
 * longest turn (never all at the left), crisp paths written in screen pixels, Free RAM's picks, and the coordinator
 * panel's send-to-any-chat box and folded notes. Part 1 needs no page; Part 2 (with a URL) opens the Builder's Usage page.
 *
 *   node tests/fablepanel.mjs
 *   PW_DEV=3896 node --import ../shared/pw-args.mjs tests/fablepanel.mjs http://localhost:3896
 * Covers: src/features/usage/live/chartEras.ts, src/features/usage/live/LiveChart.tsx, src/features/agents/running/running.ts, src/features/agents/coordpanel/
 */
const E = await import("../src/features/usage/live/chartEras.ts");
const M = await import("../src/features/usage/live/liveMath.ts");
const R = await import("../src/features/agents/running/running.ts");
const A = await import("../src/features/agents/coordpanel/allChats.ts");
let bad = 0;
const check = (name, ok, detail = "") => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ── eras ── */
const MIN = 60_000, now = Date.now();
const steps = (from, turn, n) => Array.from({ length: n }, (_, i) => ({ at: from + i * MIN, tokens: 1000, kind: "tool", what: "Bash: x", turn }));
const coord = (id, label, from, model = "Opus 5.5") => ({ id, label, colour: "#21ff5a", kind: "coordinator", model, steps: steps(from, 1, 20) });
const lane = (id, from) => ({ id, label: "LANE", colour: "#ff6bd6", kind: "lane", steps: steps(from, 1, 20) });
const chats = [coord("c91", "C91", now - 100 * MIN), lane("l1", now - 99 * MIN), coord("c92", "C92", now - 85 * MIN), coord("g", "GEMLEAD", now - 70 * MIN, "gemini-3-pro"), coord("g2", "GEMLEAD2", now - 50 * MIN, "Gemini 3")];
const clock = M.clockOf(chats, now);
const eras = E.erasOf(chats, clock);
check("one era per coordinator, in order", eras.map((e) => e.label).join(" ") === "C91 C92 G1 G2", eras.map((e) => e.label).join(" "));
check("eras touch end to start", eras.slice(1).every((e, k) => eras[k].to === e.from) && eras.at(-1).to === clock.end);
check("Gemini coordinators are marked", eras.filter((e) => e.gemini).length === 2);
check("no era from a lane", !eras.some((e) => e.id === "l1"));

/* ── names on their longest turn ── */
const pts = [];
let cum = 0;
for (const [turn, n] of [[1, 3], [2, 12], [3, 4]]) for (let i = 0; i < n; i++) pts.push({ at: 0, u: pts.length * 1000, cum: (cum += 100), chat: "a", i: pts.length });
const turnOfI = (i) => (i < 3 ? 1 : i < 15 ? 2 : 3);
const spans = E.turnSpans({ pts }, (_c, i) => turnOfI(i));
check("a line's turns as stretches", spans.length === 3 && spans[1].from === 3000 && spans[1].to === 14000, JSON.stringify(spans.map((s) => [s.from, s.to])));
const px = (u) => u / 20, py = (c) => 200 - c / 10;
const u = E.nameSpot(spans, px, py);
check("the name stands in the middle of the longest turn", u === 3000 + 11000 * 0.5, String(u));
check("never at the line's start", u > pts[0].u);
const moved = E.nameSpot(spans, px, py, [{ x: px(u), y: py(100 + (u / 1000) * 100) }]);
check("a name clear of one placed before", moved !== u && moved >= 3000 && moved <= 14000, String(moved));
check("tilt follows the line, kept readable", E.tiltAt(0, 0, 10, -10) === -38 && Math.round(E.tiltAt(0, 0, 10, -5)) === -27 && E.tiltAt(0, 0, 0, 5) === 0);

/* ── Free RAM ── */
const chatRow = (pid, chat, status = "idle", mb = 125) => ({ pid, chat, name: chat, status, idleMin: 30, mb, running: [], stopsAt: null });
const job = (pid, owner, kind, inUse = false, mb = 1500) => ({ pid, kind, port: null, mb, parts: 1, owner, orphan: owner === null, inUse, ageMin: 90, names: [], stopsAt: null });
const groups = {
  chats: [
    { chat: chatRow(1, "done1"), servers: [], jobs: [], mb: 125 },
    { chat: chatRow(2, "busy", "busy"), servers: [], jobs: [job(20, 2, "gradle", true)], mb: 1625 },
    { chat: chatRow(3, "open"), servers: [], jobs: [job(30, 3, "gradle", false)], mb: 1625 },
    { chat: chatRow(4, "coord"), servers: [], jobs: [], mb: 300 },
  ],
  loose: [job(40, null, "gradle"), job(41, null, "server")],
};
const who = (c) => (c === "done1" ? { emoji: "", code: "D", name: "", colour: "", done: true } : c === "coord" ? { emoji: "", code: "C", name: "", colour: "", coord: true, done: true } : { emoji: "", code: c, name: "", colour: "" });
const free = R.freeRamPicks(groups, who);
check("Free RAM stops finished idle chats", free.pids.includes(1) && free.chats === 1, JSON.stringify(free));
check("…and Gradle daemons no build uses", free.pids.includes(30) && free.pids.includes(40) && free.gradle === 2);
check("never a working chat, its busy daemon, a coordinator or a server", ![2, 20, 4, 41, 3].some((p) => free.pids.includes(p)));
check("says what it frees", /Free RAM · 1 finished chat, 2 Gradle · 3\.\d GB/.test(R.freeRamWords(free)), R.freeRamWords(free));
check("the plain paragraph names chats, Minecraft and Gradle", /125 MB/.test(R.RAM_WHY) && /Minecraft/.test(R.RAM_WHY) && /Gradle/.test(R.RAM_WHY));

/* ── the coordinator panel: every chat to write to, J's notes folded ── */
const lanes = { coordinators: [{ id: "local_old", name: "C90", retired: true, chats: [] }, { id: "local_c", name: "C92", emoji: "🧭", colour: "#21ff5a", chats: [{ id: "local_a", code: "ALPHA", emoji: "🅰️", state: "working" }, { id: "local_b", code: "BETA", emoji: "🅱️", state: "finished" }, { id: "pending:X", code: "X", emoji: "", state: "queued" }] }] };
const list = A.chatsToWrite(lanes);
check("every chat with an id is one to write to, coordinator first", list.map((c) => c.code).join(" ") === "C92 ALPHA BETA", list.map((c) => c.code).join(" "));
const notes = [1, 2, 3, 4, 5].map((n) => ({ id: `n${n}`, at: new Date(now - (10 - n) * MIN).toISOString(), text: `note ${n}`, ...(n <= 3 ? { led: [{ code: "ALPHA", words: "took it", state: "said" }] } : {}) }));
const f = A.foldNotes(notes);
check("notes the coordinator took fold into one round", f.folded.length === 3 && f.open.length === 2, `${f.folded.length}/${f.open.length}`);
check("new notes stay up to read", f.open.map((n) => n.text).join(",") === "note 4,note 5");

/* ── item 6: usage at the top of the coordinator chat ── */
const UT = await import("../src/features/agents/coordpanel/usageTop.ts");
const HU = await import("../helper/server/usage.ts");
{
  const t0 = Date.parse("2026-12-16T21:50:00Z");
  const plan = { at: "2026-12-16T21:48:00Z", windows: [{ label: "5-hour", pct: 92, resetsAt: "2026-12-17T01:40:00Z" }, { label: "Weekly · all models", pct: 73, resetsAt: "2026-12-20T22:00:00Z" }, { label: "Weekly · Fable", pct: 0, resetsAt: "2026-12-20T22:00:00Z" }] };
  const top = UT.usageTop(plan, { state: "out", until: null, why: "three sends failed" }, t0);
  check("5-hour, week and Fable, each with its reset", top.wins.map((w) => w.short).join(" ") === "5h Week Fable" && top.wins[0].resets === "in 3 h 50 min", JSON.stringify(top.wins.map((w) => [w.short, w.pct, w.resets])));
  check("red at 90% and over", top.wins[0].hot && !top.wins[1].hot);
  check("Neon out says so", top.neon.out && top.neon.words === "Neon out of usage");
  check("how old the reading is", top.age === "read 2 min ago" && !top.stale, top.age);
  check("an hour-old reading is old", UT.usageTop(plan, null, t0 + 90 * 60_000).stale);
  check("Neon until a time", UT.usageTop(null, { state: "out", until: "2026-12-16T23:00:00Z" }, t0).neon.words === "Neon out until 1 h 10 min");
  check("nothing known, no row", UT.usageTop(null, null, t0) === null);
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import("node:fs");
  const { join } = await import("node:path");
  const { tmpdir } = await import("node:os");
  const root = mkdtempSync(join(tmpdir(), "fablepanel-")), ho = join(root, "handovers");
  mkdirSync(ho); mkdirSync(join(root, "agents", "ext", "nano"), { recursive: true });
  writeFileSync(join(ho, "usage.json"), JSON.stringify({ updated: "x", chats: {} })); writeFileSync(join(ho, "usage-plan.json"), JSON.stringify(plan)); writeFileSync(join(root, "agents", "ext", "nano", "usage.json"), JSON.stringify({ state: "out" }));
  const r = HU.readUsage(ho);
  check("the Helper's /lanes/usage carries plan and neon", r.ok && r.plan?.windows?.length === 3 && r.neon?.state === "out", JSON.stringify({ ok: r.ok, plan: !!r.plan, neon: r.neon }));
  rmSync(root, { recursive: true, force: true });
}

/* ── Part 2: the page ── */
const url = process.argv[2];
if (url) {
  const { chromium } = await import("playwright-core");
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 1500, height: 950 } });
  await page.goto(`${url}/builder/usage`, { waitUntil: "domcontentloaded", timeout: 240_000 });
  const ready = await page.locator("[data-graphs-page] [data-usage-live]").waitFor({ timeout: 240_000 }).then(() => page.waitForFunction(() => !!window.__usagelive && !!window.__tokengraph, null, { timeout: 60_000 })).then(() => true, () => false);
  check("the usage page opens", ready);
  if (ready) {
    /* Two Claude coordinators, then a Gemini one; five lanes, each with a short turn and a long one, started together. */
    const T = Date.now() - 90 * MIN;
    const mk = (id, label, kind, colour, from, turns, model = "claude-opus-5-5") => {
      const st = [], tu = [];
      let t = from;
      turns.forEach((n, k) => { tu.push({ n: k + 1, at: t, by: k ? "wake" : "J", ...(k ? { wake: { kind: "job", from: [] } } : {}) }); for (let i = 0; i < n; i++) { st.push({ at: t, tokens: 40_000 + ((i * 7919 + k * 31) % 9) * 9000, out: 10, kind: "tool", what: "Bash: x", turn: k + 1 }); t += MIN; } t += 4 * MIN; });
      return { c: { id, label, kind, colour, model, steps: st, turns: tu }, row: { id, kind, n: null, code: label, name: label, emoji: kind === "coordinator" ? "🧭" : "🧪", colour, runBy: kind === "lane" ? "local_c92" : null, from: new Date(from).toISOString(), to: null, contextEnd: null, contextPeak: null, compactions: 0, tokens: st.reduce((x, q) => x + q.tokens, 0), live: false, model, effort: "medium", turnsJ: 1, wakes: turns.length - 1, cost: 1, notes: [] } };
    };
    const all = [
      mk("local_c91", "C91", "coordinator", "#21ff5a", T, [8]), mk("local_c92", "C92", "coordinator", "#ff6bd6", T + 14 * MIN, [10, 6]), mk("local_g1", "GEMLEAD", "coordinator", "#4aa8ff", T + 50 * MIN, [12], "gemini-3-pro"),
      ...["WOUNDSALL", "PIPELINE", "MOBDUELS", "SIEGENIGHT", "BUILDGAME"].map((n, k) => mk(`local_${n.toLowerCase()}`, n, "lane", ["#ffb347", "#7dffb0", "#c38bff", "#ff7b7b", "#7cc7ff"][k], T + 16 * MIN, [3, 18 + k * 3, 4])),
    ];
    await page.evaluate(({ r, us }) => { window.__usagelive.seed({ chats: us, week: { now: 50, resetsAt: "x", read: { pct: 50, at: new Date().toISOString() }, chats: {}, steps: [] } }); window.__tokengraph.seed(r); },
      { r: { ok: true, now: Date.now(), chats: all.map(({ c }) => ({ id: c.id, total: 0, out: 0, at: c.steps.at(-1).at, turns: c.turns.map((t) => ({ tokens: 0, steps: 1, ...t })), steps: c.steps })) }, us: all.map((x) => x.row) });
    const got = await page.waitForSelector("[data-live-line]", { state: "attached", timeout: 60_000 }).then(() => true, () => false);
    check("the live chart draws the lines", got);
    if (got) {
      await page.waitForTimeout(3500);
      const p = await page.evaluate(() => {
        const g = document.querySelector("[data-live-chart] svg g");
        const ds = [...document.querySelectorAll("[data-live-chart] path[data-r]")].map((x) => x.getAttribute("d") ?? "");
        const names = [...document.querySelectorAll("[data-live-start]")].filter((x) => getComputedStyle(x).visibility !== "hidden").map((x) => { const m = new DOMMatrix(getComputedStyle(x).transform); return { x: m.e, y: m.f }; });
        return { transform: g?.getAttribute("transform") ?? "", paths: ds.length, drawn: ds.filter((d) => d.length > 3).length, eras: [...document.querySelectorAll("[data-live-era]")].map((e) => e.dataset.liveEra), tags: document.querySelectorAll("[data-live-hand]").length, names };
      });
      check("no scaled group: paths drawn in pixels", !p.transform && p.drawn > 0, JSON.stringify({ t: p.transform.slice(0, 40), n: p.paths, d: p.drawn }));
      check("no stacked hand-over tags", p.tags === 0, String(p.tags));
      check("one dark era per coordinator, Gemini as G1", p.eras.join(" ") === "C91 C92 G1", p.eras.join(" "));
      const xs = p.names.map((n) => Math.round(n.x));
      check("names stand along their lines, not stacked at the left", p.names.length >= 5 && xs.filter((x) => x < 40).length <= 1, JSON.stringify(xs));
      check("no two names on one spot", !p.names.some((n, i) => p.names.some((o, j) => j > i && Math.hypot(o.x - n.x, (o.y - n.y) * 3) < 100)));
      if (process.env.SHOT) await page.locator("[data-live-chart]").first().screenshot({ path: process.env.SHOT });
    }
  }
  /* The coordinator chat, when the Helper on this PC serves a live coordinator: the "To" row and no page error. */
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await page.goto(`${url}/builder`, { waitUntil: "domcontentloaded", timeout: 240_000 });
  const v = await page.waitForSelector("[data-message-void] [data-void-input]", { state: "attached", timeout: 90_000 }).then(() => true, () => false);
  if (!v) console.log("  --   coordinator chat not shown (no Helper feed here): its parts are checked above without a page");
  else {
    await page.waitForTimeout(2000);
    const to = await page.evaluate(() => ({ chips: document.querySelectorAll("[data-void-to-chat]").length, round: document.querySelectorAll("[data-void-notes-round]").length }));
    check("the coordinator chat shows who it writes to", to.chips === 0 || to.chips >= 2, JSON.stringify(to));
    if (process.env.SHOT2) await page.locator("[data-message-void]").first().screenshot({ path: process.env.SHOT2 }).catch(() => {});
  }
  check("no page errors", !errs.length, errs.slice(0, 2).join(" | "));
  await b.close();
}
console.log(bad ? `\n${bad} failed` : "\nall ok");
process.exit(bad ? 1 : 0);
