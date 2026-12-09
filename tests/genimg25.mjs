/**
 * 🖼 GENIMG25: GPT Image 2.5 (Flare and Sunburst) in GENFEED. Nothing is spent: the generator is stood in.
 *
 *   node tests/genimg25.mjs                       part 1 only (the rules, no server)
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/genimg25.mjs http://localhost:3691
 * Covers: src/features/agents/gen/genCore.ts
 */
import { allowed, asksOf, costOf, modelOf, plan } from "../src/features/agents/gen/genCore.ts";

let fails = 0;
const check = (name, ok, detail = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${name}${!ok && detail ? ` (${detail})` : ""}`); if (!ok) fails++; };

const SLUGS = ["openai/gpt-image-2.5-flare", "openai/gpt-image-2.5-sunburst"];
const SENT = { prompt: "a stone brick texture", aspect_ratio: "1024x1024", quality: "high", output_format: "png", background: "auto" };
const ask = { id: "gpt1", kind: "picture", prompt: SENT.prompt, models: SLUGS, n: 4, at: 1 };

console.log("Part 1: the rules");
check("both models may run", SLUGS.every(allowed));
check("both are pictures, by name", SLUGS.map((s) => `${modelOf(s)?.kind} ${modelOf(s)?.name}`).join() === "picture GPT Image 2.5 Flare,picture GPT Image 2.5 Sunburst");
check("a chat's ask keeps both", asksOf({ asks: [ask] })[0]?.models.join() === SLUGS.join());
for (const s of SLUGS) check(`input shape: ${s}`, JSON.stringify(modelOf(s)?.input(SENT.prompt, 7)) === JSON.stringify(SENT), JSON.stringify(modelOf(s)?.input(SENT.prompt, 7)));
const cost = costOf(plan(ask, 4, undefined, (i) => i));
check("4 samples cost about 21¢", cost === 0.21, String(cost));

/** A 2×2 orange PNG. */
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR4nGP8z8Dwn4GBgYGJAQoAAB0EAgFBn8UwAAAAAElFTkSuQmCC", "base64");
const BASE = process.argv[2];
if (BASE) await partTwo(BASE);
console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);

async function partTwo(BASE) {
  console.log("Part 2: one run in the pane, on a stood-in generator");
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const feed = { updated: new Date().toISOString(), decisions: 0, coordinators: [{ id: "c1", name: "Coordinator 75", chats: [
    { id: "gen-chat", name: "Gen demo", code: "GENDEMO", emoji: "🖼", state: "working", sentAt: new Date().toISOString(), lastSeen: new Date().toISOString(), note: "asks for pictures" },
  ] }] };
  const started = [];
  let toReplicate = 0;
  const browser = await chromium.launch({ args: ["--no-sandbox", ...(process.env.CHROMIUM_ARGS ? process.env.CHROMIUM_ARGS.split(" ") : [])] });
  const errors = [];
  try {
    const origin = new URL(BASE).origin;
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await ctx.route("http://127.0.0.1:47821/**", (r) => {
      const u = new URL(r.request().url());
      const cors = { "access-control-allow-origin": origin, vary: "Origin" };
      const json = (body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
      if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" } });
      if (u.pathname === "/health") return json({ helper: true, paired: true });
      if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
      if (u.pathname === "/lanes") return json({ feed, beats: [], now: Date.now() });
      if (u.pathname === "/lanes/file/open/research/genq-gendemo.json") return json({ version: 1, lane: "GENDEMO", asks: [ask] });
      if (u.pathname.startsWith("/lanes/file/")) return json({}, 404);
      return json({ ok: true });
    });
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed, beats: [], now: Date.now() }) }));
    await ctx.route("**/api/agents/gen", (r) => {
      const b = JSON.parse(r.request().postData() || "{}");
      const ok = (body) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, ...body }) });
      if (b.start) { const id = `stand${started.length}x${Date.now().toString(36)}`; started.push({ id, ...b.start }); return ok({ id }); }
      if (b.look) return ok({ status: "succeeded", seconds: 1, outputs: [`https://stand.in/${b.look}.png`] });
      return ok({});
    });
    await ctx.route("https://stand.in/**", (r) => r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*" }, contentType: "image/png", body: PNG }));
    await ctx.route("https://api.replicate.com/**", (r) => { toReplicate++; return r.abort(); });
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.removeItem("polio.genfeed"); } catch {} });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(60_000);
    await openBoard(page, BASE, "solface");
    await page.locator("[data-agents-key]").click();
    const pane = page.locator('[data-gen-feed="GENDEMO"]').first();
    await pane.waitFor({ timeout: 30_000 }).catch(() => {});
    if (!(await pane.count())) { await page.locator('[data-manager-pane="gen-chat"] [data-manager-pane-head]').first().click().catch(() => {}); await pane.waitFor({ timeout: 20_000 }); }
    await pane.locator('[data-gen-iterations="gpt1"]').click();
    const runText = (await pane.locator("[data-gen-run]").textContent()) ?? "";
    check("Run says 4 and about 21¢", /Run 4 · about 21¢/.test(runText), runText);
    await pane.locator("[data-gen-run]").click();
    const pics = '[data-gen-feed="GENDEMO"] [data-gen-state="done"][data-gen-file="image"] img';
    await page.waitForFunction((q) => document.querySelectorAll(q).length >= 4, pics).catch(() => {});
    check("four pictures feed into the pane", (await page.locator(pics).count()) === 4);
    check("both models were sent the mapped input", started.length === 4 && new Set(started.map((s) => s.model)).size === 2 && started.every((s) => JSON.stringify(s.input) === JSON.stringify(SENT)), JSON.stringify(started));
    check("0 calls to api.replicate.com", toReplicate === 0, String(toReplicate));
    check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 300));
  } finally { await browser.close(); }
}
