#!/usr/bin/env node
/**
 * 📋 PANECONTEXT in the Builder (J, 7 Dec 2026, his drawing: the small pane at the right of a chat pane's head).
 * A stand-in feed with one lane whose row carries its context, model, kit and a finished file; a stand-in context
 * door built from a stand-in transcript (`fromTranscript`). Checks: the key sits in the head's right side and shows
 * the % used from the row; pressed, the small pane opens under it with the parts, Environment, Connectors and every
 * output (md and py), each with an icon; with no door it still shows the row's total and says the door is missing.
 * Saves pictures for the drawing loop when `--shots <dir>` is given.
 *
 *   node tests/panecontext.mjs http://localhost:3660 [--shots <dir>]
 *
 * Covers: src/features/agents/panel/context/*, src/features/agents/AgentsManager.tsx (one line)
 */
import { existsSync, mkdirSync } from "node:fs";
import { fromTranscript } from "../src/features/agents/panel/context/model.ts";

const BASE = (process.argv[2] ?? "http://localhost:3660").replace(/\/$/, "");
const si = process.argv.indexOf("--shots"), SHOTS = si > 0 ? process.argv[si + 1] : "";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C19 = { id: uid(19), name: "Coordinator 19", code: "C19", emoji: "🧭", state: "work", kind: "coordinator", lastSeen: ago(1) };
const LANE = { id: uid(41), name: "Mob states", code: "MOBSTATES", emoji: "🧪", lane: "mobstates", state: "work", kind: "lane", runBy: C19.id, lastSeen: ago(2),
  model: "Opus 5.5", effort: "medium", kit: "builder-lane", contextTokens: 288400, contextPct: 28.8, files: [{ path: "handovers/open/mobstates/mobstates2-brief.md", label: "Brief", kind: "guide", size: 2100, version: null }] };
const BARE = { id: uid(42), name: "Lasso", code: "LASSO", emoji: "🪢", lane: "lasso", state: "work", kind: "lane", runBy: C19.id, lastSeen: ago(3), contextTokens: 50000, contextPct: 25 };
const FEED = { decisions: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C19, LANE, BARE] }] };

const use = (n) => ({ input_tokens: 2, cache_read_input_tokens: n - 2, cache_creation_input_tokens: 0 });
const tool = (name, file_path) => ({ type: "tool_use", name, input: file_path ? { file_path } : {} });
const TRANSCRIPT = [
  { type: "attachment", attachment: { type: "skill_listing", text: "s".repeat(30800) } },
  { type: "attachment", attachment: { type: "mcp_instructions_delta", text: "i".repeat(4000) } },
  { type: "attachment", attachment: { type: "nested_memory", text: "m".repeat(3000) } },
  { type: "attachment", attachment: { type: "instructions", text: "c".repeat(2000) } },
  { type: "assistant", cwd: "C:\\Users\\Josh\\Downloads\\New folder", gitBranch: "HEAD", effort: "medium", message: { model: "claude-opus-5-5[1m]", usage: use(47000), content: [tool("mcp__vercel__list_deployments")] } },
  { type: "assistant", message: { model: "claude-opus-5-5[1m]", usage: use(288400), content: [tool("Write", "C:\\w\\mobstates2-brief.md"), tool("Write", "C:\\w\\mobstates.md"), tool("Write", "C:\\w\\stills.py"), tool("Write", "C:\\w\\make_grid.py"), tool("Write", "C:\\w\\state_cut.py")] } },
];
const DOOR = { ok: true, context: fromTranscript(TRANSCRIPT) };

const { chromium } = await import("playwright-core");
const { openBoard } = await import("./lib/board.mjs");
const HELPER = "http://127.0.0.1:47821";
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
try {
  const ctx = await browser.newContext({ viewport: { width: 1578, height: 1167 } });
  const origin = new URL(BASE).origin;
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (u.pathname === "/lanes/context") return u.searchParams.get("id") === LANE.id ? json(DOOR) : json({ ok: false, error: "no door" }, 404);
    if (method === "POST") return json({ ok: true });
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.route("**/api/lanes/context**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch {} });
  const page = await ctx.newPage();
  page.setDefaultTimeout(60_000);
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").click({ timeout: 150_000 });
  const pane = `[data-manager-pane="${LANE.id}"]`;
  const key = `${pane} [data-manager-pane-head] [data-pane-context-key]`;
  await page.locator(key).waitFor({ timeout: 30_000 });

  const head = await page.evaluate(({ pane, key }) => {
    const h = document.querySelector(`${pane} [data-manager-pane-head]`).getBoundingClientRect(), k = document.querySelector(key).getBoundingClientRect();
    const q = document.querySelector(`${pane} [data-manager-pane-head] [data-manager-name]`)?.getBoundingClientRect();
    return { pct: document.querySelector(`${key} [data-pane-context-pct]`)?.getAttribute("data-pane-context-pct"), right: h.right - k.right, inHead: k.top >= h.top - 1 && k.bottom <= h.bottom + 1, afterName: q ? k.left > q.right : false };
  }, { pane, key });
  check("1. The key sits at the right of the pane's head, after the name", head.inHead && head.afterName && head.right < 40, JSON.stringify(head));
  check("2. It shows the % used from the row before anything is pressed", head.pct === "29", JSON.stringify(head));
  if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.locator(pane).screenshot({ path: `${SHOTS}/pane-shut.png` }); }

  await page.locator(key).click();
  await page.locator("[data-pane-context][data-pane-context-source=transcript]").waitFor({ timeout: 15_000 });
  const got = await page.evaluate(() => {
    const p = document.querySelector("[data-pane-context]");
    const all = (s) => [...p.querySelectorAll(s)];
    return {
      parts: all("[data-pane-context-part]").map((x) => x.getAttribute("data-pane-context-part")),
      env: all("[data-pane-context-env]").map((x) => `${x.getAttribute("data-pane-context-env")}:${!!x.querySelector("svg")}`),
      conn: all("[data-pane-context-connector]").map((x) => `${x.getAttribute("data-pane-context-connector")}:${!!x.querySelector("svg")}`),
      out: all("[data-pane-context-output]").map((x) => `${x.textContent.trim()}:${x.getAttribute("data-pane-context-output")}:${!!x.querySelector("svg")}`),
      w: p.getBoundingClientRect().width, text: p.textContent,
    };
  });
  check("3. The parts are listed, free space last", got.parts[0] === "messages" && got.parts.includes("skills") && got.parts.at(-1) === "free", got.parts.join());
  check("4. Environment options each with an icon (computer, folder, model, kit)", ["computer", "folder", "model", "kit", "instructions", "memory"].every((k) => got.env.includes(`${k}:true`)), got.env.join());
  check("5. Connectors with an icon", got.conn.join() === "Vercel:true", got.conn.join());
  const names = ["mobstates2-brief.md", "mobstates.md", "stills.py", "make_grid.py", "state_cut.py"];
  check("6. Every output shown, md and py each with its icon", names.every((n) => got.out.some((o) => o.startsWith(`${n}:`) && o.endsWith(":true"))) && got.out.length === 5, got.out.join(" | "));
  check("7. 1M window read as the picture writes it", /29% used/.test(got.text) && /288\.4K \/ 1M/.test(got.text), got.text.slice(0, 80));
  check("8. It is small", got.w <= 300, String(got.w));
  if (SHOTS) await page.locator("[data-pane-context]").screenshot({ path: `${SHOTS}/pane-open.png` });

  await page.locator("[data-pane-context-picture]").click();
  check("9. Picture → interface opens and says what it cannot do", await page.locator("[data-picture-interface-cannot]").waitFor({ timeout: 10_000 }).then(() => true, () => false));
  /* J's own picture 5 through it: Claude's panel should come out as several sections of rows with icons. */
  const P5 = new URL("../../handovers/open/markup/2026-12-07/202652242-e5.webp", import.meta.url);
  if (existsSync(P5)) {
    await page.locator("[data-picture-interface-file]").setInputFiles(P5.pathname.replace(/^\/([A-Z]:)/, "$1").replace(/%20/g, " "));
    await page.locator("[data-picture-interface-view=rows]").click(); // 🧩 UIEDITOR: Boxes is the first view now
    await page.locator("[data-picture-interface-rows] li").first().waitFor({ timeout: 15_000 });
    const pic = await page.evaluate(() => ({ sections: document.querySelectorAll("[data-picture-interface-section]").length, rows: [...document.querySelectorAll("[data-picture-interface-row]")].map((x) => x.getAttribute("data-picture-interface-row")), icons: document.querySelectorAll("[data-picture-interface-rows] img").length, said: document.querySelector("[data-picture-interface-said]")?.textContent }));
    check("9b. J's picture 5 comes out as sections of rows, icons cut out", pic.sections >= 3 && pic.rows.length >= 15 && pic.icons >= 8 && pic.rows.includes("heading"), JSON.stringify(pic));
  }
  if (SHOTS) await page.locator("[data-picture-interface]").screenshot({ path: `${SHOTS}/picture-tool.png` });
  await page.locator("[data-picture-interface] [aria-label=Close]").click();
  await page.keyboard.press("Escape");

  const bare = `[data-manager-pane="${BARE.id}"] [data-pane-context-key]`;
  await page.locator(bare).click();
  await page.locator("[data-pane-context-door=missing]").waitFor({ timeout: 15_000 });
  const b = await page.locator("[data-pane-context]").textContent();
  check("10. No door: the row's total stands and it says the door is missing", /25% used/.test(b) && /50K \/ 200K/.test(b), b.slice(0, 120));
} catch (e) { check("the Builder run", false, String(e?.message ?? e).split("\n")[0]); }
await browser.close();

const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
