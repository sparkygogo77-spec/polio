#!/usr/bin/env node
/**
 * 💍 RINGS (J, 23 Nov 2026: "when i click on a ring it should isolate the ring and hide every other one and until i
 * click off bring it as the only pane in the coordinator into focus"). In the Orbit a ring is a chat:
 *
 *   1. a press on a ring leaves only that ring drawn, and only that chat's pane in the coordinator's panel;
 *   2. Escape brings every ring and pane back;
 *   3. so does a second press on the same ring, a press on the empty board, and the "show all" key by Tune;
 *   4. it is not kept: after a reload every ring and pane shows.
 * Red on base: 1 (a press only pinned the pane; every ring and pane stayed).
 *
 *   node --import file:///C:/Users/that_/Downloads/Pleo-laptop/Pleo/shared/pw-args.mjs tests/rings-focus.mjs http://localhost:3158
 * Covers: src/features/agents/LanesBoard.tsx, src/features/agents/ringView.ts, src/features/agents/AgentsManager.tsx
 */
import { checker, feedOf, openOrbit, panesOf, pressRing, ringsOf, row } from "./rings-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3158").replace(/\/$/, "");
const { check, done } = checker();
const A = row(31, "Working", "work", { code: "WORKING", begun: 1, note: "Builds." });
const B = row(32, "Needs you", "need", { code: "NEEDS", begun: 2 });
const C = row(33, "Parked", "park", { code: "PARKED", begun: 3 });
const ALL = [A, B, C].map((x) => x.id).sort().join();
const ids = (list) => list.map((x) => (typeof x === "string" ? x : x.id)).sort().join();

const { browser, page, errors, shown, show } = await openOrbit(BASE, feedOf([A, B, C]));
try {
  check("the Orbit shows", shown);
  check("to start: every ring and every pane", ids(await ringsOf(page)) === ALL && ids(await panesOf(page)) === ALL, `${ids(await ringsOf(page))} / ${ids(await panesOf(page))}`);
  const r0 = (await ringsOf(page)).find((r) => r.id === B.id)?.r;

  await pressRing(page, B.id);
  const one = await ringsOf(page);
  check("1: a press on a ring leaves only that ring", ids(one) === B.id, ids(one));
  check("1: the ring stays where it was (same size)", one[0]?.r === r0, `${r0} → ${one[0]?.r}`);
  check("1: and only its pane in the coordinator's panel", ids(await panesOf(page)) === B.id, ids(await panesOf(page)));
  check("1: the board says which ring it shows", (await page.getAttribute("[data-manager-orbs] [data-orrery]", "data-orrery-only")) === B.id);

  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  check("2: Escape brings every ring and pane back", ids(await ringsOf(page)) === ALL && ids(await panesOf(page)) === ALL, `${ids(await ringsOf(page))} / ${ids(await panesOf(page))}`);

  await pressRing(page, A.id);
  check("3: another ring: only it", ids(await ringsOf(page)) === A.id);
  await pressRing(page, A.id);
  check("3: the same ring again brings all back", ids(await ringsOf(page)) === ALL && ids(await panesOf(page)) === ALL);

  await pressRing(page, C.id);
  const turn = await page.locator("[data-manager-orbs] [data-lanes-turn]").boundingBox();
  await page.mouse.click(turn.x + 5, turn.y + turn.height - 5);
  await page.waitForTimeout(300);
  check("3: a press on the empty board brings all back", ids(await ringsOf(page)) === ALL && ids(await panesOf(page)) === ALL, ids(await ringsOf(page)));

  await pressRing(page, C.id);
  await page.locator("[data-orrery-only-clear]").click();
  await page.waitForTimeout(300);
  check("3: the show-all key brings all back", ids(await ringsOf(page)) === ALL);

  await pressRing(page, B.id);
  check("4: one ring before the reload", ids(await ringsOf(page)) === B.id);
  await page.reload();
  await show();
  await page.waitForTimeout(800);
  check("4: after a reload every ring and pane shows", ids(await ringsOf(page)) === ALL && ids(await panesOf(page)) === ALL, `${ids(await ringsOf(page))} / ${ids(await panesOf(page))}`);
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("the run finished", false, String(e?.message ?? e).split("\n")[0]); } finally { await browser.close(); }
process.exit(done());
