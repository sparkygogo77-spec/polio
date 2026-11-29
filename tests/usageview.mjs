/**
 * 📈 USAGEVIEW (J, 29 Nov 2026): every usage section behind one key, and a "now" graph where every chat under a
 * coordinator is a bar on one shared scale, in its colour, front to back smallest to largest, the newest stack being
 * the live coordinator's; a chat with a program on this PC carries that program's line; bars wear their kit icons and
 * hovering a kit shows which chats use it. Plus agents/save-transcripts.mjs copying coordinators' chat records.
 *
 * Part 1, no browser: graphs/now.ts on a made-up usage read, and save-transcripts on a temp Pleo folder.
 * Part 2 (with a Builder URL): the one key opens the workspace with the now graph, running lines, the kit strip whose
 * hover lights the chats that use it, the kits section and the long-term graph; Escape puts it away.
 *
 *   node tests/usageview.mjs
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/usageview.mjs http://localhost:3262
 * Covers: src/features/agents/graphs/, src/features/agents/running/, agents/save-transcripts.mjs (in Pleo)
 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

let now;
try { now = await import("../src/features/agents/graphs/now.ts"); } catch (e) { check("the now graph's model exists", false, String(e.message).slice(0, 120)); console.log("\n0 of 1 passed"); process.exit(1); }

const chat = (id, kind, from, tokens, more = {}) => ({ id, kind, n: kind === "coordinator" ? Number(id.slice(1)) : null, code: id.toUpperCase(), name: id, emoji: "•", colour: "", runBy: null, from, to: null, contextEnd: null, contextPeak: null, compactions: 0, tokens, live: false, ...more });
const chats = [
  chat("c1", "coordinator", "2026-11-01T00:00:00Z", 100),
  ...Array.from({ length: 7 }, (_, i) => chat(`c${i + 2}`, "coordinator", `2026-11-${10 + i}T00:00:00Z`, 50)),
  chat("a", "lane", "2026-11-16T01:00:00Z", 900, { runBy: "c8" }),
  chat("b", "lane", "2026-11-16T02:00:00Z", 30, { runBy: "c8" }),
  chat("d", "lane", "2026-11-16T03:00:00Z", null, { runBy: "c8" }),
  chat("e", "lane", "2026-11-02T00:00:00Z", 10, { runBy: "c1" }),
];
const run = new Map([["d", { status: "idle", idleMin: 7, mb: 344, stopsAt: Date.parse("2026-11-29T00:03:00Z"), running: [] }], ["c1", { status: "busy", idleMin: 0, mb: 1500, stopsAt: null, running: ["bash.exe"] }]]);
const kits = (id, coord) => (coord ? ["coordinator"] : id === "a" ? ["builder-lane", "merge-request"] : ["builder-lane"]);
const st = now.nowStacks(chats, { kits, run });
check("stacks run oldest to newest, the newest last", st.at(-1)?.id === "c8", st.map((s) => s.id).join(","));
check("at most six, but an old coordinator with a program running stays", st.length === 7 && st[0].id === "c1" && st[0].live, st.map((s) => `${s.id}${s.live ? "*" : ""}`).join(","));
const c8 = st.at(-1);
check("a stack's bars go front to back smallest to largest, its own chat among them", c8.bars.map((b) => b.id).join(",") === "d,b,c8,a", c8.bars.map((b) => `${b.id}:${b.tokens}`).join(" "));
check("a chat not read for tokens yet stands at 0, unmeasured, and still carries its program", c8.bars[0].tokens === 0 && !c8.bars[0].measured && c8.bars[0].run?.mb === 344);
check("the running line says state, memory and when it stops", now.runLine(run.get("d"), Date.parse("2026-11-29T00:00:00Z")) === "idle 7 min · 344 MB · stops in 3 min", now.runLine(run.get("d"), Date.parse("2026-11-29T00:00:00Z")));
check("a busy program says busy and GB", now.runLine(run.get("c1")) === "busy · 1.5 GB · running 1", now.runLine(run.get("c1")));
check("every bar wears its kits", c8.bars.find((b) => b.id === "a").kits.join("+") === "builder-lane+merge-request");
check("a kit's hover finds the chats that use it", now.barsUsing(st, "merge-request").join(",") === "a" && now.barsUsing(st, "coordinator").length === 7);
check("the kit strip lists the kits worn, most used first", now.kitsOnGraph(st)[0].id === "coordinator" && now.kitsOnGraph(st).some((k) => k.id === "merge-request"));

/* save-transcripts: a temp Pleo with usage.json naming two coordinators' cli ids and a lane's; only coordinators copy. */
const pleo = "C:/Users/Josh/Downloads/Pleo", script = join(pleo, "agents/save-transcripts.mjs");
if (!existsSync(script)) check("agents/save-transcripts.mjs exists", false);
else {
  const tmp = mkdtempSync(join(tmpdir(), "usageview-"));
  try {
    const proj = join(tmp, "proj"); mkdirSync(proj); mkdirSync(join(tmp, "handovers"));
    writeFileSync(join(tmp, "handovers/usage.json"), JSON.stringify({ chats: { k1: { kind: "coordinator", n: 41, cli: "11111111-aaaa" }, k2: { kind: "coordinator", n: 42, cli: "22222222-bbbb" }, l1: { kind: "lane", code: "X", cli: "33333333-cccc" } } }));
    writeFileSync(join(proj, "11111111-aaaa.jsonl"), '{"type":"assistant","message":{"content":[{"type":"thinking","thinking":"hm"}]}}\n');
    writeFileSync(join(proj, "33333333-cccc.jsonl"), "{}\n");
    const out = execFileSync(process.execPath, [script, "--pleo", tmp, "--projects", proj], { encoding: "utf8" });
    const got = readdirSync(join(tmp, "handovers/logs/transcripts"));
    check("save-transcripts copies each coordinator's record, thinking included, and no lane's", got.length === 1 && got[0].startsWith("C41-"), got.join(","));
    check("it says what is missing and the folder size", /1 missing/.test(out) && /folder/i.test(out), out.trim().split("\n").slice(-1)[0]);
    const again = execFileSync(process.execPath, [script, "--pleo", tmp, "--projects", proj], { encoding: "utf8" });
    check("a second run copies nothing unchanged", /0 copied/.test(again), again.trim().split("\n")[0]);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

const url = process.argv[2];
if (url) {
  const { open } = await import("./header-lib.mjs");
  const { page, close } = await open(url.replace(/\/$/, ""));
  try {
    const key = page.locator("[data-graphs-key]").first();
    await key.waitFor({ timeout: 90_000 });
    check("one usage key in the C-Panel's head", (await key.getAttribute("aria-label")) === "Usage");
    await key.click();
    await page.locator("[data-usage-now]").waitFor({ timeout: 20_000 });
    const s = await page.evaluate(() => ({
      sections: [...document.querySelectorAll("[data-usage-section]")].map((x) => x.getAttribute("data-usage-section")),
      stacks: document.querySelectorAll("[data-now-stack]").length,
      bars: [...document.querySelectorAll("[data-now-bar]")].map((b) => Number(b.getAttribute("data-tokens"))),
      kitsOnBars: document.querySelectorAll("[data-now-bar] [data-bar-kit]").length,
      strip: document.querySelectorAll("[data-now-kit]").length,
      says: document.querySelector("[data-graphs-says]")?.textContent ?? "",
    }));
    console.log("       ", JSON.stringify(s).slice(0, 300));
    check("one workspace holds now, running, kits and the long-term graph", ["now", "running", "kits", "lengths"].every((x) => s.sections.includes(x)), s.sections.join(","));
    check("the now graph has stacks with bars wearing kit icons", s.stacks > 0 && s.bars.length > 0 && s.kitsOnBars > 0);
    check("the long-term graph is still there", /^(Falling|Rising|Flat|Not enough)/.test(s.says), s.says);
    const first = page.locator("[data-now-kit]").first();
    if (await first.count()) {
      await first.hover();
      await page.waitForTimeout(200);
      const h = await page.evaluate(() => ({ tip: document.querySelector("[data-now-kit-tip]")?.textContent ?? "", lit: document.querySelectorAll("[data-now-bar][data-lit='on']").length, dim: document.querySelectorAll("[data-now-bar][data-lit='off']").length }));
      check("hovering a kit lights the chats that use it and names them", h.lit > 0 && h.tip.length > 0, JSON.stringify(h).slice(0, 160));
    }
    if (process.env.USAGE_SHOT) await page.screenshot({ path: process.env.USAGE_SHOT });
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    check("Escape puts it away", (await page.locator("[data-graphs-stage]").count()) === 0);
  } finally { await close(); }
}

const passed = results.filter(Boolean).length;
console.log(`\n${passed} of ${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
