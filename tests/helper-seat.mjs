/**
 * 🪑 SEAT (J, 28 Nov, coordinator 35): the Helper's feed keeps a coordinator row's `seat`, so the Builder makes the green
 * seat current. Without it (helper/server/lanes.ts CHAT_KEYS had "colour" but not "seat") columnsOf made the highest
 * number (C35) current and every chat run by a retired coordinator landed in C35's column instead of green C34's.
 *
 * No browser: forBuilder over a lanes.json shape with C34 (seat green), C35 (seat blue) and a chat run by retired C30;
 * the Builder's readFeed + columnsOf then make C34 current and put the C30 chat in C34's column.
 * Red on base: seat dropped, C35 current, the chat in C35's column.
 *
 *   node tests/helper-seat.mjs
 * Covers: helper/server/lanes.ts (CHAT_KEYS), src/features/agents/manager.ts (columnsOf)
 */
const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const H = await import("../helper/server/lanes.ts");
const L = await import("../src/features/agents/lanes.ts");
const M = await import("../src/features/agents/manager.ts");

const at = "2026-11-28T02:00:00Z";
const coord = (id, n, seat, state = "work") => ({ id, name: `Coordinator ${n}`, code: `C${n}`, kind: "coordinator", state, seat, sentAt: at, lastSeen: at, note: "" });
const raw = { updated: at, decisions: 0, coordinators: [{ id: "all", name: "Coordinators", chats: [
  coord("local_c30", 30, undefined, "done"),
  coord("local_c34", 34, "green"),
  coord("local_c35", 35, "blue"),
  { id: "local_info", name: "INFOLINE", code: "INFOLINE", emoji: "📊", kind: "lane", runBy: "local_c30", state: "work", sentAt: at, lastSeen: at, note: "" },
] }] };

const sent = H.forBuilder(raw);
const rows = sent.coordinators[0].chats;
check("the Helper keeps seat green on C34", rows.find((x) => x.id === "local_c34")?.seat === "green", JSON.stringify(rows.find((x) => x.id === "local_c34")));
check("and seat blue on C35", rows.find((x) => x.id === "local_c35")?.seat === "blue");

const feed = L.readFeed(sent);
const cols = M.columnsOf(feed);
const current = cols.find((c) => c.current);
check("the Builder makes the green seat (C34) current", current?.id === "local_c34", current?.id);
const home = cols.find((c) => c.panes.some((x) => x.id === "local_info"));
check("a chat of retired C30 lands in green C34's column", home?.id === "local_c34", home?.id);

const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
