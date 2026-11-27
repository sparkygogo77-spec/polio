#!/usr/bin/env node
/**
 * ⏹️ AUTOEND part 2 (J, 26 Nov: "Lets make sure chats are loyal to the being blue only while theyre working").
 *
 * Blue means a chat called a tool in the last two minutes, nothing else. A local lane chat (one whose tools beat,
 * `agents/hooks/heartbeat.mjs`) whose row still says "work" but has no fresh beat draws in the resting colour, not
 * blue; so does a "need" chat whose questions are all answered. A cloud chat never beats, so it keeps the feed's
 * word. Red (waits on J) and green (done) are unchanged.
 *
 *   node tests/blue-only-working.mjs
 */
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const L = await import("../src/features/agents/lanes.ts");
let RV = null;
try { RV = await import("../src/features/agents/ringView.ts"); } catch { /* checked below */ }

const NOW = 1_800_000_000_000;
const lane = (id, lane, state, extra = {}) => ({ id, name: lane.toUpperCase(), lane, code: lane.toUpperCase(), kind: "lane", state, lastSeen: new Date(NOW - 30 * 60_000).toISOString(), ...extra });
const RAW = {
  coordinators: [{ id: "c31", name: "Coordinator 31", chats: [
    { id: "local_c0000000-0000-4000-8000-000000000031", name: "Coordinator 31", kind: "coordinator", lane: "coordinator", code: "C31", state: "work" },
    lane("local_a0000000-0000-4000-8000-000000000001", "fresh", "work"),
    lane("local_a0000000-0000-4000-8000-000000000002", "stale", "work"),
    lane("local_a0000000-0000-4000-8000-000000000003", "nobeat", "work"),
    lane("session_01cloudlane", "cloud", "work"),
    lane("local_a0000000-0000-4000-8000-000000000005", "answered", "need"),
    lane("local_a0000000-0000-4000-8000-000000000006", "answeredbeat", "need"),
    lane("local_a0000000-0000-4000-8000-000000000007", "asks", "need"),
    lane("local_a0000000-0000-4000-8000-000000000008", "finished", "done"),
    lane("pending:STARTING", "starting", "work"),
  ] }],
  decisions: [
    { id: "q1", about: "answered", question: "Which?", options: [{ key: "a", label: "A" }], answer: "a" },
    { id: "q2", about: "answeredbeat", question: "Which?", options: [{ key: "a", label: "A" }], answer: "a" },
    { id: "q3", about: "asks", question: "Which?", options: [{ key: "a", label: "A" }], answer: "" },
  ],
};
const BEATS = [
  { session: "8f00-cli-session", name: "fresh", at: NOW - 30_000 },
  { session: "9f00-cli-session", name: "stale", at: NOW - L.BEAT_MS - 60_000 },
  { session: "af00-cli-session", name: "answeredbeat", at: NOW - 5_000 },
];
const feed = L.withBeats(L.readFeed(RAW), BEATS, NOW);
const chats = feed.coordinators.flatMap((c) => c.chats);
const st = (laneName) => chats.find((x) => x.lane === laneName)?.state;
const BLUE = L.STATE_COLOUR.work, RED = L.STATE_COLOUR.need, GREEN = L.STATE_COLOUR.done;
const resting = (s) => !!s && s !== "work" && s !== "need" && s !== "done" && ![BLUE, RED, GREEN].includes(L.STATE_COLOUR[s]);

check("a local chat with a beat in the last two minutes is blue", st("fresh") === "work", st("fresh"));
check("a local chat whose last beat is older than two minutes is not blue: the resting colour", resting(st("stale")), `${st("stale")} ${L.STATE_COLOUR[st("stale")]}`);
check("a local chat marked working with no beat at all is not blue: the resting colour", resting(st("nobeat")), st("nobeat"));
check("a local chat being started (pending) with no beat yet rests too", resting(st("starting")), st("starting"));
check("a cloud chat never beats, so it keeps the feed's word (blue)", st("cloud") === "work", st("cloud"));
check("a chat whose questions are all answered is not blue without a beat", resting(st("answered")), st("answered"));
check("…and is blue with one", st("answeredbeat") === "work", st("answeredbeat"));
check("red (waits on J) is unchanged", st("asks") === "need", st("asks"));
check("green (done) is unchanged", st("finished") === "done", st("finished"));
check("a coordinator's row keeps the feed's word (its beat does not name it yet)", st("coordinator") === "work", st("coordinator"));
check("with no beats read at all (a reader that has none) nothing is changed", (() => { try { return L.withBeats(L.readFeed(RAW), undefined, NOW).coordinators[0].chats.find((x) => x.lane === "nobeat").state === "work"; } catch { return false; } })());
check("with the beats read but none fresh, the idle local chats still rest", resting(L.withBeats(L.readFeed(RAW), [], NOW).coordinators[0].chats.find((x) => x.lane === "nobeat").state));
const restState = st("nobeat");
check("the resting colour has a word and a ring colour of its own", !!L.STATE_WORD[restState] && L.STATE_WORD[restState] !== L.STATE_WORD.work && Array.isArray(L.STATE_RGB[restState]), `${L.STATE_WORD[restState]} ${L.STATE_RGB[restState]}`);
const coordOf = (...xs) => ({ id: "c", name: "c", retired: false, chats: xs.map((state, i) => ({ id: `x${i}`, state, hidden: false, archived: false })) });
check("a ring of resting chats is the resting colour, not blue; a working chat still makes it blue; red still wins", L.ringState(coordOf(restState, "done")) === restState && L.ringState(coordOf(restState, "work")) === "work" && L.ringState(coordOf(restState, "need")) === "need", L.ringState(coordOf(restState, "done")));
check("a board with only resting chats is still (nothing moves by itself)", L.boardBusy([coordOf(restState, "done")]) === false && L.boardBusy([coordOf("work")]) === true);
check("a resting chat is never quiet-for-zero like a working one (its ring may drift in)", L.quietHours({ state: restState, sentAt: NOW - 8 * 3600_000, lastSeen: "" }, [], NOW) > 7);
check("the ring filter always shows a resting chat (it has no toggle, like grey)", !!RV && RV.colourOn(restState, { work: false, need: false, done: false }) === true);

const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
