#!/usr/bin/env node
/**
 * 💍 RINGS (J, 23 Nov 2026: "I should also be able to filter from within the C25 pane by ring status blue red or
 * green"). Three small keys in the coordinator panel's top row, in the colours the Orbit already gives a chat
 * (blue working, red needs you, green done):
 *
 *   1. all three are on to start, and every chat has its pane and a bright ring;
 *   2. red off: the chat that needs J has no pane, and its ring dims (the others do not);
 *   3. red on again: it is back; blue and green work the same way; a parked (grey) chat always shows;
 *   4. it is not kept: after a reload all three are on.
 * Red on base: there are no keys.
 *
 *   node --import file:///C:/Users/that_/Downloads/Pleo-laptop/Pleo/shared/pw-args.mjs tests/rings-filter.mjs http://localhost:3158
 * Covers: src/features/agents/AgentsLeft.tsx, src/features/agents/ringView.ts, src/features/agents/LanesBoard.tsx, src/features/agents/AgentsManager.tsx
 */
import { checker, feedOf, openOrbit, panesOf, ringsOf, row } from "./rings-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3158").replace(/\/$/, "");
const { check, done } = checker();
const A = row(31, "Working", "work", { code: "WORKING", begun: 1, note: "Builds." });
const B = row(32, "Needs you", "need", { code: "NEEDS", begun: 2 });
const C = row(33, "Parked", "park", { code: "PARKED", begun: 3 });
const D = row(34, "Finished", "done", { code: "FINISHED", begun: 4 });
const ALL = [A, B, C, D];
/* A finished chat has a ring, but no pane: it is listed under "What it made". */
const PANES = [A, B, C];
const ids = (list) => list.map((x) => (typeof x === "string" ? x : x.id)).sort().join();
const key = (page, k) => page.locator(`[data-agents-slim-row] [data-rings-colour="${k}"]`);
const flip = async (page, k) => { await key(page, k).click(); await page.waitForTimeout(300); };

try {
  const V = await import("../src/features/agents/ringView.ts");
  const on = { work: true, need: true, done: true };
  check("pure: a colour off hides that state only; grey always shows", V.colourOn("need", { ...on, need: false }) === false && V.colourOn("work", { ...on, need: false }) === true && V.colourOn("park", { work: false, need: false, done: false }) === true);
  check("pure: a pressed ring's pane is the only one, whatever the colours", V.paneShown({ id: "a", state: "need" }, { only: "a", colours: { ...on, need: false } }) === true && V.paneShown({ id: "b", state: "work" }, { only: "a", colours: on }) === false);
} catch (e) { check("pure: ringView.ts loads", false, String(e?.message ?? e).split("\n")[0]); }

const { browser, page, errors, shown, show } = await openOrbit(BASE, feedOf(ALL));
try {
  check("the Orbit shows", shown);
  const pressed = async () => Promise.all(["work", "need", "done"].map((k) => key(page, k).getAttribute("aria-pressed")));
  check("1: three colour keys in the panel's top row, all on", (await pressed()).join() === "true,true,true", (await pressed()).join());
  const row0 = await page.locator("[data-agents-slim-row]").boundingBox();
  check("1: the row is still one thin row (under 40 px)", !!row0 && row0.height < 40, String(row0?.height));
  const start = await ringsOf(page);
  check("1: every chat has a bright ring, every unfinished one a pane", ids(await panesOf(page)) === ids(PANES) && start.length === 4 && start.every((r) => r.shown && r.fade === 1), JSON.stringify(start.map((r) => r.fade)));

  await flip(page, "need");
  let rings = await ringsOf(page);
  check("2: red off: the chat that needs you has no pane", ids(await panesOf(page)) === ids([A, C]), ids(await panesOf(page)));
  check("2: its ring is still there, dimmed", rings.length === 4 && rings.find((r) => r.id === B.id)?.shown === false && rings.find((r) => r.id === B.id)?.fade < 0.3, JSON.stringify(rings.find((r) => r.id === B.id)));
  check("2: the other rings are as bright as before", rings.filter((r) => r.id !== B.id).every((r) => r.shown && r.fade === 1));
  const seg = await page.getAttribute(`[data-manager-orbs] [data-ring-seg="${B.id}"]`, "opacity");
  check("2: the dimming is drawn (the ring's pieces are faint)", Number(seg) > 0 && Number(seg) < 0.3, String(seg));

  await flip(page, "need");
  check("3: red on again: its pane and ring are back", ids(await panesOf(page)) === ids(PANES) && (await ringsOf(page)).every((r) => r.fade === 1));
  await flip(page, "work");
  check("3: blue off hides the working chat", ids(await panesOf(page)) === ids([B, C]), ids(await panesOf(page)));
  await flip(page, "done");
  check("3: green off dims the finished chat's ring", (await ringsOf(page)).find((r) => r.id === D.id)?.fade < 0.3);
  await flip(page, "need");
  rings = await ringsOf(page);
  check("3: all three off: only the parked (grey) chat shows", ids(await panesOf(page)) === C.id && rings.find((r) => r.id === C.id)?.fade === 1, ids(await panesOf(page)));

  await page.reload();
  await show();
  await page.waitForTimeout(800);
  check("4: after a reload all three are on, every pane back", (await pressed()).join() === "true,true,true" && ids(await panesOf(page)) === ids(PANES), (await pressed()).join());
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("the run finished", false, String(e?.message ?? e).split("\n")[0]); } finally { await browser.close(); }
process.exit(done());
