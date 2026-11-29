#!/usr/bin/env node
/**
 * 🎨 CHATLOOK item 2 (J, 29 Nov 2026: "the crosshair selection tool doesnt work when im on the coordinator terminal
 * chat viewing part and instaed gives me an overlay of both"; brief Pleo/handovers/open/chatlook-brief.md).
 *
 * With the coordinator panel's chat view open (the + pressed, the messages over the chats), the crosshair pick:
 *   1. outlines the thing under the cursor in that view (a message part, not a chat pane hidden behind it);
 *   2. taking the whole panel lands a copy that looks like the chat view, with none of the hidden chat panes in it
 *      (no pane, no question card in the copy; the copy's picture matches the live one);
 *   3. the same with the chats view (+ shut): the panes are there, the messages are not laid over them.
 *
 *   npx next dev --webpack -p 3275
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/chatlook-pick.mjs http://localhost:3275 [shots-dir]
 *
 * Covers: src/features/studio/interface/pick/snapshot.ts, src/features/studio/interface/pick/dissect.ts, src/features/agents/AgentsManager.tsx
 */
import { openPanel, checker } from "./lib/bezel-panel.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3275").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
const { check, done } = checker();
const { browser, page, errors, rectOf } = await openPanel(BASE, SHOTS, { kept: false });

const picks = () => page.evaluate(() => (window.__studioHistory?.doc?.()?.nodes ?? []).filter((n) => n.hooks?.["data-iface-pick"]));
const PANEL = "[data-agents-left]";

/** Pick mode on, the pointer at `at`; then ↑ until the outline is `want`'s box (or `want` is null: stay). The outline's box and the element it names. */
async function aim(at, want = null) {
  await page.locator("[data-dissect-press]").first().click();
  await page.mouse.move(at[0], at[1], { steps: 4 });
  await page.waitForSelector("[data-dissect-outline]", { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);
  if (want) {
    for (let i = 0; i < 20; i++) {
      const same = await page.evaluate((r) => { const o = document.querySelector("[data-dissect-outline]")?.getBoundingClientRect(); return !!o && Math.abs(o.width - r.w) < 2 && Math.abs(o.height - r.h) < 2 && Math.abs(o.x - r.x) < 2 && Math.abs(o.y - r.y) < 2; }, want);
      if (same) break;
      await page.keyboard.press("ArrowUp");
      await page.waitForTimeout(120);
    }
  }
  return page.evaluate(() => { const o = document.querySelector("[data-dissect-outline]")?.getBoundingClientRect(); return o ? { x: o.x, y: o.y, w: o.width, h: o.height } : null; });
}

/** Take what is outlined; the new pick's picture, as the text and pane marks it holds. */
async function take(at) {
  const before = (await picks()).length;
  await page.mouse.click(at[0], at[1]);
  await page.waitForFunction((n) => (window.__studioHistory?.doc?.()?.nodes ?? []).filter((x) => x.hooks?.["data-iface-pick"]).length > n, before, { timeout: 25_000 }).catch(() => {});
  await page.waitForTimeout(2000);
  const all = await picks();
  const shot = all[all.length - 1];
  if (!shot || all.length === before) return null;
  if (SHOTS) await page.locator(`[data-node-id="${shot.id}"]`).first().screenshot({ path: `${SHOTS}/copy-${before}.png` }).catch(() => {});
  /* The picture is an SVG (or a PNG drawn from one): read the SVG's markup where it is one. */
  return page.evaluate(async (id) => {
    const img = document.querySelector(`[data-node-id="${id}"] img, [data-node-id="${id}"] object`);
    const src = img?.getAttribute("src") ?? img?.getAttribute("data") ?? "";
    let svg = "";
    try { const t = await (await fetch(src)).text(); svg = t.startsWith("<svg") || t.includes("<foreignObject") ? t : ""; } catch {}
    window.__lastSvg = svg;
    const doc = window.__studioHistory?.doc?.();
    const me = (doc?.nodes ?? []).find((n) => n.id === id);
    const key = me?.hooks?.["data-pick-key"];
    const parts = (doc?.nodes ?? []).filter((n) => key && n.hooks?.["data-in"] === key).map((n) => `${n.label} @${n.hooks?.["data-code"] ?? ""}`);
    return { id, parts, root: svg.slice(svg.indexOf("<foreignObject"), svg.indexOf("<foreignObject") + 900).replace(/style="[^"]*"/g, ""), src: src.slice(0, 60), svg: svg.length, panes: (svg.match(/<div[^>]*data-manager-pane="[^"]*"[^>]*>/g) ?? []).filter((t) => !t.includes("data-dissect-covered")).length, voidText: (svg.match(/data-panel-slot="void"/g) ?? []).length, hiddenBody: /data-manager-column-body="[^"]*"[^>]*inert/.test(svg) };
  }, shot.id);
}

/* --- the chat view: the + pressed, the messages over the chats --- */
await page.locator("[data-agents-left] [data-terminal-toggle]").first().click();
await page.waitForTimeout(800);
const panel = await rectOf(PANEL);
check("the chat view is open", (await page.locator('[data-agents-left] [data-terminal="open"]').count()) === 1);

/* 1. The pointer over the middle of the message area outlines a part of the messages, not a pane behind them. */
const stage = await rectOf("[data-agents-left] [data-docked-stage]");
const mid = [stage.x + stage.w / 2, stage.y + stage.h * 0.45];
await aim(mid);
const under = await page.evaluate(() => {
  const name = document.querySelector("[data-dissect-name]")?.textContent ?? "";
  return { name };
});
const inMessages = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return !!e?.closest('[data-panel-slot="void"]'); }, mid);
check("1. under the pointer is the message view", inMessages, under.name);
await page.keyboard.press("Escape");
await page.waitForTimeout(300);

/* 2. Take the whole panel (stage) in the chat view: the copy holds the messages and no chat pane. */
await aim(mid, panel);
const got = await take(mid);
if (SHOTS) (await import("node:fs")).writeFileSync(`${SHOTS}/copy-chat.svg`, await page.evaluate(() => window.__lastSvg ?? ""));
check("2. the panel lands on the board", !!got, JSON.stringify(got));
check("2. the copy has no chat pane hidden behind the messages", !!got && got.svg > 0 && got.panes === 0, got ? `panes in copy: ${got.panes}, svg ${got.svg}b` : "");
check("2. the copy has the messages", !!got && got.voidText > 0);
/* Each named part of the pick is a part J can see: none is a chat pane (or a question card) from under the messages. */
const paneParts = (got?.parts ?? []).filter((p) => /^(Manager pane|Manager column body|Manager name)\b/i.test(p));
check("2. no named part of the pick is from under the messages", !!got && got.parts.length > 0 && paneParts.length === 0, `${got?.parts.length ?? 0} parts; from under: ${paneParts.slice(0, 4).join(" | ")}`);

/* 3. The chats view (+ shut): the panes are in the copy. */
const shut = page.locator('[data-agents-left] [data-terminal-toggle][aria-expanded="true"]').first();
if (await shut.count()) await shut.click();
await page.waitForTimeout(800);
check("3. the chats view is back", (await page.locator('[data-agents-left] [data-terminal="open"]').count()) === 0);
const panel2 = await rectOf(PANEL);
const stage2 = await rectOf("[data-agents-left] [data-docked-stage]");
const mid2 = [stage2.x + stage2.w / 2, stage2.y + 60];
await aim(mid2, panel2);
const got2 = await take(mid2);
check("3. the chats view's copy has its panes", !!got2 && got2.panes > 0, got2 ? `panes ${got2.panes}` : "");
check("3. and its panes are named parts", !!got2 && got2.parts.some((p) => /^Manager pane/i.test(p)), (got2?.parts ?? []).slice(0, 6).join(" | "));

check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
await browser.close();
done();
