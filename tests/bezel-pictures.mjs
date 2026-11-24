#!/usr/bin/env node
/**
 * 🪟 BEZEL: A PICTURE ROUND'S OPTIONS NEVER SHOW A BROKEN-PICTURE ICON (J, 23 Nov 2026: "images are broken in this
 * message"; brief Pleo/handovers/open/bezel-brief.md). The cause on his laptop: the round's files were never copied
 * there (Pleo/LAPTOP-README.md leaves screenshots out), so the Helper answers 404 for them.
 *
 *   1. a round whose files are there: every option picture loads (naturalWidth > 0);
 *   2. a round whose files are missing: each option shows a plain "Picture not found" box with the option's words,
 *      and no <img> is left broken on screen;
 *   3. the full-screen view of a missing picture says the same.
 *
 *   npx next dev --webpack -p 3162
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/bezel-pictures.mjs http://localhost:3162 [shots-dir]
 *
 * Covers: src/features/agents/RoundSwap.tsx, src/features/agents/AgentsManager.tsx, src/features/agents/panel/PanePolish.tsx
 */
import { checker, openPanel, ROUND, REAL } from "./lib/bezel-panel.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3162").replace(/\/$/, "");
const { check, done } = checker();
const { browser, page, errors, shoot } = await openPanel(BASE, process.argv[3] ?? null);
const state = () => page.evaluate(() => {
  const h = document.querySelector("[data-manager-slide]");
  const cells = [...document.querySelectorAll("[data-manager-slide-picture]")].map((c) => {
    const im = c.querySelector("img"), nf = c.querySelector("[data-picture-not-found]");
    return { key: c.getAttribute("data-manager-slide-picture"), loaded: !!im && im.complete && im.naturalWidth > 0, broken: !!im && im.complete && im.naturalWidth === 0, notFound: nf ? nf.textContent : null };
  });
  return { id: h?.getAttribute("data-manager-slide") ?? "", title: h?.textContent ?? "", cells };
});
const showRound = async (want) => {
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(1200);
    const s = await state();
    if (s.id.includes(want.id) || s.title.includes(want.title)) return s;
    const next = page.locator("[data-manager-slide-step=down]");
    if (await next.isDisabled()) await page.locator("[data-manager-slide-step=up]").click(); else await next.click();
  }
  return state();
};
try {
  /* 🗂️ HEADER took the Rounds button away (23 Nov): a round opens from its picture box in the open message box. */
  await page.locator("[data-agents-left] [data-terminal-toggle]").click();
  await page.locator("[data-agents-left] [data-void-box-kind='round']").first().click();
  await page.locator("[data-manager-slide]").waitFor();

  const real = await showRound(REAL);
  await shoot("pictures-1-real");
  check("1. a round whose files are there: every picture loads", real.cells.length === 3 && real.cells.every((c) => c.loaded), JSON.stringify(real.cells));

  const gone = await showRound(ROUND);
  await shoot("pictures-2-missing");
  check("2. missing files: three 'Picture not found' boxes", gone.cells.length === 3 && gone.cells.every((c) => c.notFound?.startsWith("Picture not found")), JSON.stringify(gone.cells));
  check("2. each box carries its option's words", gone.cells.every((c, i) => c.notFound?.includes(ROUND.options[i].label)), JSON.stringify(gone.cells.map((c) => c.notFound)));
  check("2. no broken picture left on screen", (await page.evaluate(() => [...document.querySelectorAll("img")].filter((im) => im.complete && im.naturalWidth === 0 && im.getBoundingClientRect().width > 20 && getComputedStyle(im).display !== "none").length)) === 0);

  await page.locator("[data-round-open]").first().click();
  await page.waitForTimeout(1200);
  const full = await page.evaluate(() => [...document.querySelectorAll("[data-swap-picture]")].map((c) => !!c.querySelector("[data-picture-not-found]")));
  await shoot("pictures-3-full");
  check("3. full screen, a missing picture says so too", full.length > 0 && full.every(Boolean), JSON.stringify(full));
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 300)); }
finally { await browser.close(); }
done();
