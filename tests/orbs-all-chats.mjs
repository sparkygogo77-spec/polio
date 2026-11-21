#!/usr/bin/env node
/**
 * 🟢 ORBS (J, 20 Nov 2026: "my green orbs or chats in the coordinator that arent archived yet dont show up
 * accordingly on the ring orb"). Every chat in a coordinator's list that is not archived or hidden is a ring on its
 * live coordinator's sun, in its state's colour; archived and hidden ones stay off. Three causes, each in the feed J's
 * PC wrote on 20 Nov:
 *
 *   1. a state in full words ("working") dropped the chat, so coordinator 19 was not read, and its board showed a
 *      retired coordinator's sun;
 *   2. a row with no `id` (POLISH2, needs you) was dropped;
 *   3. a finished chat (green) not yet archived had no ring.
 *
 * Also: a retired coordinator's leftover chats stand under the live coordinator, never under a retired sun.
 * The board's own steps, as the Agents manager runs them: readFeed → columnsOf → off the nucleus → workingChats.
 *
 *   node tests/orbs-all-chats.mjs
 *
 * Covers: src/features/agents/lanes.ts, src/features/agents/manager.ts, src/features/agents/AgentsManager.tsx
 */
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, code, state, extra = {}) => ({ id: uid(k), name: code, code, lane: code.toLowerCase(), state, kind: "lane", lastSeen: ago(k), ...extra });

const C18 = row(18, "C18", "done", { name: "Coordinator 18", kind: "coordinator", hidden: true });
const C19 = row(19, "C19", "working", { name: "Coordinator 19", kind: "coordinator", runBy: C18.id });
const NEED = row(31, "TASTE", "need", { runBy: C18.id });
const WORK = row(32, "TRYIT", "working", { runBy: C19.id });
const PARK = row(33, "ZIP", "parked", { runBy: C19.id });
const DONE = row(34, "LASSO", "done", { runBy: C19.id });
const MERGE = row(35, "SUNMERGE", "merge", { runBy: C19.id });
const { id: _drop, ...NOID } = row(36, "POLISH2", "need", { runBy: "C15" });
const ARCH = row(37, "OLDONE", "park", { runBy: C19.id, archived: true });
const HID = row(38, "HIDDEN", "work", { runBy: C19.id, hidden: true });
const FEED = { decisions: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C18, C19, NEED, WORK, PARK, DONE, MERGE, NOID, ARCH, HID] }] };
const SHOWN = ["TASTE", "TRYIT", "ZIP", "LASSO", "SUNMERGE", "POLISH2"];

try {
  const L = await import("../src/features/agents/lanes.ts");
  const M = await import("../src/features/agents/manager.ts");
  const feed = L.readFeed(FEED);
  const codes = feed.coordinators[0].chats.map((x) => x.code);
  check("1: a state in words is read (C19 \"working\", ZIP \"parked\")", codes.includes("C19") && codes.includes("ZIP") && feed.coordinators[0].chats.find((x) => x.code === "C19")?.state === "work", codes.join());
  check("2: a row with no id is read, with an id of its own", !!feed.coordinators[0].chats.find((x) => x.code === "POLISH2")?.id, codes.join());

  const cols = M.columnsOf(feed);
  check("the live coordinator is C19, the only sun (C18 retired)", cols.length === 1 && cols[0].coord?.code === "C19", cols.map((c) => c.coord?.code).join());
  const away = new Set(M.nucleusChats(feed, Date.now()).map((x) => x.id));
  const rings = cols.map((c) => ({ id: c.id, name: c.name, retired: false, chats: [...c.panes, ...c.foot].filter((x) => !away.has(x.id)) }));
  const on = rings.flatMap((r) => L.workingChats(r));
  const onCodes = on.map((x) => x.code);
  for (const code of SHOWN) check(`3: ${code} has a ring`, onCodes.includes(code), onCodes.join());
  check("archived and hidden chats have none", !onCodes.includes("OLDONE") && !onCodes.includes("HIDDEN"), onCodes.join());
  check("C18's leftover (TASTE) and C15's (POLISH2) stand under C19", L.workingChats(rings[0]).some((x) => x.code === "TASTE") && L.workingChats(rings[0]).some((x) => x.code === "POLISH2"));
  const colour = Object.fromEntries(on.map((x) => [x.code, L.STATE_COLOUR[x.state]]));
  check("each ring is in its state's colour (red needs you, blue working, grey parked, green done)",
    colour.TASTE === L.STATE_COLOUR.need && colour.TRYIT === L.STATE_COLOUR.work && colour.ZIP === L.STATE_COLOUR.park && colour.LASSO === L.STATE_COLOUR.done, JSON.stringify(colour));
  const work = L.workOf(feed, on.find((x) => x.code === "LASSO"));
  check("a finished chat's own planet glows as done", work[0]?.state === "done", JSON.stringify(work[0]));
} catch (e) { check("loads", false, String(e?.stack ?? e).split("\n").slice(0, 3).join(" | ")); }

const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
