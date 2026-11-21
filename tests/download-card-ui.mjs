/**
 * 📥 DOWNLOAD part 2 (run from tests/download-card.mjs with a URL): the coordinator panel on the real page.
 * The lanes feed is stubbed (a chat with two versions of an installer); the download itself goes to the dev
 * server's real `/api/lanes/download/…`, which reads the LANES_FILE the server was started with: this test writes
 * that Pleo folder at DL_PLEO first.
 *
 *   DL_PLEO=<dir> LANES_FILE=<dir>/handovers/lanes.json npx next dev --webpack -p 3094
 *   DL_PLEO=<dir> node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/download-card.mjs http://127.0.0.1:3094
 * Covers: src/features/agents/panel/DownloadCard.tsx, src/features/agents/AgentsManager.tsx, src/features/agents/lanes.ts,
 *   src/app/api/lanes/download/[...path]/route.ts
 */
import { readFileSync } from "node:fs";

import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";
import { makePleo } from "./lib/download-pleo.mjs";

const HELPER = "http://127.0.0.1:47821";

export async function partTwo(BASE, check) {
  console.log("Part 2: the card in the coordinator panel");
  const dir = process.env.DL_PLEO;
  if (!dir) { check("DL_PLEO names the Pleo folder the dev server's LANES_FILE is in", false); return; }
  const { lanesFile } = makePleo(dir);
  const feed = JSON.parse(readFileSync(lanesFile, "utf8"));
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const errors = [];
  try {
    const origin = new URL(BASE).origin;
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", acceptDownloads: true });
    await ctx.route(`${HELPER}/**`, (r) => {
      const u = new URL(r.request().url());
      const cors = { "access-control-allow-origin": origin, vary: "Origin" };
      const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
      if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
      if (u.pathname === "/health") return json({ helper: true, paired: true });
      if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
      if (u.pathname === "/lanes") return json({ feed, beats: [], now: Date.now() });
      return json({ ok: true });
    });
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed, beats: [], now: Date.now() }) }));
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(60_000);
    await openBoard(page, BASE, "solface");
    await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
    await page.locator("[data-agents-key]").click();
    const card = page.locator('[data-download-card="Polio installer"]').first();
    await card.waitFor({ timeout: 30_000 }).catch(() => {});
    if (!(await card.count())) {
      /* A folded pane shows its head only: open the chat. */
      await page.locator('[data-manager-pane="dl-chat"] [data-manager-pane-head]').first().click().catch(() => {});
      await card.waitFor({ timeout: 15_000 }).catch(() => {});
    }
    check("the chat's message shows a download card", (await card.count()) === 1);
    const meta = (await card.locator("[data-download-meta]").textContent().catch(() => "")) ?? "";
    check("the card names the newest version: file, size, version", meta === "setup-2.zip · 13 B · v2", meta);

    /* Cancel: the Builder asks, and nothing is saved. */
    let downloads = 0;
    page.on("download", () => { downloads++; });
    await card.locator('[data-download-save="handovers/open/demo/setup-2.zip"]').first().click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ timeout: 10_000 }).catch(() => {});
    const asked = (await dialog.textContent().catch(() => "")) ?? "";
    check("pressing it asks first: Save setup-2.zip (13 B) to your computer?", /Save setup-2\.zip \(13 B\) to your computer\?/.test(asked) && /Cancel/.test(asked) && /Save/.test(asked), asked.slice(0, 160));
    await dialog.getByRole("button", { name: "Cancel" }).click().catch(() => {});
    await page.waitForTimeout(800);
    check("Cancel saves nothing", downloads === 0 && /Not saved/.test((await card.textContent()) ?? ""), String(downloads));

    /* Save: the file comes down through the browser, the right bytes. */
    await card.locator('[data-download-save="handovers/open/demo/setup-2.zip"]').first().click();
    await dialog.waitFor({ timeout: 10_000 });
    const got = page.waitForEvent("download", { timeout: 20_000 }).catch(() => null);
    await dialog.getByRole("button", { name: "Save" }).click();
    const dl = await got;
    const body = dl ? readFileSync(await dl.path(), "utf8") : "";
    check("Save downloads it, named and whole", !!dl && dl.suggestedFilename() === "setup-2.zip" && body === "PK-two-bigger", `${dl?.suggestedFilename()} ${body}`);

    /* Expanded: every version, newest first. */
    await card.locator("[data-download-expand]").click();
    const order = await card.locator("[data-download-version]").evaluateAll((li) => li.map((l) => l.getAttribute("data-download-version")));
    check("expanding shows the versions newest first", JSON.stringify(order) === '["2","1"]', JSON.stringify(order));
    check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 300));
    if (process.env.SHOT) await card.screenshot({ path: process.env.SHOT });
  } finally { await browser.close(); }
}

