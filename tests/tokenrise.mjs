/**
 * 📈 TOKENRISE (J, 8 Dec 2026: "the icons of the chats rise according to their tokens … grow icon size based on how heavy
 * it is on my pc by GB or MB … the chat panes open below the hovered or selected icon … when a chat is done its left
 * behind and stopped … each phase of coordiantors is marked … i can swap to anotehr pane or view them all in once").
 *
 * Part 1, no browser: usage/riseMath.ts. Part 2 (with a Builder URL): the Usage page's race, fed made-up chats.
 *
 *   node tests/tokenrise.mjs
 *   node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/tokenrise.mjs http://localhost:3683
 * Covers: src/features/usage/riseMath.ts, src/features/usage/TokenRise.tsx, src/features/agents/graphs/GraphsPage.tsx
 */
import { existsSync } from "node:fs";
const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const now = Date.parse("2026-12-08T21:00:00Z");
const M = 60_000;
/* Two working lanes (a: 3M, b: 1.5M), one finished lane (c), under two coordinators (C74 then C75). */
const steps = (from, n, each) => Array.from({ length: n }, (_, i) => ({ at: from + (i + 1) * M, tokens: each, out: 100, kind: "tool", what: `step ${i}`, turn: 1 }));
const tchat = (id, st) => ({ id, total: st.reduce((a, s) => a + s.tokens, 0), out: 0, at: st.at(-1).at, turns: [{ n: 1, at: st[0].at, by: "J", tokens: 0, steps: st.length }], steps: st });
const read = { ok: true, now, chats: [
  tchat("local_a", steps(now - 30 * M, 20, 150_000)),
  tchat("local_b", steps(now - 30 * M, 10, 150_000)),
  tchat("local_c", steps(now - 80 * M, 8, 100_000)),
] };
const u = (id, kind, n, code, emoji, colour, live, from, to, runBy = null) => ({ id, kind, n, code, name: code, emoji, colour, runBy, from: new Date(from).toISOString(), to: to ? new Date(to).toISOString() : null, contextEnd: null, contextPeak: null, compactions: 0, tokens: null, live });
const usage = [
  u("local_c74", "coordinator", 74, "C74", "🧭", "#7ad7ff", false, now - 90 * M, now - 40 * M),
  u("local_c75", "coordinator", 75, "C75", "🧭", "#ffb86b", true, now - 40 * M, null),
  u("local_a", "lane", null, "ALPHA", "🅰️", "#ff6bd6", true, now - 30 * M, null, "local_c75"),
  u("local_b", "lane", null, "BETA", "🅱️", "#6bff9e", true, now - 30 * M, null, "local_c75"),
  u("local_c", "lane", null, "GAMMA", "🌀", "#ffe66b", false, now - 80 * M, now - 70 * M, "local_c74"),
];

const mathUrl = new URL("../src/features/usage/riseMath.ts", import.meta.url);
if (!existsSync(mathUrl)) check("the race's maths", false, "no usage/riseMath.ts");
else {
  const R = await import(mathUrl.href);
  const rc = (t, live, mb) => ({ id: t.id, label: t.id, emoji: "x", colour: "#fff", kind: "lane", runBy: null, live, mb, steps: t.steps });
  const chats = [rc(read.chats[0], true, 500), rc(read.chats[1], true, 120), rc(read.chats[2], false, null)];
  const st = usage.filter((x) => x.kind === "coordinator").map((x) => ({ id: x.id, label: `C${x.n}`, colour: x.colour, from: Date.parse(x.from), to: x.live ? null : Date.parse(x.to) }));
  const H = 300, l = R.riseLay(chats, st, 900, H, now);
  const [a, b, c] = l.icons;
  /* Job 1: heights match tokens, both on one clock. */
  check("job 1: each icon's height matches its tokens (a is 2× b)", Math.abs((H - a.y) / (H - b.y) - 2) < 0.01, `${(H - a.y).toFixed(1)} vs ${(H - b.y).toFixed(1)}`);
  check("job 1: working chats ride together at now", Math.abs(a.x - b.x) < a.r + b.r + 4 && a.x > 700);
  /* Job 2: size follows memory. */
  const small = R.iconR(120), big = R.iconR(500), bigger = R.iconR(2048);
  check("job 2: more memory, a bigger icon", small < big && big < bigger && R.iconR(null) < small, `${small} < ${big} < ${bigger}`);
  const grown = R.riseLay([rc(read.chats[0], true, 4096), chats[1], chats[2]], st, 900, H, now).icons[0];
  check("job 2: a new memory reading grows the icon", grown.r > a.r, `${a.r} → ${grown.r}`);
  check("job 2: memory in plain words", R.memWords(640) === "640 MB" && R.memWords(1536) === "1.5 GB" && /not running/.test(R.memWords(null)));
  /* Job 4: finished chat left behind; coordinator stretches. */
  check("job 4: a finished chat stays where its last step was", c.done && c.x < a.x - 200 && Math.abs(c.x - c.trail.at(-1).x) < 0.01);
  const l2 = R.riseLay(chats, st, 900, H, now + 30 * M);
  check("job 4: as time runs on, the finished icon moves back with the clock and the working ones stay at now", l2.icons[2].x < c.x && l2.icons[0].x > 700);
  check("job 4: each coordinator's stretch is one band, in order", l.bands.length === 2 && l.bands[0].label === "C74" && l.bands[1].label === "C75" && l.bands[0].x1 <= l.bands[1].x0 + 1);
  /* Job 5: swap. */
  check("job 5: ▶ and ◀ walk the chats and wrap round", R.stepChat(["x", "y", "z"], "z", 1) === "x" && R.stepChat(["x", "y", "z"], "x", -1) === "z" && R.stepChat(["x", "y"], null, 1) === "x");
}

const URL_BASE = process.argv[2];
if (URL_BASE) {
  const { open } = await import("./header-lib.mjs");
  const { page, close } = await open(URL_BASE.replace(/\/$/, ""));
  try {
    const key = page.locator("[data-graphs-key]").first();
    await key.waitFor({ timeout: 120_000 });
    await key.click();
    await page.locator("[data-token-rise]").waitFor({ timeout: 60_000 });
    await page.evaluate(({ r, u }) => { window.__tokengraph.seed(r); window.__tokenrise.seed({ usage: u, mb: { local_a: 500, local_b: 120, local_c: null } }); }, { r: read, u: usage });
    await page.locator('[data-rise-icon="local_c"]').waitFor({ timeout: 10_000 });
    const num = async (id, attr) => Number(await page.locator(`[data-rise-icon="${id}"]`).getAttribute(attr));
    const ya = await num("local_a", "data-rise-y"), yb = await num("local_b", "data-rise-y");
    check("job 1 (page): two chats, both icons, heights match tokens", (await page.locator("[data-rise-icon]").count()) === 3 && Math.abs(ya / yb - 2) < 0.05, `${ya} vs ${yb}`);
    const r0 = await num("local_b", "data-rise-r");
    await page.evaluate(() => window.__tokenrise.seed({ mb: { local_a: 500, local_b: 3000, local_c: null } }));
    await page.waitForFunction(() => Number(document.querySelector('[data-rise-icon="local_b"]')?.getAttribute("data-rise-r")) > 20, null, { timeout: 5_000 }).catch(() => {});
    const r1 = await num("local_b", "data-rise-r");
    check("job 2 (page): a new MB reading grows the icon", r1 > r0, `${r0} → ${r1}`);
    const ic = page.locator('[data-rise-icon="local_a"]');
    await page.waitForTimeout(1400); /* let the glide finish */
    const ib = await ic.boundingBox();
    await page.mouse.move(ib.x + ib.width / 2, ib.y + ib.height / 2);
    const pane = page.locator('[data-rise-pane="local_a"]');
    await pane.waitFor({ timeout: 5_000 }).catch(() => {});
    const pb = await pane.boundingBox();
    check("job 3 (page): hovering an icon opens its pane under it", !!pb && pb.y >= ib.y + ib.height - 1 && /ALPHA/.test((await pane.textContent()) ?? "") && /500 MB/.test((await pane.textContent()) ?? ""), pb ? `pane top ${pb.y.toFixed(0)}, icon bottom ${(ib.y + ib.height).toFixed(0)}` : "no pane");
    await ic.click();
    await page.mouse.move(5, 5);
    check("job 3 (page): clicking keeps the pane open", await pane.isVisible());
    check("job 4 (page): the finished chat is marked done and left behind", (await page.locator('[data-rise-icon="local_c"]').getAttribute("data-rise-done")) === "1");
    check("job 4 (page): two coordinator stretches marked", (await page.locator("[data-rise-phase]").count()) === 2 && (await page.locator('[data-rise-phase="C74"]').count()) === 1);
    await page.locator('[data-rise-view="one"]').click();
    const oneId = await page.locator("[data-rise-one]").getAttribute("data-rise-one");
    check("job 5 (page): One chat shows that chat alone", (await page.locator("[data-rise-icon]").count()) === 1 && oneId === "local_a", oneId ?? "");
    await page.locator('[data-rise-step="1"]').click();
    const next = await page.locator("[data-rise-one]").getAttribute("data-rise-one");
    check("job 5 (page): ▶ swaps to the next chat", next && next !== oneId && (await page.locator(`[data-rise-icon="${next}"]`).count()) === 1, next ?? "");
    await page.locator('[data-rise-view="all"]').click();
    check("job 5 (page): All at once shows every chat again", (await page.locator("[data-rise-icon]").count()) === 3);
  } catch (e) {
    check("the Usage page's race", false, String(e).slice(0, 300));
  } finally { await close(); }
}
const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
