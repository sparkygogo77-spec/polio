#!/usr/bin/env node
/**
 * 🏷️ KINDS (J, 22 Nov 2026: "categorize the helper install as a script … identified as a script icon in the builder
 * … our work should be kept and documented and categoried seperately … Id want the options of every way it can be
 * ran or installed … the builder recognizing the type of program maybe or the agent identifying it").
 *
 *   1. pure: a said kind wins; with none the file type decides (.cmd is a script, .zip a folder, …); with neither it
 *      is not sorted; a row's products and files keep `kind`, `path` and `ways`; counts per kind.
 *   2. `agents/product.mjs` on a temp lanes.json: the four old arguments still work; `--kind`, `--path` and `--way`
 *      land on the product; a wrong kind is refused.
 *   3. in the Builder (when a base URL is given), with a stand-in Helper: What it made shows one product of each
 *      kind with its icon; the one with no kind and a `.cmd` path shows the script icon; the script with three ways
 *      lists them whole; the kinds row counts each kind and filters; a Download card shows its file's kind and ways;
 *      and the Helper's installer is marked a script with every way to run or install it.
 *
 *   node tests/product-kinds.mjs [base-url]
 *
 * Covers: src/features/agents/kinds/, src/features/agents/lanes.ts, src/features/agents/panel/ProductsPage.tsx,
 *   src/features/agents/panel/DownloadCard.tsx, src/features/agents/AgentsLeft.tsx, agents/product.mjs
 */
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.argv[2]?.replace(/\/$/, "") ?? "";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const done = () => { const p = results.filter(Boolean).length; console.log(`\n${p}/${results.length} passed`); process.exit(p === results.length ? 0 : 1); };

const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const LONG = `& ([scriptblock]::Create((irm 'https://raw.githubusercontent.com/sparkygogo77-spec/polio/${"a1b2c3d4".repeat(5)}/helper/install/install.ps1'))) -Commit ${"a1b2c3d4".repeat(5)} -AtLogOn:$false -Name 'Polio Helper' -Quiet`;
const WAYS = [
  { label: "Double-click the file", line: "Polio Helper Setup.cmd" },
  { label: "Paste this line into PowerShell", line: LONG },
  { label: "From the Start menu when already installed", line: "Start menu > Update Polio Helper" },
];
const KINDS = ["script", "installer", "page", "picture", "folder", "guide", "model", "data"];
const product = (code, title, more = {}, m = 30) => ({ code, emoji: "", title, at: ago(m), ...more });
const C1 = { id: uid(1), name: "Coordinator 1", code: "C1", emoji: "", state: "work", kind: "coordinator", lane: "coordinator-1", lastSeen: ago(1), messages: [{ at: ago(4), text: "Steering." }] };
const MAKER = { id: uid(2), name: "Maker", code: "MAKER", emoji: "", lane: "maker", state: "done", kind: "lane", runBy: C1.id, lastSeen: ago(2), report: "You get: one of everything.",
  products: [
    ...KINDS.map((k, i) => product(`K${i}`, `One ${k}`, { kind: k }, 60 - i)),
    product("UNSET", "No kind, a cmd path", { path: "handovers/open/demo/run-me.cmd" }, 20),
    product("THREE", "A script with three ways", { kind: "script", ways: WAYS }, 10),
    product("BARE", "Nothing said and no file", {}, 5),
  ],
  files: [{ path: "handovers/open/demo/setup.cmd", label: "Helper setup", kind: "file", size: 900, version: 1, ways: WAYS.slice(0, 2) }] };
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C1, MAKER] }] };
const WANT = { script: 4, installer: 1, page: 1, picture: 1, folder: 1, guide: 1, model: 1, data: 1, unsorted: 1 };

/* ------------------------------------------------------------ 1. pure */
try {
  const K = await import("../src/features/agents/kinds/kinds.ts");
  const L = await import("../src/features/agents/lanes.ts");
  check("1: the list is the eight kinds", K.KINDS.join() === KINDS.join(), K.KINDS.join());
  const byType = { "a/run.cmd": "script", "x.ps1": "script", "tool.mjs": "script", "go.sh": "script", "Setup.exe": "installer", "a.msi": "installer", "index.html": "page", "shot.png": "picture", "p.jpg": "picture", "README.md": "guide", "ring.glb": "model", "ring.blend": "model", "rows.json": "data", "t.csv": "data", "handovers/open/kit": "folder", "kit.zip": "folder" };
  const wrong = Object.entries(byType).filter(([p, k]) => K.kindOf({ path: p }) !== k).map(([p, k]) => `${p}: ${K.kindOf({ path: p })} not ${k}`);
  check("1: with no kind said, the file type decides", wrong.length === 0, wrong.join("; "));
  check("1: a said kind wins over the file type (the Helper's .cmd installer is a script; an .html may be a guide)", K.kindOf({ kind: "script", path: "Setup.exe" }) === "script" && K.kindOf({ kind: "guide", path: "a.html" }) === "guide");
  check("1: the Download list's older words are read: zip is a folder, file means nothing said", K.kindOf({ kind: "zip", path: "x.bin" }) === "folder" && K.kindOf({ kind: "file", path: "a.cmd" }) === "script" && K.kindOf({ kind: "installer", path: "a.zip" }) === "installer");
  check("1: nothing said and no file is not sorted, never a guess", K.kindOf({}) === "unsorted" && K.kindOf({ kind: "banana" }) === "unsorted");
  const feed = L.readFeed(FEED);
  const maker = feed.coordinators[0].chats.find((x) => x.id === MAKER.id);
  const three = maker.products.find((p) => p.code === "THREE");
  check("1: a row's product keeps its kind, path and ways whole", three?.kind === "script" && JSON.stringify(three.ways) === JSON.stringify(WAYS) && maker.products.find((p) => p.code === "UNSET")?.path === "handovers/open/demo/run-me.cmd", JSON.stringify(three));
  check("1: a row's file keeps its ways", JSON.stringify(maker.files?.[0]?.ways) === JSON.stringify(WAYS.slice(0, 2)));
  const made = K.madeBy(feed, { id: C1.id });
  const counts = Object.fromEntries(K.countKinds(made).map((c) => [c.kind, c.count]));
  check("1: grouping by kind gives the right counts", JSON.stringify(counts) === JSON.stringify(WANT), JSON.stringify(counts));
  check("1: ways tolerate junk: plain words, an `action`, nothing", JSON.stringify(K.readWays(["Just run it", { label: "A", action: "do x" }, null, {}, 7])) === JSON.stringify([{ label: "Just run it", line: "" }, { label: "A", line: "do x" }]));
} catch (e) { check("1: src/features/agents/kinds/kinds.ts loads in plain node", false, String(e?.message ?? e).split("\n")[0]); }

/* ------------------------------------------------------------ 2. agents/product.mjs on a temp lanes.json */
const SCRIPT = process.env.PRODUCT_SCRIPT ?? fileURLToPath(new URL("../../agents/product.mjs", import.meta.url));
if (!existsSync(SCRIPT)) console.log(`  (2 skipped: agents/product.mjs is not at ${SCRIPT}; PRODUCT_SCRIPT=<path> elsewhere)`);
else {
  const dir = mkdtempSync(join(tmpdir(), "kinds-"));
  const file = join(dir, "lanes.json");
  writeFileSync(file, JSON.stringify({ coordinators: [{ id: "c", chats: [{ id: "chat-1", code: "FIRST", emoji: "A", name: "First thing", state: "work" }] }] }));
  const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { env: { ...process.env, LANES_FILE: file }, encoding: "utf8" });
  const row = () => JSON.parse(readFileSync(file, "utf8")).coordinators[0].chats[0];
  const plain = run("chat-1", "B", "SECOND", "A second thing");
  check("2: the four old arguments still work", plain.status === 0 && row().products.length === 2 && row().products[1].code === "SECOND" && !("kind" in row().products[1]), plain.stderr || plain.stdout);
  const kinded = run("chat-1", "C", "SETUP", "The installer", "--kind", "script", "--path", "handovers/open/x/Setup.cmd", "--way", "Double-click the file::Setup.cmd", "--way", `Paste this line::${LONG}`);
  const p = row().products[2];
  check("2: --kind, --path and each --way land on the product, in order", kinded.status === 0 && p?.kind === "script" && p.path === "handovers/open/x/Setup.cmd" && JSON.stringify(p.ways) === JSON.stringify([{ label: "Double-click the file", line: "Setup.cmd" }, { label: "Paste this line", line: LONG }]), kinded.stderr || JSON.stringify(p));
  const again = run("chat-1", "C", "SETUP", "The installer", "--way", "From the Start menu::Update");
  check("2: the same product again only adds what is given", again.status === 0 && row().products.length === 3 && row().products[2].kind === "script" && row().products[2].ways.length === 1, again.stderr || again.stdout);
  const bad = run("chat-1", "D", "ODD", "An odd thing", "--kind", "banana");
  check("2: a kind off the list is refused and nothing is written", bad.status !== 0 && row().products.length === 3, bad.stderr);
}

/* ------------------------------------------------------------ 3. in the Builder */
if (!BASE) { console.log("  (3 skipped: no base URL given)"); done(); }
const HELPER = "http://127.0.0.1:47821";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
async function open(healthy) {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (!healthy) return r.abort();
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") return json({ ok: true });
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
  });
  await ctx.route("**/api/lanes", (r) => (healthy ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }) : r.fulfill({ status: 404, body: "" })));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(60_000);
  await page.goto(`${BASE}/builder`, { waitUntil: "load", timeout: 180_000 });
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 120_000 });
  if (!(await page.locator("[data-agents-left]").count())) await page.locator("[data-agents-key]").first().click();
  await page.locator("[data-agents-left]").first().waitFor({ timeout: 30_000 }).catch(() => {});
  return { ctx, page };
}
try {
  /* What it made, by kind. */
  const { ctx, page } = await open(true);
  await page.waitForSelector("[data-agents-left] [data-docked-products]", { timeout: 30_000 }).catch(() => {});
  await page.locator("[data-agents-left] [data-docked-products]").first().click().catch(() => {});
  const shelf = page.locator("[data-agents-left] [data-kinds-shelf]");
  await shelf.waitFor({ timeout: 20_000 }).catch(() => {});
  check("3: What it made has the finished work by kind", (await shelf.count()) === 1);
  const things = await shelf.locator("[data-kinds-thing]").evaluateAll((els) => els.map((e) => ({ name: e.querySelector("[data-kinds-name]")?.textContent ?? "", kind: e.getAttribute("data-kind"), icon: e.querySelector("svg[data-kind-icon]")?.getAttribute("data-kind-icon") ?? "", drawn: (e.querySelector("svg[data-kind-icon]")?.querySelectorAll("path,rect,circle").length ?? 0) > 0, text: e.textContent ?? "" })));
  const by = Object.fromEntries(things.map((t) => [t.name, t]));
  const off = KINDS.filter((k) => by[`One ${k}`]?.icon !== k || !by[`One ${k}`]?.drawn);
  check("3: one product of each kind shows that kind's drawn icon", things.length === 12 && off.length === 0, `${things.length} things; off: ${off.join(", ")}`);
  check("3: the one with no kind and a .cmd path shows the script icon", by["No kind, a cmd path"]?.icon === "script");
  check("3: the one with nothing said and no file is marked not sorted", by["Nothing said and no file"]?.icon === "unsorted");
  check("3: no icon is an emoji", things.every((t) => !/\p{Extended_Pictographic}/u.test(t.text)), things.find((t) => /\p{Extended_Pictographic}/u.test(t.text))?.text.slice(0, 60));
  const three = shelf.locator("[data-kinds-thing]", { hasText: "A script with three ways" });
  const ways = await three.locator("[data-kind-way]").evaluateAll((els) => els.map((e) => ({ label: e.querySelector("[data-kind-way-label]")?.textContent ?? "", line: e.querySelector("[data-kind-way-line]")?.textContent ?? "" })));
  check("3: the script with three ways lists them whole, the long line uncut", JSON.stringify(ways) === JSON.stringify(WAYS), JSON.stringify(ways).slice(0, 200));
  await three.locator("[data-kind-ways] summary").click();
  const fits = await three.locator("[data-kind-way-line]").nth(1).evaluate((el) => { const r = el.getBoundingClientRect(), p = el.closest("[data-kinds-shelf]").getBoundingClientRect(); return r.width > 0 && r.right <= p.right + 1 && el.scrollWidth <= el.clientWidth + 1; });
  check("3: opened, the long line wraps inside the panel", fits === true);
  const counts = Object.fromEntries(await shelf.locator("[data-kinds-filter]").evaluateAll((els) => els.map((e) => [e.getAttribute("data-kinds-filter"), Number(e.getAttribute("data-count"))])));
  check("3: the kinds row counts each kind", JSON.stringify(counts) === JSON.stringify(WANT), JSON.stringify(counts));
  await shelf.locator('[data-kinds-filter="script"]').click();
  const only = await shelf.locator("[data-kinds-thing]").evaluateAll((els) => els.map((e) => e.getAttribute("data-kind")));
  check("3: pressing Scripts shows only the four scripts; again shows all", only.length === 4 && only.every((k) => k === "script") && (await shelf.locator('[data-kinds-filter="script"]').click().then(() => shelf.locator("[data-kinds-thing]").count())) === 12, only.join());
  if (process.env.SHOT) await page.locator("[data-agents-left]").screenshot({ path: process.env.SHOT });

  /* The Download card. */
  await page.locator("[data-agents-left] [data-docked-products]").first().click().catch(() => {});
  const card = page.locator('[data-download-card="Helper setup"]').first();
  await card.waitFor({ timeout: 15_000 }).catch(() => {});
  if (!(await card.count())) { await page.locator(`[data-manager-pane="${MAKER.id}"] [data-manager-pane-head]`).first().click().catch(() => {}); await card.waitFor({ timeout: 15_000 }).catch(() => {}); }
  check("3: a Download card shows its file's kind (a .cmd with no kind said: script) and its ways", (await card.count()) === 1 && (await card.locator('[data-file-kind="script"] svg[data-kind-icon="script"]').count()) === 1 && (await card.locator("[data-kind-way]").count()) === 2, `cards ${await card.count()}`);
  await ctx.close();

  /* The Helper's installer, where the Helper is not answering. */
  const off2 = await open(false);
  const setup = off2.page.locator("[data-agents-setup]").first();
  await setup.waitFor({ timeout: 60_000 }).catch(() => {});
  await setup.locator("[data-agents-setup-steps] > summary").click().catch(() => {});
  const inst = await setup.evaluate((el) => ({
    kind: el.querySelector("[data-agents-installer-kind]")?.getAttribute("data-agents-installer-kind") ?? "",
    icon: el.querySelector("[data-agents-installer-kind] svg[data-kind-icon]")?.getAttribute("data-kind-icon") ?? "",
    href: el.querySelector("[data-agents-installer]")?.getAttribute("href") ?? "",
    ways: [...el.querySelectorAll("[data-kind-way]")].map((w) => ({ label: w.querySelector("[data-kind-way-label]")?.textContent ?? "", line: w.querySelector("[data-kind-way-line]")?.textContent ?? "" })),
    line: el.querySelector("[data-agents-install-line]")?.textContent ?? "",
    all: el.textContent ?? "",
  })).catch((e) => ({ kind: "", icon: "", href: "", ways: [], line: "", all: String(e) }));
  check("3: the Helper's installer download is marked a script, with the script icon", inst.kind === "script" && inst.icon === "script" && inst.href === "/api/helper/installer", JSON.stringify({ kind: inst.kind, icon: inst.icon }));
  check("3: it lists every way: the download, the zip, the PowerShell line whole, the updater when installed", inst.ways.length === 4 && /double-click/i.test(inst.ways[0].label) && inst.ways[0].line === "Polio Helper Setup.cmd" && /zip/i.test(inst.ways[1].label) && inst.ways[2].line === inst.line && inst.line.length > 40 && /Update Polio Helper/.test(inst.ways[3].line) && /already installed/i.test(inst.ways[3].label), JSON.stringify(inst.ways).slice(0, 300));
  const head = await fetch(`${BASE}/api/helper/installer`).then((r) => r.headers.get("x-polio-kind")).catch(() => null);
  check("3: and the file itself says its kind", head === "script", String(head));
  await off2.ctx.close();
  check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 300));
} finally { await browser.close(); }
done();
