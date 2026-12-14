/**
 * 💬 COORDCHAT, the head (J's mark-up, 12 Dec 2026 02:29): the top row, the task list right under it over the head's own
 * colour, every other control behind one key with his row in his order, and the Helper strip a small pill in the top bar.
 *
 *   node --experimental-strip-types tests/coordhead.mjs http://localhost:3762 [shots folder]
 *
 * Covers: src/features/agents/replies/HeadTasks.tsx, src/features/agents/AgentsManager.tsx, src/features/agents/AgentsLeft.tsx
 */
import { FEED, checker, openPanel } from "./lib/bezel-panel.mjs";
const { check, done } = checker();
const now = Date.now(), coord = FEED.coordinators[0].chats[0];
Object.assign(coord, { model: "Opus 5.5", effort: "medium" });
const T = { ok: true, now, chats: [{ id: coord.id, total: 1, out: 1, at: now, turns: [], steps: [{ at: now, tokens: 1, out: 1, kind: "tool", what: "SendMessage", turn: 1 }],
  plan: { at: now, done: false, items: ["Start five chats", "Re-read every note", "Add whatever was missed", "Leave at least 8 start cards", "Make this a standing rule"].map((content, i) => ({ content, status: i ? (i === 1 ? "in_progress" : "pending") : "completed" })) },
  live: { said: "Writing the briefs.", saidAt: now, doing: "SendMessage", doingAt: now, turnAt: now - 200_000, busy: true } }] };
const { browser, page, errors, shoot } = await openPanel(process.argv[2], process.argv[3] ?? null, { kept: false, answers: { "/lanes/tokens": T } });
const P = "[data-agents-left] ";
const box = (sel) => page.locator(P + sel).first().boundingBox();
try {
  await page.context().route("**/api/lanes/tokens", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(T) }));
  /* 🛰 WORKPEEK (J, 13 Dec): the list is one line until pressed. */
  await page.waitForFunction(() => window.__tokengraph, null, { timeout: 60_000 });
  await page.evaluate((t) => window.__tokengraph.seed(t), T);
  await page.locator(P + "[data-head-step]").click({ timeout: 30_000 });
  await page.locator(P + "[data-head-tasks]").waitFor({ timeout: 30_000 });
  await page.waitForTimeout(500);
  const row = await box("[data-head-label]"), tasks = await box("[data-head-tasks]"), head = await box("[data-manager-head]"), pages = await box("[data-cpage-key]");
  check("1. the task list opens under the top row, inside the head", tasks.y >= row.y + row.height - 1 && tasks.y + tasks.height <= head.y + head.height && (await page.locator(P + "[data-head-tasks] [data-coord-task]").count()) === 5, JSON.stringify({ row, tasks, head }));
  const shown = async (sel) => page.locator(P + sel).first().isVisible();
  const CONTROLS = ["[data-chat-size]", "[data-head-model]", "[data-chat-room]", "[data-agents-colours]", "[data-agents-orbit-press]", "[data-rings-filter]", "[data-float-toggle]"];
  check("2. every control is away until its key is pressed", (await Promise.all(CONTROLS.map(shown))).every((v) => !v));
  await shoot("1-head");
  await page.locator(P + "[data-head-controls-key]").click(); await page.waitForTimeout(300);
  check("2. the key shows them all", (await Promise.all(CONTROLS.map(shown))).every(Boolean), (await Promise.all(CONTROLS.map(shown))).join());
  const at = []; for (const c of CONTROLS.slice(0, 5)) at.push(await box(c));
  const after = (a, b) => b.y > a.y + a.height / 2 || (b.x >= a.x + a.width - 1 && Math.abs(b.y - a.y) < 14);
  check("3. his row in his order: how full, model, chats at once, colours, orbit", at.every((b, i) => !i || after(at[i - 1], b)), JSON.stringify(at.map((b) => [Math.round(b.x), Math.round(b.y), Math.round(b.width)])));
  const h2 = await box("[data-manager-head]");
  check("3. none runs out of the head", at.every((b) => b.x >= h2.x && b.x + b.width <= h2.x + h2.width + 0.5));
  await shoot("2-controls");
  await page.locator(P + "[data-head-controls-key]").click();
  await page.locator(P + "[data-head-tasks-key]").click(); await page.waitForTimeout(200);
  check("4. the tasks key folds the list, with its count", (await page.locator(P + "[data-head-tasks]").count()) === 0 && (await page.locator(P + "[data-head-tasks-key]").getAttribute("data-head-tasks-key")) === "1/5" && !!pages);
  await page.locator(P + "[data-head-tasks-key]").click();

  /* The Helper goes away: the strip is a pill in the top bar, first, and the panel gives it no row. */
  await page.context().unroute("http://127.0.0.1:47821/**");
  await page.context().route("http://127.0.0.1:47821/**", (r) => r.abort());
  const strip = page.locator("[data-agents-setup]");
  await strip.waitFor({ timeout: 60_000 }); await page.waitForTimeout(500);
  const s = await strip.boundingBox(), bar = await page.locator("[data-head-slot=before]").boundingBox(), panel = await page.locator("[data-agents-left]").boundingBox();
  check("5. Helper off is a small pill in the top bar, first in its place, not in the panel", (await strip.getAttribute("data-agents-setup-at")) === "bar" && s.height <= 28 && s.x <= bar.x + 2 && s.y + s.height <= panel.y + 1, JSON.stringify({ s, bar, py: panel.y }));
  const models = await page.locator("[data-ext-dock-at=head]").boundingBox().catch(() => null);
  check("5. before Models, over nothing", !models || s.x + s.width <= models.x + 1);
  await page.locator("[data-agents-setup-more-press]").click(); await page.waitForTimeout(200);
  const rest = await page.locator("[data-agents-setup-rest]").boundingBox();
  check("5. its other options drop under it, whole", !!rest && rest.y >= s.y + s.height && rest.x >= 0 && rest.width > 300 && await page.locator("[data-agents-retry]").isVisible(), JSON.stringify(rest));
  await shoot("3-helper");
  check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 400)); await shoot("fail"); } finally { await browser.close(); }
done();
