/**
 * 🔣 ICONROUND (J, 8 Dec 2026): "all too similar but variation of art type is getting better the symbols need to change
 * too" (kit icons) and "none of these, try again" (question icons).
 *
 * 9 Dec: J marked kit set A "Bad attempt" (gone; B C D stay) and deleted question round 1 (q41-q46 gone; q47-q52 new).
 *
 * Part 1, no browser: every set draws every kit as a DIFFERENT symbol (no kit shares a drawing across sets), each set has
 * its own art style, one colour per kit, upright; the six new question icons exist and the scrapped ten are gone.
 * Part 2 (with a Builder URL): the Usage page draws the kits with the new sets, and each set key redraws them.
 *
 *   node tests/iconround.mjs
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/iconround.mjs http://localhost:3691
 * Covers: src/features/agents/skilltree/kitShapes.ts, src/features/agents/skilltree/KitIcon.tsx, public/icons/questions/
 */
import { existsSync, readFileSync } from "node:fs";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const sh = await import("../src/features/agents/skilltree/kitShapes.ts");
const KITS = Object.keys(sh.MOTIFS);
check("eleven kits, nine sets (ICONS3: E to J binned, K to N added; ICONS3b: S and T), each set draws every kit", KITS.length === 11 && sh.SET_IDS.join("") === "BCDKLMNST" && sh.DEFAULT_SET === "K" && KITS.every((k) => sh.SET_IDS.every((s) => sh.parts(s, k, "#abcdef").length > 0)));
const geo = (s, k) => sh.parts(s, k, "#abcdef").map((p) => p.d).join("|");
check("the symbols change: no kit wears the same drawing in two sets", KITS.every((k) => new Set(sh.SET_IDS.map((s) => geo(s, k))).size === sh.SET_IDS.length));
check("each set names its own symbol per kit, all different across sets", KITS.every((k) => new Set(sh.SET_IDS.map((s) => sh.MOTIFS[k].pictures[s])).size === sh.SET_IDS.length && !("A" in sh.MOTIFS[k].pictures)));
check("every kit differs from the next inside a set", sh.SET_IDS.every((s) => new Set(KITS.map((k) => geo(s, k))).size === KITS.length));
const style = (s) => {
  const ps = KITS.flatMap((k) => sh.parts(s, k, "#abcdef"));
  return { shadow: ps.some((p) => p.at), dash: ps.some((p) => p.dash), pixel: ps.every((p) => !p.stroke && /^(M\d+ \d+h2v2h-2z)+$/.test(p.d)), solid: KITS.every((k) => sh.parts(s, k, "#abcdef").some((p) => p.fill === "#abcdef" && !p.opacity && !p.at)), thin: ps.every((p) => !p.stroke || p.width <= 1.2) };
};
const [B, C, D] = sh.SET_IDS.map(style);
check("three art styles: paper cut has shadows, pixel art is whole pixels, blueprint has thin lines and dashed guides",
  B.shadow && !B.pixel && !B.dash && C.pixel && !C.shadow && D.dash && D.thin && !D.shadow, JSON.stringify({ B, C, D }));
const ink = (s, k) => sh.parts(s, k, "#abcdef", "#07040f").flatMap((p) => [p.stroke, p.fill]).filter(Boolean);
check("one colour per kit (the dark is the page's black, white only for a shine, tape or a coin's mark)", sh.SET_IDS.every((s) => KITS.every((k) => ink(s, k).every((c) => c === "#abcdef" || c === "#07040f" || c === "#ffffff"))));
check("upright: no drawing is turned", sh.SET_IDS.every((s) => KITS.every((k) => !/rotate|matrix|scale\(-/.test(sh.svgOf(s, k, "#abcdef")))));

const q = (i) => new URL(`../public/icons/questions/q${i}.svg`, import.meta.url);
check("six new question icons, transparent 24 px SVGs", [47, 48, 49, 50, 51, 52].every((i) => existsSync(q(i)) && /viewBox="0 0 24 24"/.test(readFileSync(q(i), "utf8")) && !/<rect[^>]*x="0"[^>]*y="0"[^>]*width="24"/.test(readFileSync(q(i), "utf8"))));
check("the scrapped rounds (q31-q40, q41-q46) are gone", [31, 35, 40, 41, 46].every((i) => !existsSync(q(i))));
check("no new question icon is a \"?\" mark", [47, 48, 49, 50, 51, 52].every((i) => !readFileSync(q(i), "utf8").includes("M9.1 9.3a3 3 0 0 1 5.8.9")));

const URL_BASE = process.argv[2];
if (URL_BASE) {
  const { open } = await import("./header-lib.mjs");
  const { page, close } = await open(URL_BASE.replace(/\/$/, ""));
  try {
    const key = page.locator("[data-graphs-key]").first();
    await key.waitFor({ timeout: 90_000 });
    await key.click();
    await page.locator("[data-kit-set-picker]").first().waitFor({ timeout: 60_000 });
    const seen = {};
    for (const s of sh.SET_IDS) {
      await page.locator(`[data-kit-set-key="${s}"]`).first().click();
      await page.waitForTimeout(250);
      seen[s] = await page.locator("[data-usage-kit] [data-kit-shape]").evaluateAll((els) => els.map((e) => ({ id: e.getAttribute("data-kit-shape"), set: e.getAttribute("data-kit-set"), d: [...e.querySelectorAll("path")].map((p) => p.getAttribute("d")).join("|") })));
    }
    const n = seen.B?.length ?? 0;
    check("the Usage page draws the kits with the new icons", n >= 5 && seen.B.every((x) => x.set === "B" && x.d === sh.parts("B", x.id, "#000").map((p) => p.d).join("|")), `${n} kit icons`);
    check("each set key redraws them as other symbols", sh.SET_IDS.every((s) => seen[s]?.length === n && seen[s].every((x) => x.set === s)) && seen.B.every((x, i) => new Set(sh.SET_IDS.map((s) => seen[s][i].d)).size === sh.SET_IDS.length) && (await page.locator('[data-kit-set-key="A"]').count()) === 0);
    await page.locator('[data-kit-set-key="B"]').first().click();
    if (process.env.SHOT) { await page.waitForTimeout(250); await page.locator("[data-kit-set-picker]").first().evaluate((e) => e.closest("section")?.scrollIntoView()); await page.locator("[data-usage-kit]").first().evaluate((e) => e.parentElement.scrollIntoView()); await page.screenshot({ path: process.env.SHOT }); }
  } catch (e) { check("browser part ran", false, String(e.message).slice(0, 200)); }
  await close();
}
const ok = results.filter(Boolean).length;
console.log(`\n${ok} of ${results.length} passed`);
process.exit(ok === results.length ? 0 : 1);
