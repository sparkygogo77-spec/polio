// ⭐ RATEPANEL pictures: the C-Panel's Questions page (Rate again, the tidier question rows) and Notes page (Answers).
// PW_DEV=3862 node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/ratepanel-shot.mjs http://localhost:3862 <out dir>
import { chromium } from "playwright-core";
const [base = "http://localhost:3862", out = "."] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1523, height: 1000 } });
const errors = [];
p.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
await p.goto(`${base}/builder`, { waitUntil: "domcontentloaded", timeout: 240000 });
await p.waitForSelector("[data-agents-left]", { timeout: 120000 }).catch(() => {});
await p.waitForTimeout(8000);
const facts = {};
for (const page of ["questions", "notes"]) {
  const key = p.locator(`[data-cpage-key="${page}"]`).first();
  if (await key.count()) { await key.click().catch(() => {}); await p.waitForTimeout(2500); }
  if (page === "questions") { const h = p.locator("[data-cpage-rerate-head]").first(); if (await h.count()) { await h.click(); await p.waitForTimeout(800); } }
  facts[page] = await p.evaluate(() => ({ answers: document.querySelectorAll("[data-note-answer-row]").length, answerLines: document.querySelectorAll("[data-note-answer]").length, rerate: document.querySelectorAll("[data-cpage-rerate-round]").length, asks: document.querySelectorAll("[data-small-ask]").length }));
  const left = p.locator("[data-agents-left]").first();
  await (await left.count() ? left : p).screenshot({ path: `${out}/${page}.png` }).catch((e) => errors.push(String(e)));
}
console.log(JSON.stringify({ facts, errors }));
await b.close();
