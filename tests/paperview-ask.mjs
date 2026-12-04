// Needs a dev server: URL_BASE=http://localhost:3421 node --import ../shared/pw-args.mjs tests/paperview-ask.mjs
import { createRequire } from "node:module";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pressLanes } from "../helper/server/lanes.ts";
import { checker } from "./header-lib.mjs";
import { askWords, stateOfAsk } from "../src/features/research/asks.ts";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.URL_BASE ?? "http://localhost:3421";
const { check, done } = checker();

const note = "First paragraph.\n\n  Second, indented.\nThird " + "long ".repeat(900) + "end.";
const words = askWords({ id: "ask-x", kind: "paper", base: "frontier", text: note, pictures: 0 });
check("the note goes whole", words.endsWith(note));
check("it names what it builds on", words.includes('"frontier"'));
check("states", stateOfAsk({ sent: true }) === "waiting" && stateOfAsk({ sent: true }, { status: "done" }) === "done" && stateOfAsk({ sent: true }, { status: "writing" }) === "being written");

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const sent = [];
/* The Helper is stood in: nothing reaches J's real presses. */
await page.route(/127\.0\.0\.1:\d+|localhost:(?!3421)\d+/, (r) => {
  if (r.request().url().endsWith("/lanes/press")) { sent.push(r.request().postDataJSON()); return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type" }, body: "{\"ok\":true}" }); }
  return r.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" }, body: "" });
});
try {
  await page.goto(`${base}/research`, { waitUntil: "load", timeout: 180_000 });
  await page.waitForSelector("[data-ask-text]", { timeout: 120_000 });
  await page.fill("[data-ask-text]", note);
  await page.click('[data-ask-kind="timeline"]');
  await page.click("[data-ask-send]");
  await page.waitForSelector("[data-asked]", { timeout: 20_000 });
  check("one press, a note, whole", sent.length === 1 && sent[0].kind === "note" && sent[0].text.endsWith(note), JSON.stringify(sent[0])?.slice(0, 200));
  check("listed as waiting", /waiting/.test(await page.locator("[data-ask-state]").first().innerText()));
  check("box emptied", (await page.inputValue("[data-ask-text]")) === "");
  await page.fill("[data-ask-text]", "With a picture");
  const png = Buffer.from(await page.evaluate(() => { const c = document.createElement("canvas"); c.width = c.height = 40; c.getContext("2d").fillRect(5, 5, 20, 20); return c.toDataURL("image/png").split(",")[1]; }), "base64");
  await page.setInputFiles('[data-ask-paper] input[type="file"]', { name: "a.png", mimeType: "image/png", buffer: png });
  await page.waitForSelector("[data-ask-picture]");
  await page.click("[data-ask-send]");
  await page.waitForFunction(() => document.querySelectorAll("[data-asked]").length === 2, null, { timeout: 20_000 });
  check("a picture goes with it", sent[1]?.kind === "markup" && sent[1].edits.length === 1 && !!sent[1].edits[0].picture?.data && sent[1].note.includes("With a picture"), JSON.stringify(sent[1])?.slice(0, 200));
  const dir = mkdtempSync(join(tmpdir(), "paperview-"));
  const took = pressLanes(join(dir, "console-presses.json"), sent[1]);
  check("the real Helper code takes the picture press", took.ok === true, took.error ?? "");
  rmSync(dir, { recursive: true, force: true });
} catch (e) { check("ran through", false, e.message); }
await page.evaluate(() => localStorage.clear()).catch(() => {});
await browser.close();
process.exit(done());
