#!/usr/bin/env node
/**
 * 🧾 PRODUCTS (J, 20 Nov 2026: "instead of new chats just signify in the chat pane when one chat has multiple product
 * names … what it creates and initially works on becomes the first product, it should represent what it is now
 * working on but should display to the right of it previous icons").
 *
 *   1. pure: a row's `products` are read; the chat reads as its current (last) product; the earlier ones are listed
 *      oldest first; a row with no products is unchanged; while Private the name is the product's badge only;
 *   2. `agents/product.mjs` on a temp lanes.json: seeds the chat's own product, appends the new one, leaves `code`;
 *   3. in the Builder (when a base URL is given): the pane head shows the current name and icon, the old icon to its
 *      right with its name on hover; a pane with no products as before; the ring label is the current code word.
 *
 *   node tests/chat-products.mjs [base-url]
 *
 * Covers: src/features/agents/lanes.ts, src/features/agents/AgentsManager.tsx, src/features/agents/LanesBoard.tsx, agents/product.mjs
 */
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.argv[2]?.replace(/\/$/, "") ?? "";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C19 = { id: uid(19), name: "Coordinator 19", code: "C19", emoji: "🧭", state: "work", kind: "coordinator", lastSeen: ago(1) };
const BATCH = { id: uid(41), name: "Batch the sends", code: "BATCH", emoji: "🅿️", lane: "park", state: "work", kind: "lane", runBy: C19.id, lastSeen: ago(2),
  products: [
    { code: "BATCH", emoji: "🅿️", title: "Park prompts and send them together", at: ago(90) },
    { code: "CLIP", emoji: "📎", title: "Whatever you click shows above the message box", at: ago(5) },
  ] };
const PLAIN = { id: uid(42), name: "Lasso", code: "LASSO", emoji: "🪢", lane: "lasso", state: "work", kind: "lane", runBy: C19.id, lastSeen: ago(3) };
const FEED = { decisions: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C19, BATCH, PLAIN] }] };

/* ------------------------------------------------------------ 1. pure */
try {
  const L = await import("../src/features/agents/lanes.ts");
  const feed = L.readFeed(FEED);
  const b = feed.coordinators[0].chats.find((x) => x.id === BATCH.id), p = feed.coordinators[0].chats.find((x) => x.id === PLAIN.id);
  check("1: a row's products are read, oldest first", b?.products?.map((x) => x.code).join() === "BATCH,CLIP", JSON.stringify(b?.products));
  const now = L.productNow?.(b);
  check("1: the chat reads as its current product (📎 CLIP and its title)", now?.code === "CLIP" && now?.emoji === "📎" && /above the message box/.test(now?.name ?? ""), JSON.stringify({ code: now?.code, emoji: now?.emoji, name: now?.name }));
  check("1: the row's own code stays for matching", b?.code === "BATCH");
  check("1: the earlier product is listed for the icons to the right", L.productsBefore?.(b)?.map((x) => x.code).join() === "BATCH");
  check("1: a row with no products is unchanged", L.productNow?.(p) === p && (L.productsBefore?.(p)?.length ?? -1) === 0);
  check("1: while Private the name is the product's badge, not its title", L.productNow?.(b, true)?.name === "📎 CLIP", L.productNow?.(b, true)?.name);
} catch (e) { check("pure: lanes.ts loads", false, String(e?.message ?? e).split("\n")[0]); }

/* ------------------------------------------------------------ 2. agents/product.mjs on a temp lanes.json */
const SCRIPT = process.env.PRODUCT_SCRIPT ?? fileURLToPath(new URL("../../agents/product.mjs", import.meta.url));
if (!existsSync(SCRIPT)) check("2: agents/product.mjs is found (PRODUCT_SCRIPT=<path> elsewhere)", false, SCRIPT);
else {
  const dir = mkdtempSync(join(tmpdir(), "products-")), file = join(dir, "lanes.json");
  const ROW = { id: uid(51), name: "Batch the sends", code: "BATCH", emoji: "🅿️", note: "Park prompts and send them together", state: "work", lastSeen: ago(30) };
  writeFileSync(file, JSON.stringify({ coordinators: [{ id: "c", name: "Coordinator", chats: [ROW] }] }, null, 1));
  const run = (...a) => execFileSync(process.execPath, [SCRIPT, ...a], { env: { ...process.env, LANES_FILE: file }, encoding: "utf8" });
  try {
    run(ROW.id, "📎", "CLIP", "Whatever you click shows above the message box");
    let row = JSON.parse(readFileSync(file, "utf8")).coordinators[0].chats[0];
    check("2: seeds the chat's own product first, then appends the new one", row.products?.map((x) => `${x.emoji} ${x.code}`).join() === "🅿️ BATCH,📎 CLIP" && row.products[0].title === ROW.note, JSON.stringify(row.products));
    check("2: the row's code stays, its last line says what it is on now", row.code === "BATCH" && /CLIP/.test(row.last ?? ""), `${row.code} / ${row.last}`);
    run(ROW.id, "🧰", "KIT", "A third piece");
    run(ROW.id, "🧰", "KIT", "A third piece");
    row = JSON.parse(readFileSync(file, "utf8")).coordinators[0].chats[0];
    check("2: a third product appends once (the same one twice is not added again)", row.products?.map((x) => x.code).join() === "BATCH,CLIP,KIT", row.products?.map((x) => x.code).join());
    check("2: written with a one-space indent", /^\{\n "coordinators"/.test(readFileSync(file, "utf8")));
  } catch (e) { check("2: product.mjs runs", false, String(e?.stderr ?? e?.message ?? e).split("\n")[0]); }
}

/* ------------------------------------------------------------ 3. in the Builder */
if (BASE) {
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const HELPER = "http://127.0.0.1:47821";
  const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
  const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 } });
    const origin = new URL(BASE).origin;
    await ctx.route(`${HELPER}/**`, (r) => {
      const u = new URL(r.request().url()), method = r.request().method();
      const cors = { "access-control-allow-origin": origin, vary: "Origin" };
      const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
      if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
      if (u.pathname === "/health") return json({ helper: true, paired: true });
      if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
      if (method === "POST") return json({ ok: true });
      if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
      return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
    });
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch {} });
    const page = await ctx.newPage();
    page.setDefaultTimeout(60_000);
    await openBoard(page, BASE, "solface");
    await page.locator("[data-agents-key]").click({ timeout: 150_000 });
    const head = `[data-manager-pane="${BATCH.id}"] [data-manager-pane-head]`;
    await page.locator(head).waitFor({ timeout: 30_000 });
    const got = await page.evaluate(({ head, plain }) => {
      const h = document.querySelector(head), name = h?.querySelector("[data-manager-name]"), old = h?.querySelector("[data-manager-product-old]");
      const p = document.querySelector(`[data-manager-pane="${plain}"] [data-manager-pane-head]`);
      return { name: name?.textContent ?? "", product: name?.getAttribute("data-manager-product"), old: old?.getAttribute("data-manager-product-old"), oldTitle: old?.getAttribute("title") ?? "",
        /* Right of the name's last letter, on its line (a long name wraps; the icons follow its end). */
        right: (() => {
          if (!name || !old) return false;
          const w = document.createTreeWalker(name, NodeFilter.SHOW_TEXT); let t = null, n;
          while ((n = w.nextNode())) if (!old.contains(n) && n.textContent.trim()) t = n;
          if (!t) return false;
          const r = document.createRange(); r.setStart(t, t.textContent.trimEnd().length - 1); r.setEnd(t, t.textContent.trimEnd().length);
          const end = r.getBoundingClientRect(), o = old.getBoundingClientRect();
          return o.left >= end.right - 1 && Math.abs((o.top + o.bottom) / 2 - (end.top + end.bottom) / 2) < 10;
        })(),
        plainName: p?.querySelector("[data-manager-name]")?.textContent ?? "", plainOld: p?.querySelectorAll("[data-manager-product-old]").length ?? -1 };
    }, { head, plain: PLAIN.id });
    check("3: the pane head shows the current product (📎 CLIP)", got.product === "CLIP" && /CLIP/.test(got.name) && /📎|above the message box/.test(got.name), JSON.stringify(got));
    check("3: the old product's icon stands to the right of the name, its name on hover", got.old === "BATCH" && got.right && /BATCH/.test(got.oldTitle), JSON.stringify(got));
    check("3: a pane with no products looks as before", /LASSO|Lasso/.test(got.plainName) && got.plainOld === 0, JSON.stringify(got));
    const ring = await page.locator(`[data-manager-orbs] [data-orrery-ring-name="${BATCH.id}"]`).textContent().catch(() => "");
    check("3: the ring label is the current code word", /CLIP/.test(ring ?? ""), ring ?? "");
  } catch (e) { check("3: the Builder run", false, String(e?.message ?? e).split("\n")[0]); }
  await browser.close();
}

const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
