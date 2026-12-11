// 🖱 RIGHTCRASH browser part (run from tests/rightcrash.mjs with a URL): kept drafts of the wrong kind, then a right-click sweep of the C-Panel with a typed prompt.
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";
import { FEED } from "./lib/bezel-panel.mjs";

export async function browserPart(BASE, check) {
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1456, height: 963 } });
    const origin = new URL(BASE).origin;
    await ctx.route("http://127.0.0.1:47821/**", (r) => {
      const u = new URL(r.request().url()), m = r.request().method();
      const cors = { "access-control-allow-origin": origin, vary: "Origin" };
      const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
      if (m === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
      if (m !== "GET") return json({ ok: true });
      if (u.pathname === "/health") return json({ helper: true, paired: true });
      if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
      if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
      return r.fulfill({ status: 404, headers: cors, body: "" });
    });
    /* Nothing is sent: every write to the Builder's own origin is answered here. */
    await ctx.route(`${origin}/**`, (r) => (["GET", "HEAD", "OPTIONS"].includes(r.request().method()) ? r.fallback() : r.fulfill({ status: 200, contentType: "application/json", body: "{}" })));
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
    await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
    const page = await ctx.newPage();
    page.setDefaultTimeout(30_000);
    let errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await openBoard(page, BASE, "solface");
    const IN = "[data-agents-left] [data-void-text-input]";
    const down = () => page.evaluate(() => /couldn.t load|Application error|client-side exception/i.test(document.body.innerText)).catch(() => true);
    const openLine = async () => {
      const key = page.locator("[data-agents-key]").first();
      await key.waitFor({ timeout: 60_000 }).catch(() => {});
      if (!(await page.locator(IN).count())) await key.click().catch(() => {});
      await page.locator(IN).first().waitFor({ timeout: 30_000 }).catch(() => {});
      await page.waitForTimeout(600);
    };

    /* 1. The line's kept draft and its pictures, kept as a number (as a draft of the wrong kind was): base goes to the black page. */
    for (const [what, k] of [["words", "polio.draft.void:line"], ["pictures", "polio.draft.void:line:pics"]]) {
      errors = [];
      await page.evaluate((k) => { localStorage.setItem(k, "42"); }, k);
      await page.goto(`${BASE}/builder`, { waitUntil: "load" }).catch(() => {});
      await openLine();
      const isDown = await down();
      check(`a line ${what} draft kept as a number: the Builder stands and the line is there`, !isDown && (await page.locator(IN).count()) > 0 && !errors.length, isDown ? "black page" : errors.slice(0, 1).join(""));
      await page.evaluate((k) => localStorage.removeItem(k), k);
    }

    /* 2. Type, right-click every spot of the C-Panel: nothing comes down, the words stay in the line and in storage. */
    errors = [];
    await page.goto(`${BASE}/builder`, { waitUntil: "load" }).catch(() => {});
    await openLine();
    await page.locator(IN).first().click();
    await page.keyboard.type("words J typed");
    const spots = await page.evaluate(() => {
      const left = document.querySelector("[data-agents-left]"); if (!left) return [];
      const out = [], seen = new Set();
      for (const e of left.querySelectorAll("*")) {
        const r = e.getBoundingClientRect();
        if (r.width < 3 || r.height < 3 || r.top < 0 || r.bottom > innerHeight) continue;
        const x = Math.round(r.x + Math.min(r.width / 2, 10)), y = Math.round(r.y + Math.min(r.height / 2, 8));
        const k = `${Math.round(x / 24)}:${Math.round(y / 24)}`; if (seen.has(k)) continue; seen.add(k); out.push([x, y]);
      }
      return out.slice(0, 40);
    });
    for (const [x, y] of spots) { await page.mouse.click(x, y, { button: "right" }); await page.waitForTimeout(60); await page.keyboard.press("Escape"); }
    check(`${spots.length} right-clicks across the C-Panel: the page stands`, spots.length >= 10 && !(await down()) && !errors.length, errors.slice(0, 1).join(""));
    check("the typed words are still in the line", (await page.locator(IN).first().inputValue().catch(() => "")).includes("words J typed"));
    await page.goto(`${BASE}/builder`, { waitUntil: "load" }).catch(() => {});
    await openLine();
    check("and after a reload", (await page.locator(IN).first().inputValue().catch(() => "")).includes("words J typed"));
    check("the crash log is there and empty (nothing was caught)", await page.evaluate(() => typeof window.__crashes === "function" && window.__crashes().length === 0).catch(() => false));
  } finally {
    await browser.close();
  }
}
