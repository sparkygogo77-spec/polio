// Probe (not a check): prints each group's top-level structure in the Settings page and saves a picture per group.
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";
const BASE = (process.argv[2] ?? "http://localhost:3123").replace(/\/$/, "");
const OUT = process.argv[3] ?? "../handovers/open/sidepage/round-1";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
await openBoard(page, BASE, "solface");
await page.waitForTimeout(3500);
console.log("parts on the board", await page.evaluate(() => window.__studioHistory?.doc?.()?.nodes?.length));
for (const t of (process.argv[4] ?? "look,inspector,motion,pages,format,pictures").split(",")) {
  await page.locator(`[data-side-tab="${t}"]`).click().catch((e) => console.log("no tab", t, e.message.split("\n")[0]));
  await page.waitForTimeout(900);
  const tree = await page.evaluate(() => {
    const d = (el, depth) => {
      if (depth > 3) return "";
      const at = [...el.attributes].filter((a) => a.name.startsWith("data-")).map((a) => a.name + (a.value ? `=${a.value}` : "")).join(" ");
      const r = el.getBoundingClientRect();
      let s = `${"  ".repeat(depth)}<${el.tagName.toLowerCase()} ${at}> ${Math.round(r.width)}x${Math.round(r.height)} "${(el.childElementCount ? "" : el.textContent ?? "").slice(0, 30)}"\n`;
      for (const c of el.children) s += d(c, depth + 1);
      return s;
    };
    const b = document.querySelector("[data-settings-body]");
    return b ? d(b, 0) : "NO BODY";
  });
  console.log(`=== ${t}\n${tree.split("\n").slice(0, 45).join("\n")}`);
  await page.screenshot({ path: `${OUT}/${t}.png`, clip: { x: 0, y: 88, width: 302, height: 812 } });
}
await browser.close();
/* One sheet of all the pictures side by side, for reading at a glance. */
{
  const { readFileSync, existsSync } = await import("node:fs");
  const b = await chromium.launch({ args: ["--no-sandbox"] });
  const names = (process.argv[4] ?? "look,inspector,motion,pages,format,pictures").split(",").filter((n) => existsSync(`${OUT}/${n}.png`));
  const pg = await b.newPage({ viewport: { width: names.length * 214, height: 568 } });
  await pg.setContent(`<body style="margin:0;background:#000;display:flex;gap:4px">${names.map((n) => `<img style="width:210px" src="data:image/png;base64,${readFileSync(`${OUT}/${n}.png`).toString("base64")}">`).join("")}</body>`);
  await pg.screenshot({ path: `${OUT}/sheet.png` });
  await b.close();
}
