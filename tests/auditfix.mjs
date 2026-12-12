#!/usr/bin/env node
/**
 * 🧯 AUDITFIX (J, 10 Dec 2026: "swarm and audit the builder"): the bugs the last Builder check found, each pressed the way J does.
 *
 *   1. Home: no page card at the bottom is under anything once scrolled to, and nothing of the board shows through them.
 *   3. /models and Home's Models card show every model's card; /studio and /studio/design show the board; pages opened
 *      earlier never cover Home, and one press in "Open now" brings one back.
 *   6. The bicycle samples are answered by the server, and the Library lists them without "Reading…".
 *   7. Audit and optimize has an audit to show.
 *   8. The coordinator key's right-click is its own menu, not the board's; a C-Panel part's right-click opens its look menu.
 *
 *   PW_DEV=3768 node --import ../shared/pw-args.mjs tests/auditfix.mjs http://localhost:3768 [shots-dir]
 *
 * Covers: src/features/home/store.ts, place.ts, HomeLayer.tsx, AllPages.tsx, pages.ts, src/features/models/ModelsRedirect.tsx,
 *         src/features/research/live.ts, src/app/api/research/[id]/route.ts, src/app/api/studio/audit/route.ts, src/features/agents/index.ts
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const BASE = (process.argv[2] ?? "http://localhost:3768").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let fail = 0;
const check = (name, ok, extra = "") => { if (ok !== true) fail++; console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${extra ? `: ${extra}` : ""}`); };

const browser = await chromium.launch({ args: ["--no-sandbox"], timeout: 600_000 });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
/* Nothing is sent: only reads go through. */
await ctx.route("**/*", (r) => (["GET", "HEAD", "OPTIONS"].includes(r.request().method()) ? r.continue() : r.fulfill({ status: 200, contentType: "application/json", body: "{}" })));
const page = await ctx.newPage();
page.setDefaultTimeout(60_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.jpg`, type: "jpeg", quality: 60 }).catch(() => {}); };
const go = async (path, ready) => {
  /* A busy PC's dev server can stall on a first compile: asked once more. */
  const to = () => page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 240_000 });
  await to().catch(to);
  await page.waitForSelector(ready, { state: "attached", timeout: 120_000 }).catch(() => {});
  await page.waitForTimeout(2500);
};
/** What a person sees in the middle of the pane: Home, a page, or the board. */
const front = () => page.evaluate(() => {
  const e = document.elementFromPoint(innerWidth / 2, 320);
  return e?.closest("[data-workspace-pages]") ? "page" : e?.closest("[data-home-layer]") ? (document.querySelector("[data-home-layer] [data-hub-mod]") ? "models" : "home") : e?.closest("[data-studio-pane]") ? "board" : e?.tagName ?? "nothing";
});

try {
  for (let i = 0; i < 90; i++) { if (await page.request.get(`${BASE}/icon.svg`, { timeout: 10_000 }).then((r) => r.ok(), () => false)) break; await page.waitForTimeout(2000); }
  /* 6 and 7: the server's own answers */
  for (const id of ["sample-bicycle-report", "sample-bicycle-timeline"]) {
    const r = await page.request.get(`${BASE}/api/research/${id}`, { timeout: 180_000 });
    check(`6. the server answers ${id}`, r.status() === 200 && /bicycle/i.test(await r.text()), String(r.status()));
  }
  const a = await page.request.get(`${BASE}/api/studio/audit`, { timeout: 180_000 });
  const aj = await a.json().catch(() => ({}));
  check("7. the audit route answers with a receipt, and no PC path in it", a.status() === 200 && aj.receipt?.features?.length > 10 && !/Users/.test(JSON.stringify(aj)), `${a.status()}, ${aj.receipt?.features?.length} features`);

  /* 1. Home's bottom cards */
  await go("/home", "[data-home-page]");
  const through = await page.evaluate(() => ["[data-studio-band]", "[data-console-outputs]", "[data-preview-window]"].filter((s) => [...document.querySelectorAll(s)].some((e) => e.getBoundingClientRect().height > 0 && getComputedStyle(e).visibility !== "hidden")));
  check("1. nothing of the board shows through Home's cards", through.length === 0, through.join(" "));
  const under = await page.evaluate(async () => {
    const out = [];
    for (const e of document.querySelectorAll("[data-home-layer] [data-home-page]")) {
      e.scrollIntoView({ block: "nearest" });
      await new Promise((r) => requestAnimationFrame(r));
      const r = e.getBoundingClientRect();
      for (const y of [r.top + 4, r.top + r.height / 2, r.bottom - 4]) { const h = document.elementFromPoint(r.left + r.width / 2, y); if (!h || !e.contains(h)) { out.push(`${e.getAttribute("data-home-page")} under ${h?.closest("[data-control-console]") ? "the tool bar" : h?.tagName + "." + [...(h?.attributes ?? [])].map((x) => x.name).join(",")}`); break; } }
    }
    return out;
  });
  check("1. every page card is clear of the tool bar, top to foot, once scrolled to", under.length === 0, under.join("; "));
  await page.locator('[data-home-page="panelmock"]').scrollIntoViewIfNeeded();
  await shot("1-home-foot");

  /* 3. the Models card, pressed */
  await page.locator('[data-home-page="models"]').click();
  await page.waitForTimeout(1500);
  check("3. Home's Models card opens the models", (await front()) === "models", `${await front()} at ${new URL(page.url()).pathname}`);

  /* 6. the Library card, pressed: listed at once */
  await go("/home", "[data-home-page]");
  await page.locator('[data-home-page="research"]').click();
  await page.waitForSelector('[data-workspace-page="/research"]');
  const listed = await page.waitForSelector('[data-row="sample-bicycle-report"]', { timeout: 60_000 }).then(() => true, () => false);
  check("6. the Library lists the bicycle report, no \"Reading…\"", listed && !(await page.locator('[data-workspace-page="/research"]').innerText()).includes("Reading…"));
  await shot("6-library");

  /* 3. a page left open does not cover Home */
  check("3. the Library is in front after its card is pressed", (await front()) === "page", await front());
  await page.locator("[data-home-key]").click();
  await page.waitForTimeout(800);
  check("3. the Home key shows Home, not the page left open", (await front()) === "home", await front());
  await go("/home", "[data-home-page]");
  check("3. /home shows Home with a page left open", (await front()) === "home", await front());
  await page.locator('[data-home-page="builds"]').hover({ timeout: 10_000 }).then(() => check("3. Home's cards take the pointer", true), (e) => check("3. Home's cards take the pointer", false, e.message.slice(0, 120)));
  await page.locator('[data-home-open="page:/research"]').click();
  await page.waitForTimeout(800);
  check("3. its chip in Open now brings the page back", (await front()) === "page", await front());
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-workspace-pages]", { timeout: 120_000 }).catch(() => {});
  await page.waitForTimeout(2500);
  check("3. a reload with a page open keeps that page", (await front()) === "page" && new URL(page.url()).pathname === "/builder", `${await front()} at ${new URL(page.url()).pathname}`);
  await page.locator('[data-workspace-close="/research"]').click();
  await page.waitForTimeout(800);
  check("3. closing the last page shows Home", (await front()) === "home" && new URL(page.url()).pathname === "/home", `${await front()} at ${new URL(page.url()).pathname}`);

  /* 3. the addresses */
  for (const path of ["/models", "/studio/models"]) { await go(path, "[data-hub-mod]"); check(`3. ${path} shows the models`, (await front()) === "models", await front()); await shot("3-models"); }
  /* A site with something on it (an empty board is never shown: 📑 PROPERPAGES 2). */
  await page.evaluate(() => window.__studioHistory.act("addNode", "box", 120, 120, { w: 400, h: 200, label: "Audit box" }));
  await page.waitForTimeout(3000);
  for (const path of ["/studio", "/studio/design"]) { await go(path, "[data-page-window]"); check(`3. ${path} shows the board`, (await front()) === "board", await front()); }
  await go("/builder", "[data-home-layer]");
  check("3. /builder still lands on Home", (await front()) === "home", await front());

  /* 7. the Audit card, pressed */
  await page.locator('[data-home-page="audit"]').click();
  await page.waitForFunction(() => /MB/.test(document.querySelector('[data-workspace-page="/builder/audit"]')?.textContent ?? ""), null, { timeout: 90_000 }).catch(() => {});
  await page.waitForTimeout(800);
  const audit = await page.evaluate(() => document.querySelector('[data-workspace-page="/builder/audit"]')?.textContent ?? document.body.innerText);
  check("7. Audit and optimize shows an audit", /MB/.test(audit) && !/No audit yet/.test(audit), audit.replace(/\s+/g, " ").slice(0, 120));
  await shot("7-audit");

  /* 8. the coordinator key, right-clicked */
  await go("/studio", "[data-agents-key]");
  const menu = () => page.evaluate(() => ({ items: [...document.querySelectorAll("[data-rightmenu] [role=menuitem]")].map((e) => e.innerText.trim().split("\n")[0]), wheel: document.querySelectorAll("[data-radial] [data-shard]").length, look: !!document.querySelector("[data-panelfont-menu]") }));
  await page.locator("[data-agents-key]").click({ button: "right" });
  await page.waitForTimeout(800);
  let m = await menu();
  check("8. the coordinator key has its own right-click, not the board's", m.wheel === 0 && m.items.some((t) => /^(Open|Close) the panel$/.test(t)) && !m.items.some((t) => /Strip|Add a part/.test(t)), JSON.stringify(m));
  await shot("8-key");
  const was = await page.evaluate(() => !!document.querySelector("[data-agents-left]"));
  await page.locator("[data-rightmenu] [role=menuitem]").filter({ hasText: /^(Open|Close) the panel/ }).click();
  await page.waitForTimeout(2500);
  check("8. its first item opens or closes the C-Panel", (await page.evaluate(() => !!document.querySelector("[data-agents-left]"))) !== was, `was ${was}`);
  if (was) { await page.locator("[data-agents-key]").click(); await page.waitForTimeout(2500); }
  const spot = await page.evaluate(() => { const l = document.querySelector("[data-agents-left]"); if (!l) return null; for (const e of l.querySelectorAll("[data-part-look], [data-manager-pane], span, b")) { const r = e.getBoundingClientRect(); if (r.width < 20 || r.height < 8 || r.top < 60 || r.bottom > innerHeight - 160) continue; const x = r.x + r.width / 2, y = r.y + r.height / 2; if (e.contains(document.elementFromPoint(x, y))) return [x, y, [...e.attributes].map((z) => z.name).join(" ")]; } return null; });
  if (spot) { await page.mouse.click(spot[0], spot[1], { button: "right" }); await page.waitForTimeout(800); m = await menu(); }
  check("8. a C-Panel part's right-click opens its look menu", !!spot && m.look && m.wheel === 0, JSON.stringify({ spot, ...m }).slice(0, 300));
  const real = errors.filter((e) => !/Loading chunk .* failed/.test(e)); // the dev server's own stalls
  check("no page errors", real.length === 0, real.slice(0, 3).join(" | "));
} catch (e) {
  check("the run finished", false, String(e).slice(0, 400));
}
await browser.close();
console.log(fail ? `${fail} failed` : "all green");
process.exit(fail ? 1 : 0);
