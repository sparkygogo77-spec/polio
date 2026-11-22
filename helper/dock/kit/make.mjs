/**
 * 🧰 HELPERKIT: the Helper's screen as one page the Builder can bring in and
 * J can restyle before anything is installed (J, 21-22 Nov: "can I edit it in
 * the builder before ever running it or installing it on my pc").
 *
 * The dock draws itself with scripts (dock.ts) and the Builder's zip import
 * takes scripts out before it measures a page (`sansScripts`), so the kit is
 * the dock already drawn: this opens it on its sample rows (sample.ts, the
 * fake runner held still), waits for every box to fill, and keeps the page as
 * drawn, with no scripts, beside the real dock.css. `/api/helper/kit` zips
 * this page with dock.css as it is on the commit the Builder runs, so a look
 * J changes is a look in dock.css.
 *
 *   node --import file:///C:/.../shared/pw-args.mjs helper/dock/kit/make.mjs
 *
 * Run it again when the dock's boxes change; tests/helper-kit.mjs says when
 * the kit no longer matches index.html.
 */
import { createRequire } from "node:module";
import { existsSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { serveDock } from "../serve.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
/** Long enough that the fake runner never speaks: only the sample rows are drawn. */
const HOLD = 3_600_000;

/** The page as drawn, made still: scripts out, the sample's moving clock and ids left as they are. */
export function stillPage(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/\s(on[a-z]+)="[^"]*"/gi, "")
    .replace(/<head>/i, "<head>\n  <!-- The Polio Helper's screen, drawn on its sample rows (helper/dock/kit/make.mjs). Its looks are dock.css. -->");
}

export async function makeKit({ out = join(HERE, "index.html") } = {}) {
  const server = await serveDock({ port: 0 });
  const { chromium } = createRequire(import.meta.url)("playwright-core");
  const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
  const browser = await chromium.launch({ executablePath: existsSync(AT) ? AT : undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 460, height: 1400 } });
    await page.goto(`http://127.0.0.1:${server.address().port}/dock/?fake=1&delay=${HOLD}`);
    await page.waitForFunction(() => document.querySelectorAll("[data-lanes] > li").length >= 4 && document.querySelectorAll("[data-merge-feed] > li").length >= 1, null, { timeout: 20_000 });
    const html = stillPage(`<!doctype html>\n${await page.evaluate(() => document.documentElement.outerHTML)}\n`);
    writeFileSync(out, html);
    return { out, bytes: html.length };
  } finally {
    await browser.close();
    server.close();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const r = await makeKit();
  console.log(`kit page written: ${r.out} (${r.bytes} bytes)`);
}
