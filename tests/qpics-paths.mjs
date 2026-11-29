#!/usr/bin/env node
/**
 * Question pictures from the Pleo root (Coordinator 51, 29 Nov 2026: J saw "Picture not found" on every option of
 * question panepolish-1). Chats write a question option's picture as "handovers/open/<lane>/x.png" (the path from
 * the Pleo folder); the Helper serves files from under handovers/, so the Builder must ask for "open/<lane>/x.png".
 * Rounds and checks already went through `underHandovers`; questions kept the path as written (404).
 *
 *   node tests/qpics-paths.mjs
 *
 * Covers: src/features/agents/lanes.ts (readDecisions)
 */
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const { readDecisions, readRounds, pictureUrl } = await import("../src/features/agents/lanes.ts");
const q = (options, extra = {}) => readDecisions([{ id: "q", question: "Which?", options, ...extra }])[0];

const rootWay = q([{ key: "A", label: "A", picture: "handovers/open/panepolish/round-1/pane-p2.png" }, { key: "B", label: "B", picture: "open/panepolish/round-1/pane-p4.png" }]);
check("a picture written from the Pleo root is read from under handovers/", rootWay?.options[0]?.picture === "open/panepolish/round-1/pane-p2.png", rootWay?.options[0]?.picture);
check("a picture already under handovers/ is kept as it is", rootWay?.options[1]?.picture === "open/panepolish/round-1/pane-p4.png", rootWay?.options[1]?.picture);
check("the Helper URL is /lanes/file/open/…, never /lanes/file/handovers/…", pictureUrl("http://127.0.0.1:47821/lanes/file", rootWay?.options[0]?.picture ?? "") === "http://127.0.0.1:47821/lanes/file/open/panepolish/round-1/pane-p2.png");

const area = q([{ key: "A", label: "A" }], { area: "handovers/open/x/area.png" });
check("the question's own area picture is read the same way", area?.area === "open/x/area.png", area?.area);

const round = readRounds([{ id: "r", lane: "x", title: "t", options: [{ key: "a", label: "a", picture: "handovers/open/x/a.png" }] }])[0];
check("a question and a round with the same picture ask for the same file", round?.options[0]?.picture === q([{ key: "a", label: "a", picture: "handovers/open/x/a.png" }])?.options[0]?.picture, `${round?.options[0]?.picture}`);

const bad = q([{ key: "A", label: "A", picture: "handovers/../secret.png" }, { key: "B", label: "B", picture: "C:/x.png" }, { key: "C", label: "C", picture: "/etc/x.png" }]);
check("a path that leaves the folder is still refused", bad?.options.every((o) => o.picture === ""), JSON.stringify(bad?.options.map((o) => o.picture)));

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
