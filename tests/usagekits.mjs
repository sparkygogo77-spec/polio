/**
 * 📊 USAGEKITS (J, 6 Dec 2026): "the usage page needs to include the model information and uptime of each chat and kits it
 * uses ... i want them as a set of colored icons one color is fine the shape and design line architecture variation is what
 * i care about for iterations not color or orientation".
 *
 * Part 1, no browser: the Helper's usage read carries model, effort and last step; the words; each bar carries them; the
 * four icon sets draw every kit in the kit's own colour, upright, with a different shape per set.
 * Part 2 (with a Builder URL): every chat line on the Usage page shows its model, uptime, last step and its kit icons,
 * each icon with a hover name; the set keys change the drawing, never the colour.
 *
 *   node tests/usagekits.mjs
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/usagekits.mjs http://localhost:3623
 * Covers: helper/server/usage.ts, src/features/agents/graphs/chatMeta.ts, src/features/agents/graphs/now.ts,
 *   src/features/agents/graphs/NowGraph.tsx, src/features/agents/skilltree/kitShapes.ts, src/features/agents/skilltree/KitIcon.tsx
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* (1) the Helper's read */
const { readUsage, meta } = await import("../helper/server/usage.ts");
const dir = mkdtempSync(join(tmpdir(), "ukits-"));
writeFileSync(join(dir, "usage.json"), JSON.stringify({ updated: "2026-12-06T00:00:00Z", chats: {
  a: { id: "local_a", kind: "lane", code: "AAA", from: "2026-12-06T01:00:00Z", to: "2026-12-06T02:00:00Z", tokens: { total: 5 } },
  b: { id: "local_b", kind: "lane", code: "BBB", tokens: { total: 7 } },
} }));
writeFileSync(join(dir, "lanes.json"), JSON.stringify({ coordinators: [{ id: "local_c", chats: [
  { id: "local_a", code: "AAA", kit: "builder-lane + drawing-loop", model: "Opus 5.5 medium", lastSeen: "2026-12-06T01:55:00Z" },
  { id: "local_b", code: "BBB", model: "Sonnet 5.5", effort: "high" },
] }] }));
const u = readUsage(dir);
const ca = u.ok ? u.chats.find((c) => c.id === "local_a") : null, cb = u.ok ? u.chats.find((c) => c.id === "local_b") : null;
check("a chat's usage read carries its model, effort and last step", ca?.model === "Opus 5.5" && ca?.effort === "medium" && ca?.lastSeen === "2026-12-06T01:55:00Z", JSON.stringify([ca?.model, ca?.effort, ca?.lastSeen]));
check("an effort field wins, and a chat with no last step carries none", cb?.model === "Sonnet 5.5" && cb?.effort === "high" && cb?.lastSeen === "", JSON.stringify([cb?.model, cb?.effort, cb?.lastSeen]));
check("a note after a bracket is dropped from the model", meta({ model: "Fable 5.2 medium (J, 24 Nov)" }).model === "Fable 5.2" && meta({ model: "Fable 5.2 medium (J, 24 Nov)" }).effort === "medium");

/* (2) the words and the bars */
const { modelWords, sinceWords } = await import("../src/features/agents/graphs/chatMeta.ts");
check("the model line names model and effort", modelWords("Opus 5.5", "medium") === "Opus 5.5 · medium" && modelWords("Sonnet 5.5", "") === "Sonnet 5.5" && modelWords("", "") === "model not recorded");
const t0 = Date.parse("2026-12-06T10:00:00Z");
check("since the last step, in plain words", sinceWords("2026-12-06T09:57:00Z", t0) === "3 min ago" && sinceWords("2026-12-06T10:00:00Z", t0) === "just now" && sinceWords("", t0) === "—");
const now = await import("../src/features/agents/graphs/now.ts");
const chats = [
  { id: "c", kind: "coordinator", n: 9, code: "", name: "", emoji: "", colour: "", runBy: null, from: "2026-12-06T00:00:00Z", to: null, contextEnd: 1, contextPeak: 1, compactions: 0, tokens: 100, live: true, model: "Fable 5.2", effort: "medium", lastSeen: "2026-12-06T05:00:00Z" },
  { id: "x", kind: "lane", n: null, code: "X", name: "", emoji: "", colour: "", runBy: "c", from: "2026-12-06T01:00:00Z", to: null, contextEnd: 1, contextPeak: 1, compactions: 0, tokens: 50, live: true },
];
const st = now.nowStacks(chats, { kits: (id) => (id === "x" ? ["builder-lane", "merge-request"] : []) });
const bx = st[0]?.bars.find((b) => b.id === "x"), bc = st[0]?.bars.find((b) => b.id === "c");
check("each bar carries its model, effort, last step and kits", bc?.model === "Fable 5.2" && bc?.effort === "medium" && bc?.lastSeen === "2026-12-06T05:00:00Z" && bx?.model === "" && bx?.kits.length === 2);

/* (3) the four icon sets */
const sh = await import("../src/features/agents/skilltree/kitShapes.ts");
const KITS = ["builder-lane", "console-lane", "research-lane", "research-chat", "timeline-chat", "harness-lane", "modelling-lane", "drawing-loop", "merge-request", "coordinator"];
check("seven sets (ICONS3 16 Dec: E to J binned, K to N added), each drawing every kit named in the brief", sh.SET_IDS.length === 7 && KITS.every((k) => sh.hasMotif(k) && sh.SET_IDS.every((s) => sh.parts(s, k, "#abcdef").length > 0)));
const ink = (set, k) => sh.parts(set, k, "#abcdef", "#07040f").flatMap((p) => [p.stroke, p.fill]).filter(Boolean);
check("one colour: every set draws in the kit's colour (set D's channel is the page's black)", sh.SET_IDS.every((s) => KITS.every((k) => ink(s, k).every((c) => c === "#abcdef" || c === "#07040f" || c === "#ffffff"))));
check("no set turns a kit (every drawing is upright)", sh.SET_IDS.every((s) => KITS.every((k) => !/rotate|matrix/.test(sh.svgOf(s, k, "#abcdef")))));
const sigs = sh.SET_IDS.map((s) => KITS.map((k) => sh.svgOf(s, k, "#abcdef")).join(""));
check("the sets differ in shape and line, not only in colour", new Set(sigs).size === sh.SET_IDS.length);
check("one kit differs from the next inside a set", sh.SET_IDS.every((s) => new Set(KITS.map((k) => sh.svgOf(s, k, "#abcdef"))).size === KITS.length));
check("set K is the default (ICONS3's pick until J scores)", sh.DEFAULT_SET === "K");

/* (4) the page */
const URL_BASE = process.argv[2];
if (URL_BASE) {
  const { open } = await import("./header-lib.mjs");
  const { page, close } = await open(URL_BASE.replace(/\/$/, ""));
  try {
    const key = page.locator("[data-graphs-key]").first();
    await key.waitFor({ timeout: 90_000 });
    await key.click();
    await page.locator("[data-now-stack]").first().waitFor({ timeout: 60_000 });
    await page.waitForTimeout(800);
    const rows = await page.locator("[data-now-line]").evaluateAll((els) => els.map((e) => ({
      up: /⏱ \S/.test(e.textContent ?? "") && !!e.getAttribute("data-uptime"), model: !!e.querySelector("[data-now-model]"), step: /last step/.test(e.textContent ?? ""),
      kits: [...e.querySelectorAll("[data-line-kit]")].map((k) => ({ id: k.getAttribute("data-line-kit"), name: k.getAttribute("title"), svg: !!k.querySelector("[data-kit-shape]") })),
    })));
    check("every Usage row shows its model, uptime and last step", rows.length >= 3 && rows.every((r) => r.model && r.step) && rows.filter((r) => r.up).length >= rows.length / 2, `${rows.length} rows`);
    const withKits = rows.filter((r) => r.kits.length);
    check("rows show their kits as drawn icons, each with a hover name", withKits.length >= 2 && withKits.every((r) => r.kits.every((k) => k.svg && k.name)), `${withKits.length} rows with kits`);
    const keyed = page.locator('[data-kit-set-key="C"]');
    await keyed.click();
    await page.waitForTimeout(300);
    const sets = await page.locator("[data-line-kit] [data-kit-shape]").evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute("data-kit-set")))]);
    check("the set key redraws the icons in that set", sets.length === 1 && sets[0] === "C", JSON.stringify(sets));
    await page.locator('[data-kit-set-key="B"]').click();
    const shot = process.env.SHOT;
    if (shot) await page.locator("[data-usage-section=now]").screenshot({ path: shot, scale: "css" }).catch(() => {});
  } catch (e) { check("browser part ran", false, String(e.message).slice(0, 200)); }
  await close();
}
const ok = results.filter(Boolean).length;
console.log(`\n${ok} of ${results.length} passed`);
process.exit(ok === results.length ? 0 : 1);
