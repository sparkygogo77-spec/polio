#!/usr/bin/env node
/**
 * REACH (J, 2026-11-16; Pleo/handovers/open/reach-brief.md): when Chrome has not let the Builder reach the PC, the
 * Agents panel says so and gives the way through, instead of blaming the Helper.
 *
 *   1 no permission given, stub Helper up: the new words and Allow show; "Helper not answering" does not;
 *     Allow in a browser that is not Chrome itself (here headless) gives "open the Builder in Chrome itself";
 *     the permission given afterwards clears the strip by itself (the permission's change event);
 *   2 permission given, stub Helper up: no red strip; the column shows;
 *   3 permission given, stub Helper down: "Helper not answering" and Start the helper, as today;
 *   4 the kept copy drawn: the "as of" line shows.
 *
 * Chrome's real check stays on: the Builder's port is marked a public site (`--ip-address-space-overrides`), so its
 * reads of 127.0.0.1 are loopback requests Chrome guards. Never `--disable-features=LocalNetworkAccessChecks`.
 * Reads meant for the Helper (127.0.0.1:47821) are sent on, with Chrome's check intact (`route.continue`), to a stub
 * on this lane's own port: nothing reaches J's running Helper.
 *
 *   node tests/reach-panel.mjs http://127.0.0.1:3107        (a build of this branch on 3107)
 *
 * Covers: src/features/agents/panel/connect.ts, src/features/agents/AgentsLeft.tsx, src/features/agents/feed.ts
 */
import http from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createJiti } from "jiti";

const here = dirname(fileURLToPath(import.meta.url));
const BASE = (process.argv[2] ?? "http://127.0.0.1:3107").replace(/\/$/, "");
const ORIGIN = new URL(BASE).origin;
const HELPER = "http://127.0.0.1:47821";
const STUB_PORT = Number(process.env.REACH_STUB_PORT ?? 47907);
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const jiti = createJiti(import.meta.url, { alias: { "@": join(here, "..", "src") } });
const C = await jiti.import(join(here, "..", "src", "features", "agents", "panel", "connect.ts"));
const F = await jiti.import(join(here, "..", "src", "features", "agents", "panel", "fixture.ts"));

/* ---------------------------------------------------------------- the pure part */
check("the three cases: granted or no answer = off, denied = blocked, prompt = ask", C.reachCase("granted") === "off" && C.reachCase("unknown") === "off" && C.reachCase("denied") === "blocked" && C.reachCase("prompt") === "ask");
check("the newer name is asked first", C.ACCESS_NAMES[0] === "loopback-network" && C.ACCESS_NAMES.includes("local-network-access"));
check("the way by hand names the setting Chrome shows", C.byHandWords("loopback-network").includes("Loopback network") && C.blockedWords("loopback-network").includes("Loopback network") && C.blockedWords("local-network-access") === C.BLOCKED_WORDS);
check("Chrome itself is told from a Chromium inside an app", C.isChromeItself({ userAgentData: { brands: [{ brand: "Google Chrome" }] } }) && !C.isChromeItself({ userAgentData: { brands: [{ brand: "Chromium" }] } }) && !C.isChromeItself(undefined));
check("an empty list says Chrome has not allowed, not that the helper is off", C.emptyWords({ asked: true, helperState: "off", access: "prompt", reached: false }) === C.ASK_WORDS);

/* ---------------------------------------------------------------- the stub Helper, on this lane's own port */
const raw = JSON.parse(JSON.stringify(F.FIXTURE_RAW));
let stubUp = true;
const stub = http.createServer((q, s) => {
  const cors = { "access-control-allow-origin": ORIGIN, vary: "Origin", "access-control-allow-private-network": "true", "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" };
  if (!stubUp) { s.destroy(); return; }
  const u = new URL(q.url, "http://x");
  const json = (b, st = 200) => { s.writeHead(st, { ...cors, "content-type": "application/json" }); s.end(JSON.stringify(b)); };
  if (q.method === "OPTIONS") { s.writeHead(204, cors); return s.end(); }
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes") return json({ feed: raw, beats: [], now: Date.now() });
  if (u.pathname === "/dock") { s.writeHead(200, { "content-type": "text/html" }); return s.end(`<!doctype html><title>dock stub</title><script>parent.postMessage({ source: "polio-dock", kind: "pair-state", state: "live" }, "*");</script>`); }
  return json({ ok: false }, 404);
});
await new Promise((res) => stub.listen(STUB_PORT, "127.0.0.1", res));

const browser = await chromium.launch({ args: ["--no-sandbox", `--ip-address-space-overrides=${new URL(BASE).host}=public`] });
const errors = [];
const url = `${BASE}/showcase/agents-panel?only=left&h=760`;
const waitFor = (page, fn, arg, ms = 30000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true).catch(() => false);

/** A fresh browser: `grant` gives Chrome's permission; `kept` puts an old copy of the chats in this browser. */
async function open({ grant, kept }) {
  const ctx = await browser.newContext({ viewport: { width: 900, height: 820 } });
  if (grant) await ctx.grantPermissions(["local-network-access"], { origin: ORIGIN });
  await ctx.route("**/api/lanes**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  /* To the stub, with Chrome's own check still applied (continue, not fulfill: a fulfilled route skips it). */
  await ctx.route(`${HELPER}/**`, (r) => r.continue({ url: r.request().url().replace(HELPER, `http://127.0.0.1:${STUB_PORT}`) }));
  if (kept) await ctx.addInitScript((k) => { try { localStorage.setItem("polio.lanes.last", JSON.stringify(k)); localStorage.setItem("polio.helper.seen", "1"); } catch { /* none */ } }, kept);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(url, { waitUntil: "load", timeout: 180_000 });
  await waitFor(page, () => !!document.querySelector("[data-agents-left]"), undefined, 120_000);
  return { ctx, page };
}
const text = (page) => page.evaluate(() => document.querySelector("[data-agents-left]")?.innerText ?? "").catch(() => "");

try {
  /* ---- 1: no permission, stub up. */
  {
    const { ctx, page } = await open({ grant: false });
    const perm = await page.evaluate(async () => { try { return (await navigator.permissions.query({ name: "loopback-network" })).state; } catch { return (await navigator.permissions.query({ name: "local-network-access" })).state; } });
    const asked = await waitFor(page, () => document.querySelector("[data-agents-setup]")?.getAttribute("data-agents-reach") === "ask");
    const t = await text(page);
    check("1 no permission: Chrome says 'prompt'", perm === "prompt", perm);
    check("1 no permission, stub up: the new words show", asked && t.includes("Chrome has not yet allowed the Builder to reach this PC"), t.split("\n").slice(0, 3).join(" | "));
    check("1 the Allow button shows, first, and Start the helper is not the main button", (await page.locator("[data-agents-allow]").count()) === 1 && (await page.evaluate(() => { const a = document.querySelector("[data-agents-allow]"), s = document.querySelector("[data-agents-start]"); return !!a && !!s && !!(a.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING) && !s.className.includes("font-bold"); })));
    check("1 'Helper not answering' does not show", !t.includes("Helper not answering"));
    await page.screenshot({ path: join(here, "..", "..", "handovers", "open", "reach", "case-1-ask.png") }).catch(() => {});
    await page.locator("[data-agents-allow]").click();
    const after = await waitFor(page, () => ["open-in-chrome", "by-hand"].includes(document.querySelector("[data-agents-ask-words]")?.getAttribute("data-agents-ask-words") ?? ""));
    const t2 = await text(page);
    check("1 Allow pressed, nothing given, not Chrome itself (headless): 'Open the Builder in Chrome itself'", after && t2.includes("Open the Builder in Chrome itself"), t2.split("\n").slice(0, 2).join(" | "));
    await page.screenshot({ path: join(here, "..", "..", "handovers", "open", "reach", "case-1c-open-in-chrome.png") }).catch(() => {});
    await ctx.grantPermissions(["local-network-access"], { origin: ORIGIN });
    const cleared = await waitFor(page, () => !document.querySelector("[data-agents-setup]"), undefined, 15000);
    check("1 the permission given: the strip clears by itself", cleared);
    await ctx.close();
  }
  /* ---- 2: permission given, stub up. */
  {
    const { ctx, page } = await open({ grant: true });
    const col = await waitFor(page, () => !!document.querySelector("[data-message-void] [data-void-text]") || /Merges|coordinator/i.test(document.querySelector("[data-agents-left]")?.innerText ?? ""));
    await page.waitForTimeout(4000);
    check("2 permission given, stub up: no red strip", (await page.locator("[data-agents-setup]").count()) === 0);
    check("2 the column shows", col);
    await page.screenshot({ path: join(here, "..", "..", "handovers", "open", "reach", "case-2-column.png") }).catch(() => {});
    await ctx.close();
  }
  /* ---- 3 and 4: permission given, stub down, an old copy kept in this browser. */
  {
    stubUp = false;
    const readAt = Date.now() - 2 * 3600_000;
    const kept = { raw: { feed: raw, beats: [], now: readAt }, base: `${HELPER}/lanes/file`, readAt };
    const { ctx, page } = await open({ grant: true, kept });
    const off = await waitFor(page, () => document.querySelector("[data-agents-setup]")?.getAttribute("data-agents-reach") === "off");
    const t = await text(page);
    check("3 permission given, stub down: 'Helper off' (SLIM, 22 Nov: one row) and Start the helper", off && t.includes("Helper off") && (await page.locator("[data-agents-start]").count()) === 1 && (await page.locator("[data-agents-allow]").count()) === 0);
    const asOf = await waitFor(page, () => !!document.querySelector("[data-agents-kept-as-of]"));
    const line = asOf ? await page.locator("[data-agents-kept-as-of]").innerText() : "";
    check("4 the kept copy drawn: its age shows, once, on the Helper's line (SLIM)", asOf && /rows from 2 h ago/.test(line), line);
    await page.screenshot({ path: join(here, "..", "..", "handovers", "open", "reach", "case-3-4-off-as-of.png") }).catch(() => {});
    await ctx.close();
  }
} catch (e) {
  check("the run", false, String(e).slice(0, 300));
} finally {
  await browser.close();
  stub.close();
}
check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
const bad = results.filter((x) => !x).length;
console.log(`${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
