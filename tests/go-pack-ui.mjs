/**
 * 📦 GO part 2 (run from tests/go-pack.mjs with a URL): the button on the Builder's projects page.
 *
 * The page calls the Helper at 127.0.0.1:47821. First those calls fail (no Helper): the button is greyed with its
 * one line. Then they are handed to the test's own Helper over a temp Pleo-shaped folder: the button says what it
 * will pack, a press says "Packed: N files", and Open folder and Download answer.
 *
 *   npx next dev -p 3134
 *   PLAYWRIGHT_CHROMIUM=<browser> node --import file:///<Pleo>/shared/pw-args.mjs tests/go-pack.mjs http://localhost:3134
 * Covers: src/features/builds/GoPack.tsx, src/features/builds/BuildsPage.tsx, helper/pack/route.ts
 */
import { existsSync, rmSync } from "node:fs";
import { request } from "node:http";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { makeGoPleo } from "./lib/go-pleo.mjs";

const HELPER = "http://127.0.0.1:47821";
const B = "https://polio-two.vercel.app";

/** One of the page's calls, made to the test's Helper as the live Builder would make it. */
function forward(port, req) {
  return new Promise((resolve, reject) => {
    const u = new URL(req.url());
    const data = req.postDataBuffer();
    const r = request({ host: "127.0.0.1", port, path: u.pathname, method: req.method(), headers: { host: `127.0.0.1:${port}`, origin: B, ...(data ? { "content-type": "application/json", "content-length": data.length } : {}), ...(req.method() === "OPTIONS" ? { "access-control-request-method": "POST" } : {}) } }, (res) => {
      const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts) }));
    });
    r.on("error", reject); if (data) r.write(data); r.end();
  });
}

export async function partTwo(BASE, check, startFake) {
  console.log("Part 2: the button on the projects page");
  const origin = new URL(BASE).origin;
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const pleo = makeGoPleo();
  const helper = await startFake(pleo);
  try {
    // No Helper: every call to it fails.
    const none = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await none.route(`${HELPER}/**`, (r) => r.abort("connectionrefused"));
    const p1 = await none.newPage();
    await p1.goto(`${BASE}/builds`, { waitUntil: "domcontentloaded" });
    await p1.locator("[data-go-pack='off']").waitFor({ timeout: 90_000 }).catch(() => {});
    const btn1 = p1.locator("[data-go-pack-button]");
    check("the button is on the projects page: Go: pack this project", (await btn1.textContent().catch(() => ""))?.includes("Go: pack this project"));
    check("with no Helper it is greyed", await btn1.isDisabled().catch(() => false));
    const line = (await p1.locator("[data-go-pack-says]").textContent().catch(() => "")) ?? "";
    check("with one plain line why", /Needs Polio Helper running on this PC/.test(line), line);
    await none.close();

    // A Helper: the page's calls go to the test's.
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", acceptDownloads: true });
    await ctx.route(`${HELPER}/**`, async (r) => {
      try {
        const a = await forward(helper.port, r.request());
        const headers = Object.fromEntries(Object.entries(a.headers).filter(([k]) => !/^(content-length|connection|keep-alive|transfer-encoding)$/.test(k)).map(([k, v]) => [k, k === "access-control-allow-origin" ? origin : String(v)]));
        await r.fulfill({ status: a.status, headers, body: a.body });
      } catch { await r.abort(); }
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${BASE}/builds`, { waitUntil: "domcontentloaded" });
    await page.locator("[data-go-pack='ready']").waitFor({ timeout: 90_000 }).catch(() => {});
    const says = (await page.locator("[data-go-pack-says]").textContent().catch(() => "")) ?? "";
    check("with a Helper it says what it will pack and how big, before it runs", /Polio \(the Builder\): \d+ files, \d+(\.\d)? (KB|MB)/.test(says), says);
    const detail = (await page.locator("[data-go-pack-detail]").textContent().catch(() => "")) ?? "";
    check("and what stays out", /Left out: .*work-\*/.test(detail), detail.slice(0, 160));
    check("nothing is made until the press", !existsSync(join(pleo.root, "handovers", "open", "packs", "polio-builder-" + new Date().toISOString().slice(0, 4))) && !(await page.locator("[data-go-pack-open]").count()));
    await page.locator("[data-go-pack-button]").click();
    await page.locator("[data-go-pack='packed']").waitFor({ timeout: 30_000 }).catch(() => {});
    const packed = (await page.locator("[data-go-pack-says]").textContent().catch(() => "")) ?? "";
    check("a press says Packed: N files and the size", /^Packed: \d+ files, \d+(\.\d)? (KB|MB) zipped\.$/.test(packed.trim()), packed);
    check("with Open folder and Download", (await page.locator("[data-go-pack-open]").count()) === 1 && (await page.locator("[data-go-pack-download]").count()) === 1);
    const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 20_000 }).catch(() => null), page.locator("[data-go-pack-download]").click()]);
    check("Download saves the zip", /^polio-builder-\d{4}-\d\d-\d\d\.zip$/.test(dl?.suggestedFilename() ?? ""), dl?.suggestedFilename());
    await page.locator("[data-go-pack-open]").click();
    await page.getByText("Opened on the PC.").waitFor({ timeout: 10_000 }).catch(() => {});
    check("Open folder answers", (await page.getByText("Opened on the PC.").count()) === 1);
    check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 200));
    if (process.env.GO_SHOTS) { await page.locator("[data-go-pack]").scrollIntoViewIfNeeded(); await page.screenshot({ path: join(process.env.GO_SHOTS, "go-packed.png") }); }
    await ctx.close();
  } finally { await browser.close(); await helper.close(); rmSync(pleo.dir, { recursive: true, force: true }); }
}
