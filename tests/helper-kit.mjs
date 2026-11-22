/**
 * 🧰 HELPERKIT: the Helper in the Builder before anything is installed.
 *
 *  1. The installer comes down from the Builder as one file J double-clicks
 *     (`/api/helper/installer`): an attachment named Polio Helper Setup.cmd,
 *     naming the commit /api/version says is live, with Windows line ends and
 *     the same install at the live commit; `?as=zip` holds it and a short note.
 *  2. The Helper's screen comes down as a zip of one page (`/api/helper/kit`):
 *     the dock drawn on its sample rows (four chats, a merge), no scripts, with
 *     the real dock.css beside it; and the kit is current: every box the
 *     dock's index.html names is in it.
 *  3. The kit opens in the Builder: From a site's "Or the Polio Helper's
 *     screen" brings it in, and the page offers the dock's boxes to point at.
 *
 * Red on base: neither route exists (404) and From a site has no such press.
 *
 *   URL_BASE=http://localhost:3133 node tests/helper-kit.mjs
 */
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = (process.env.URL_BASE ?? "http://localhost:3133").replace(/\/$/, "");
const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const done = () => { const p = results.filter(Boolean).length; console.log(`\n${p}/${results.length} passed`); process.exit(p === results.length ? 0 : 1); };

/** The names in a stored zip (zipWrite.ts writes stored entries; enough to list them). */
function zipNames(buf) {
  const names = [];
  for (let i = 0; i + 30 <= buf.length && buf.readUInt32LE(i) === 0x04034b50;) {
    const size = buf.readUInt32LE(i + 18), n = buf.readUInt16LE(i + 26), extra = buf.readUInt16LE(i + 28);
    names.push({ name: buf.subarray(i + 30, i + 30 + n).toString("utf8"), body: buf.subarray(i + 30 + n + extra, i + 30 + n + extra + size) });
    i += 30 + n + extra + size;
  }
  return names;
}

const version = await fetch(`${BASE}/api/version`).then((r) => r.json()).catch(() => ({}));
const live = typeof version.commit === "string" ? version.commit : null;
check("the Builder names its commit", !!live, String(live));

/* 1 · the installer */
const inst = await fetch(`${BASE}/api/helper/installer`);
const text = inst.ok ? await inst.text() : "";
check("the installer comes down", inst.status === 200, `HTTP ${inst.status}`);
check("as an attachment named Polio Helper Setup.cmd", /attachment;.*filename="Polio Helper Setup\.cmd"/.test(inst.headers.get("content-disposition") ?? ""), inst.headers.get("content-disposition") ?? "");
check("naming the live commit", !!live && text.includes(`at commit ${live}`) && inst.headers.get("x-polio-commit") === live);
const src = readFileSync(join(ROOT, "helper/install/Polio Helper Setup.cmd"), "utf8");
check("the same setup otherwise, line for line", text.replace(/\r\n/g, "\n").split("\n").filter((l) => !/^rem Downloaded from the Polio Builder/.test(l)).join("\n") === src.replace(/\r\n/g, "\n"));
check("with Windows line ends", text.length > 0 && !/[^\r]\n/.test(text));
check("it still installs the live commit from GitHub", /api\/version/.test(text) && /-Commit \$v\.commit/.test(text));
const instZip = await fetch(`${BASE}/api/helper/installer?as=zip`);
const zipped = instZip.ok ? zipNames(Buffer.from(await instZip.arrayBuffer())) : [];
check("?as=zip holds the setup and a two-line note", zipped.map((f) => f.name).join("|") === "Polio Helper Setup.cmd|READ ME.txt" && zipped[1].body.toString().trim().split(/\r?\n/).length === 2, zipped.map((f) => f.name).join(", "));

/* 2 · the kit */
const kit = await fetch(`${BASE}/api/helper/kit`);
const kitBuf = kit.ok ? Buffer.from(await kit.arrayBuffer()) : Buffer.alloc(0);
const files = zipNames(kitBuf);
check("the Helper's screen comes down as a zip", kit.status === 200 && files.map((f) => f.name).join("|") === "index.html|dock.css", `HTTP ${kit.status}: ${files.map((f) => f.name).join(", ")}`);
const page = files[0]?.body.toString("utf8") ?? "";
check("its page is drawn on the sample rows", ["hero-calm", "wrap-in-column", "capture-frog", "boxes-hug"].every((l) => page.includes(l)) && /data-merge-feed[^>]*>\s*<li/.test(page));
check("with no scripts", page.length > 0 && !/<script\b/i.test(page) && !/\son[a-z]+="/i.test(page));
check("and the real dock.css beside it", files[1]?.body.toString("utf8") === readFileSync(join(ROOT, "helper/dock/dock.css"), "utf8"));
const named = [...new Set([...readFileSync(join(ROOT, "helper/dock/index.html"), "utf8").matchAll(/\s(data-[a-z-]+)/g)].map((m) => m[1]))];
const missing = named.filter((a) => !page.includes(a));
check("the kit is current with the dock (run helper/dock/kit/make.mjs if not)", !missing.length, missing.join(", "));

/* 3 · the kit opens in the Builder */
const { chromium } = createRequire(import.meta.url)("playwright-core");
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ executablePath: existsSync(AT) ? AT : undefined });
try {
  const tab = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await tab.goto(`${BASE}/builder`, { waitUntil: "networkidle", timeout: 180_000 });
  await tab.waitForTimeout(1200);
  /* From a site lives in a space's panel: draw a space (S, drag), as tests/zip-import.mjs does. */
  const pane = await tab.locator("[data-ctx='studio-canvas']").first().boundingBox();
  const x = pane.x + 300, y = pane.y + 90;
  await tab.mouse.move(pane.x + pane.width / 2, pane.y + pane.height / 2);
  await tab.keyboard.press("s");
  await tab.waitForTimeout(300);
  await tab.mouse.move(x, y); await tab.mouse.down();
  for (const [px, py] of [[x + 520, y], [x + 520, y + 200], [x, y + 200], [x, y]]) { await tab.mouse.move(px, py, { steps: 8 }); }
  await tab.mouse.up();
  await tab.keyboard.press("v");
  await tab.waitForTimeout(1900);
  if (!(await tab.locator("[data-space-panel]").count())) await tab.locator("[data-space-fill]").first().click({ force: true });
  const press = tab.locator("[data-space-panel] [data-helper-kit]");
  const shown = await press.first().waitFor({ state: "attached", timeout: 30_000 }).then(() => true).catch(() => false);
  check("From a site offers the Polio Helper's screen", shown);
  if (shown) {
    const asked = tab.waitForRequest((q) => q.url().endsWith("/api/studio/zip") && q.method() === "POST", { timeout: 60_000 }).then(() => true).catch(() => false);
    await press.first().click({ force: true });
    check("pressing it hands the kit to the zip reader", await asked);
    const r = await tab.waitForFunction(() => /things to point at on|could not be/.test(document.body.innerText), null, { timeout: 180_000 }).then(() => tab.evaluate(() => document.body.innerText.match(/(\d+) things to point at on ([^\n]+)/)?.slice(1) ?? document.body.innerText.match(/[^\n]*could not be[^\n]*/)?.[0])).catch((e) => String(e));
    console.log(`       here it says: ${JSON.stringify(r)}`);
  }
} finally {
  await browser.close();
}
/* The parts themselves, from a zip reader that has a browser on its server: this Builder's, or the one ZIP_READER names
   (a PC whose Playwright browser is not installed answers "could not be opened" for every zip, not only this one). */
const READER = (process.env.ZIP_READER ?? BASE).replace(/\/$/, "");
const form = new FormData();
form.append("zip", new Blob([kitBuf], { type: "application/zip" }), "polio-helper-look.zip");
const read = await fetch(`${READER}/api/studio/zip`, { method: "POST", body: form }).then((r) => r.json()).catch((e) => ({ ok: false, message: String(e) }));
check(`the kit opens with the dock's boxes to point at (${READER})`, read.ok && read.entry === "index.html" && !read.scripts && (read.candidates?.length ?? 0) >= 12,
  read.ok ? `${read.candidates.length} parts, page ${read.page?.width}×${read.page?.height}` : String(read.message));
done();
