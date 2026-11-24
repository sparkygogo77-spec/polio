// Lists the CSS animations / transitions running on the Builder at rest (solface board), and whether their element is on screen.
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";
const BASE = process.argv[2] ?? "https://polio-two.vercel.app";
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const ctx = await b.newContext({ viewport: { width: 1523, height: 1000 } });
await ctx.route("http://127.0.0.1:47821/**", (r) => r.fulfill({ status: 503, body: "" }));
const page = await ctx.newPage();
await openBoard(page, BASE, "solface");
await page.waitForTimeout(6000);
const out = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").map((a) => {
  const el = a.effect?.target; const r = el?.getBoundingClientRect?.();
  const kf = a.effect?.getKeyframes?.() ?? [];
  const props = [...new Set(kf.flatMap((k) => Object.keys(k).filter((p) => !["offset","easing","composite","computedOffset"].includes(p))))];
  const vis = r && r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth && getComputedStyle(el).visibility !== "hidden";
  let hidden = false; for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === "none" || s.opacity === "0" || s.visibility === "hidden") { hidden = true; break; } }
  return { name: a.animationName ?? a.transitionProperty ?? a.constructor.name, props, iters: a.effect?.getComputedTiming?.().iterations, dur: a.effect?.getComputedTiming?.().duration, el: el ? `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}.${[...el.classList].slice(0, 3).join(".")} ${[...el.attributes].filter((x) => x.name.startsWith("data-")).map((x) => x.name).slice(0, 3).join(" ")}` : "?", onScreen: !!vis, hiddenByAncestor: hidden, size: r ? `${Math.round(r.width)}x${Math.round(r.height)}` : "" };
}));
console.log(JSON.stringify(out, null, 1));
await b.close();
