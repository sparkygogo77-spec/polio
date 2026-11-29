/**
 * 📈 USAGEVIEW3 (J, 29 Nov 2026): "is each coordinator getting cheaper?": one dot per coordinator (it and its chats in
 * all), the dots joined, an average line and a trend line, a sentence; hovering a dot opens its chats as a molecule of
 * kit nodes with each chat's tokens and uptime.
 *
 * Part 1, no browser: graphs/cost.ts on made-up stacks.
 * Part 2 (with a Builder URL): the Usage key opens the page, the cost section draws its dots and lines, and hovering a
 * dot opens the molecule with uptimes.
 *
 *   node tests/usageview3.mjs
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/usageview3.mjs http://localhost:3262
 * Covers: src/features/agents/graphs/cost.ts, src/features/agents/graphs/CostGraph.tsx
 */
const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const cost = await import("../src/features/agents/graphs/cost.ts");
const bar = (id, tokens, kits, measured = true) => ({ id, label: id.toUpperCase(), emoji: "•", colour: "#fff", tokens, measured, kits, run: null });
const stack = (id, bars, live = false) => ({ id, label: id.toUpperCase(), emoji: "•", colour: "#fff", live, tokens: bars.reduce((s, b) => s + b.tokens, 0), bars });

const falling = [
  stack("c1", [bar("c1", 100, ["coordinator"]), bar("a", 900, ["builder-lane"])]),
  stack("c2", [bar("c2", 100, ["coordinator"]), bar("b", 700, ["builder-lane"])]),
  stack("c3", [bar("c3", 100, ["coordinator"]), bar("d", 500, ["builder-lane"])]),
  stack("c4", [bar("c4", 50, ["coordinator"]), bar("e", 9000, ["builder-lane"], true)], true),
];
const dots = cost.costDots(falling);
check("one dot per coordinator, the total of it and its chats", dots.length === 4 && dots[0].tokens === 1000 && dots[2].tokens === 600 && dots[0].chats === 1, dots.map((d) => d.tokens).join(","));
const line = cost.costLine(dots);
check("the live coordinator stays out of the average and the trend", line && Math.round(line.avg) === 800, String(line?.avg));
check("a falling line reads 'getting cheaper', 200 a coordinator", line?.verdict === "cheaper" && Math.round(line.change) === -200 && /cheaper.*200k?/.test(cost.costSays(line, dots)), cost.costSays(line, dots));
const flat = cost.costLine(cost.costDots([stack("x", [bar("x", 1000, [])]), stack("y", [bar("y", 1010, [])])]));
check("under 3% a coordinator is flat", flat?.verdict === "flat");
check("one coordinator: no line yet", cost.costLine(cost.costDots([falling[0]])) === null && /Not enough/.test(cost.costSays(null, [])));

check("uptime is first message to last", cost.uptimeMs("2026-11-29T01:00:00Z", "2026-11-29T02:30:00Z") === 90 * 60_000);
check("a live chat with no end runs to now; no start is unknown", cost.uptimeMs("2026-11-29T01:00:00Z", null, true, Date.parse("2026-11-29T01:10:00Z")) === 600_000 && cost.uptimeMs(null, null, true) === null);
check("uptime in words", cost.uptimeWords(4 * 60_000) === "4 min" && cost.uptimeWords(80 * 60_000) === "1 h 20" && cost.uptimeWords(51 * 3600_000) === "2 d 3 h" && cost.uptimeWords(null) === "—");

const mixA = stack("m", [bar("m", 100, ["coordinator"]), bar("p", 500, ["builder-lane", "merge-request"]), bar("q", 300, ["builder-lane"]), bar("r", 50, ["research-lane"])]);
const mixB = stack("n", [bar("n", 100, ["coordinator"]), bar("s", 500, ["console-lane"]), bar("t", 300, ["console-lane"])]);
const ma = cost.molecule(mixA, (id) => (id === "p" ? 60_000 : null)), mb = cost.molecule(mixB);
check("the molecule's kits: each kit its chats wear, once", ma.kits.length === 4 && ma.kits[0].id === "builder-lane" && ma.kits[0].count === 2, ma.kits.map((k) => `${k.id}:${k.count}`).join(","));
check("every chat an atom, bonded to each kit it wears", ma.atoms.length === 4 && ma.bonds.length === 5 && ma.bonds.filter((b) => b.atom === "p").length === 2);
check("a different kit mix draws a different shape", ma.shape !== mb.shape && mb.kits.length === 2, `${ma.shape} / ${mb.shape}`);
check("chats with the same mix are nudged apart", (() => { const [s, t] = mb.atoms.filter((a) => a.kits[0] === "console-lane"); return Math.hypot(s.x - t.x, s.y - t.y) > 0.2; })());
const lost = cost.molecule(stack("k", [bar("k", 100, ["coordinator"]), bar("old", 50, [])]));
check("the coordinator sits in the middle; a chat with no known kit is bonded to it", lost.atoms.find((x) => x.id === "k").x === 0 && lost.links.length === 1 && lost.links[0].to === "old");
check("atoms carry uptime and stay inside the box", ma.atoms.find((a) => a.id === "p").uptime === 60_000 && ma.atoms.every((a) => Math.hypot(a.x, a.y) + a.r <= 1.01));

const URL_BASE = process.argv[2];
if (URL_BASE) {
  const { open } = await import("./header-lib.mjs");
  const { page, close } = await open(URL_BASE.replace(/\/$/, ""));
  try {
    const key = page.locator('[data-graphs-key]').first();
    await key.waitFor({ timeout: 90_000 });
    await key.click();
    const g = page.locator("[data-cost-graph]");
    await g.waitFor({ timeout: 60_000 });
    const n = Number(await g.getAttribute("data-cost-graph"));
    check("the cost section draws a dot per coordinator", n >= 2 && (await page.locator("[data-cost-dot]").count()) === n, `${n} dots`);
    check("average and trend lines, and the sentence", (await page.locator("[data-cost-avg]").count()) === 1 && (await page.locator("[data-cost-trend]").count()) === 1, await page.locator("[data-cost-says]").innerText());
    await page.locator("[data-cost-dot]").last().hover();
    const mol = page.locator("[data-cost-molecule]");
    await mol.waitFor({ timeout: 5000 });
    const atoms = await page.locator("[data-cost-atom]").count(), ups = await page.locator("[data-cost-chat]").evaluateAll((els) => els.map((e) => e.textContent?.match(/⏱ (.*)$/)?.[1] ?? ""));
    check("hovering a dot opens its molecule with kits, atoms and uptimes", atoms >= 1 && (await page.locator("[data-cost-kit]").count()) >= 1 && ups.length === atoms, `${atoms} atoms · ${ups.join(", ")}`);
    await page.locator("[data-cost-graph]").screenshot({ path: process.env.SHOT ?? "usageview3.png" }).catch(() => {});
  } catch (e) { check("browser part ran", false, String(e.message).slice(0, 200)); }
  await close();
}
const ok = results.filter(Boolean).length;
console.log(`\n${ok} of ${results.length} passed`);
process.exit(ok === results.length ? 0 : 1);
