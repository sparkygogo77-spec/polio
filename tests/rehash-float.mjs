#!/usr/bin/env node
/**
 * 🎯 BOARDIN parts 1 and 2 (J, 27 Nov 2026: "what are these 14 old questions … the box is also stuck within the
 * coordinator pane it looks kind of odd"; after Queue: "Not queued. Not sent: it is {kind, target}: kind one of …").
 *
 *   1. the Rehash box floats on the page (outside the coordinator panel, fixed), whole on screen, under its pill;
 *   2. a Helper older than the Rehash press says so in plain words, with the one thing to do, no `{kind, target}`;
 *      today's Helper says a refused press in plain words too.
 *
 *   node --import file:///<Pleo>/shared/pw-args.mjs tests/rehash-float.mjs http://localhost:3111
 *
 * Covers: src/features/agents/inbox/HeadButtons.tsx, src/features/agents/inbox/rehash.ts, helper/server/lanes.ts
 */
import { checker, open } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3111").replace(/\/$/, "");
const { check, done } = checker();

const { plainRefusal } = await import("../src/features/agents/inbox/rehash.ts");
const OLD = "Not sent: it is {kind, target}: kind one of model, choose, check, say, note, new-chat, delete, end, continue, new-coordinator, merge, name, markup, snapshot, markup-model";
check("an older Helper's refusal, in plain words", plainRefusal(OLD) === "Your Polio Helper is older than this button. Run Update Polio Helper, then press Queue again.", plainRefusal(OLD));
const { pressLanes } = await import("../helper/server/lanes.ts");
const { mkdtempSync } = await import("node:fs");
const { tmpdir } = await import("node:os");
const { join } = await import("node:path");
const pf = join(mkdtempSync(join(tmpdir(), "rehashf-")), "console-presses.json");
const unknown = pressLanes(pf, { kind: "dance", target: "x" }), nofor = pressLanes(pf, { kind: "rehash" });
check("today's Helper refuses in plain words, never {kind, target}", !unknown.ok && !nofor.ok && !/[{}]/.test(unknown.error) && !/[{}]/.test(nofor.error) && /does not know the press "dance"/.test(unknown.error), JSON.stringify([unknown, nofor]));
check("…and its words still name the presses it knows, so the Builder can tell an older one", !unknown.ok && plainRefusal(unknown.error) === unknown.error && /rehash/.test(unknown.error));

const { page, errors, close } = await open(BASE, { old: true });
const pill = page.locator("[data-head-rehash]");
await pill.click();
await page.waitForSelector("[data-head-rehash-confirm]", { timeout: 10_000 }).catch(() => {});
const box = await page.evaluate(() => {
  const b = document.querySelector("[data-head-rehash-confirm]"), p = document.querySelector("[data-head-rehash]");
  if (!b || !p) return null;
  const r = b.getBoundingClientRect(), pr = p.getBoundingClientRect();
  /* Whole on screen: the middle and the four corners (inside the rounding) are the box itself, nothing over it or clipping it. */
  const pts = [[r.left + 10, r.top + 10], [r.right - 10, r.top + 10], [r.left + 10, r.bottom - 10], [r.right - 10, r.bottom - 10], [(r.left + r.right) / 2, (r.top + r.bottom) / 2]];
  return { inPanel: !!b.closest("[data-agents-docked],[data-agents-manager]"), fixed: getComputedStyle(b).position === "fixed",
    whole: pts.every(([x, y]) => b.contains(document.elementFromPoint(x, y))), onScreen: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
    under: r.top >= pr.bottom && r.top - pr.bottom < 20 };
});
check("1. the Rehash box floats on the page, not inside the coordinator panel", !!box && !box.inPanel && box.fixed, JSON.stringify(box));
check("…whole and on top: nothing covers or cuts it", !!box && box.whole && box.onScreen, JSON.stringify(box));
check("…just under its pill", !!box && box.under, JSON.stringify(box));

/* 2. An older Helper: it answers with its old words. */
await page.route(/\/lanes\/press/, (r) => r.fulfill({ status: 400, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ ok: false, error: OLD.replace(/^Not sent: /, "") }) }));
await page.locator("[data-head-rehash-queue]").click();
await page.waitForSelector("[data-head-rehash-said]", { timeout: 10_000 }).catch(() => {});
const said = await page.locator("[data-head-rehash-said]").textContent().catch(() => "");
check("2. after Queue an older Helper's refusal reads in plain words", /Update Polio Helper/.test(said) && !/[{}]/.test(said) && !/kind one of/.test(said), said);
check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await close();
process.exit(done());
