#!/usr/bin/env node
// 🗳 ROUNDTIDY: the round's (a) pictures: every universal emote alone, big, in each of the four looks (no server).
//   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/roundtidy-emote-sheet.mjs <dir>
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { EMOTES, EMOTE_LOOKS } from "../src/features/rounds/clipEmote.ts";

const OUT = process.argv[2] ?? "roundtidy-sheets";
mkdirSync(OUT, { recursive: true });
const EMOJI = "'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif";
const S = 46;
const one = (look, e) => {
  if (look === "e2") return `<span style="display:grid;place-items:center;width:${S}px;height:${S}px;border-radius:50%;border:2.5px solid ${e.colour};background:${e.colour}26;box-shadow:0 0 10px ${e.colour}88"><span style="font-family:${EMOJI};font-size:${Math.round(S * 0.56)}px;line-height:1">${e.emoji}</span></span>`;
  if (look === "e3") return `<span style="display:inline-flex;align-items:center;gap:5px;height:${Math.round(S * 0.8)}px;padding:0 9px 0 5px;border-radius:999px;background:${e.colour};color:#0b0714;font:900 11.5px Inter,system-ui,sans-serif;min-width:${Math.round(S * 1.6)}px"><span style="font-family:${EMOJI};font-size:${Math.round(S * 0.5)}px;line-height:1">${e.emoji}</span>${e.word}</span>`;
  if (look === "e4") return `<span style="display:flex;flex-direction:column;align-items:center;gap:2px;width:${S}px"><span style="font-family:${EMOJI};font-size:${Math.round(S * 0.78)}px;line-height:1">${e.emoji}</span><i style="display:block;width:80%;height:3px;border-radius:2px;background:${e.colour}"></i></span>`;
  return `<span style="display:grid;place-items:center;width:${Math.round(S * 1.15)}px;height:${S}px;border-radius:8px;background:linear-gradient(160deg,${e.colour},${e.colour}aa);border:1px solid ${e.colour}"><span style="font-family:${EMOJI};font-size:${Math.round(S * 0.62)}px;line-height:1;filter:drop-shadow(0 1px 1px rgba(0,0,0,.45))">${e.emoji}</span></span>`;
};
const { chromium } = await import("playwright-core");
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const page = await browser.newPage({ viewport: { width: 760, height: 600 } });
for (const l of EMOTE_LOOKS) {
  const cells = EMOTES.map((e) => `<div style="display:flex;flex-direction:column;align-items:center;gap:6px;width:${l.id === "e3" ? 110 : 84}px">${one(l.id, e)}<span style="font:700 11px Inter,system-ui,sans-serif;color:#e6e0f5">${e.word}</span></div>`).join("");
  await page.setContent(`<!doctype html><body style="margin:0;background:#0b0714"><div id="s" style="display:flex;flex-wrap:wrap;gap:14px 8px;padding:16px;width:${l.id === "e3" ? 720 : 640}px">${cells}</div></body>`);
  await page.locator("#s").screenshot({ path: path.join(OUT, `sheet-${l.id}.png`) });
  console.log("sheet", l.id);
}
await browser.close();
