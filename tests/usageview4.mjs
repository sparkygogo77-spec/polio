/**
 * 📊 USAGEVIEW4 (J, 30 Nov 2026): the usage page's top, sharpened. (1) Hovering a kit lights every chat that used it,
 * old ones too (each chat's kit now travels with its usage numbers). (2) Each chat's tokens and uptime on the top chart.
 * (3) One small screen over the bars with the hovered (or clicked) chat's own skill tree, in place of the
 * coordinator-to-chats molecule.
 *
 * Part 1, no browser: helper/server/usage.ts on a made-up handovers folder, graphs/now.ts, graphs/treeShape.ts.
 * Part 2 (with a Builder URL, the Helper stubbed so no live feed): the page's top shows the tree, the chat lines, and
 * a non-coordinator kit lights several bars.
 *
 *   node tests/usageview4.mjs
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/usageview4.mjs http://localhost:3262
 * Covers: helper/server/usage.ts, src/features/agents/graphs/now.ts, src/features/agents/graphs/treeShape.ts,
 *   src/features/agents/graphs/ChatTree.tsx, src/features/agents/graphs/NowGraph.tsx, src/features/agents/graphs/GraphsPage.tsx
 */
import { mkdtempSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* (1) the kit travels with the usage read */
const { readUsage } = await import("../helper/server/usage.ts");
const dir = mkdtempSync(join(tmpdir(), "uv4-"));
writeFileSync(join(dir, "usage.json"), JSON.stringify({ updated: "2026-11-30T00:00:00Z", chats: {
  a: { id: "local_a", kind: "lane", code: "OLDLANE", from: "2026-11-29T01:00:00Z", to: "2026-11-29T02:00:00Z", tokens: { total: 5 } },
  b: { id: "local_b", kind: "lane", code: "GONE", tokens: { total: 7 } },
} }));
writeFileSync(join(dir, "lanes.json"), JSON.stringify({ coordinators: [{ id: "local_c", chats: [{ id: "local_a", code: "OLDLANE", kit: "builder-lane + drawing-loop", state: "done" }] }] }));
const u = readUsage(dir);
const ca = u.ok ? u.chats.find((c) => c.id === "local_a") : null, cb = u.ok ? u.chats.find((c) => c.id === "local_b") : null;
check("a chat's usage read carries the kit its lanes row names", ca?.kit === "builder-lane + drawing-loop", JSON.stringify(ca?.kit));
check("a chat not on the lanes list carries no kit", cb?.kit === "", JSON.stringify(cb?.kit));

/* (2) each bar knows its uptime */
const now = await import("../src/features/agents/graphs/now.ts");
const chats = [
  { id: "c", kind: "coordinator", n: 9, code: "", name: "", emoji: "", colour: "", runBy: null, from: "2026-11-29T00:00:00Z", to: "2026-11-29T05:00:00Z", contextEnd: 1, contextPeak: 1, compactions: 0, tokens: 100, live: false },
  { id: "x", kind: "lane", n: null, code: "X", name: "", emoji: "", colour: "", runBy: "c", from: "2026-11-29T01:00:00Z", to: "2026-11-29T02:30:00Z", contextEnd: 1, contextPeak: 1, compactions: 0, tokens: 50, live: false },
];
const up = (id) => { const c = chats.find((q) => q.id === id); return Date.parse(c.to) - Date.parse(c.from); };
const st = now.nowStacks(chats, { uptime: up });
check("each bar carries its chat's uptime", st[0]?.bars.find((b) => b.id === "x")?.uptime === 90 * 60_000 && st[0]?.bars.find((b) => b.id === "c")?.uptime === 5 * 3600_000);

/* (3) one chat's own tree */
const shapeFile = new URL("../src/features/agents/graphs/treeShape.ts", import.meta.url);
if (!existsSync(shapeFile)) check("the chat tree's shape exists", false, "no graphs/treeShape.ts");
else {
  const { chatTree, treeLayout } = await import(shapeFile.href);
  const ext = (id) => ({ "drawing-loop": ["builder-lane", "console-lane"], "merge-request": ["builder-lane"] })[id];
  const t = chatTree(["drawing-loop", "builder-lane", "merge-request"], ext);
  const by = Object.fromEntries(t.map((n) => [n.id, n]));
  check("the chat at the root, the rules under it, its base kit under those", by.chat.depth === 0 && by.core.parent === "chat" && by["builder-lane"].parent === "core" && by["builder-lane"].depth === 2);
  check("add-ons hang off the base kit they extend", by["drawing-loop"].parent === "builder-lane" && by["merge-request"].parent === "builder-lane" && by["drawing-loop"].depth === 3);
  const lone = chatTree(["merge-request"], ext);
  check("an add-on with none of its base kits hangs off the rules", lone.find((n) => n.id === "merge-request")?.parent === "core");
  check("no kits known: the chat and the rules only", chatTree([], ext).length === 2);
  const at = treeLayout(t, 360, 150);
  check("the layout keeps every node inside the screen, depth left to right", [...at.values()].every((p) => p.x >= 0 && p.x <= 360 && p.y >= 0 && p.y <= 150) && at.get("chat").x < at.get("core").x && at.get("core").x < at.get("builder-lane").x);
}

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
    const tree = page.locator("[data-chat-tree]");
    const treeTop = await tree.first().boundingBox().catch(() => null), barsTop = await page.locator("[data-usage-now]").boundingBox();
    check("a small screen with one chat's skill tree sits over the bars", (await tree.count()) === 1 && treeTop && barsTop && treeTop.y < barsTop.y, `tree ${treeTop?.y ?? "none"} · bars ${barsTop?.y}`);
    const lines = await page.locator("[data-now-line]").evaluateAll((els) => els.map((e) => ({ t: e.getAttribute("data-tokens"), u: e.getAttribute("data-uptime"), text: e.textContent })));
    check("each chat's tokens and uptime are on the top chart", lines.length >= 3 && lines.filter((l) => l.u && /⏱ \d/.test(l.text ?? "")).length >= lines.length / 2, `${lines.length} lines · ${lines.slice(0, 3).map((l) => l.text).join(" | ")}`);
    const kit = page.locator('[data-now-kit="builder-lane"]');
    const has = await kit.count();
    if (has) await kit.hover();
    await page.waitForTimeout(300);
    const lit = await page.locator('[data-now-bar][data-lit="on"]').count();
    check("hovering the Builder kit lights every chat that used it, old ones too", has === 1 && lit >= 3, `${lit} bars lit`);
    const bar = page.locator('[data-now-bar][data-lit="on"]').first();
    const label = await bar.getAttribute("data-now-bar");
    await bar.hover({ force: true });
    await page.waitForTimeout(300);
    const t = await page.locator("[data-chat-tree]").getAttribute("data-chat-tree"), kits = await page.locator("[data-chat-tree]").getAttribute("data-tree-kits");
    check("hovering a bar puts that chat's own tree on the screen, with its kits", t === label && /builder-lane/.test(kits ?? ""), `${t} · ${kits}`);
    await page.locator("[data-cost-dot]").last().hover();
    await page.waitForTimeout(300);
    check("no coordinator-to-chats molecule any more", (await page.locator("[data-cost-molecule]").count()) === 0);
    await page.mouse.move(5, 5);
    await page.locator("[data-usage-section=now]").screenshot({ path: process.env.SHOT ?? "usageview4.png", scale: "css" }).catch(() => {});
  } catch (e) { check("browser part ran", false, String(e.message).slice(0, 200)); }
  await close();
}
const ok = results.filter(Boolean).length;
console.log(`\n${ok} of ${results.length} passed`);
process.exit(ok === results.length ? 0 : 1);
