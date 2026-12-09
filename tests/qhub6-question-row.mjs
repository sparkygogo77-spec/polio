// 💬 QHUB6 (29 Nov): the question row (one chip per asking chat, in its colour), the differences glow, Iterations 3/6/9
// with a cost, one cube per chat pane, and the files' takes by round. No server: the pure parts run straight from
// src/features/agents/askRow.ts (Node 24 strips the types); the wiring is checked in the source.
// Run: node tests/qhub6-question-row.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { withParts } from "./stagesplit-src.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = (p) => fs.readFileSync(path.join(root, p), "utf8");
const R = await import(pathToFileURL(path.join(root, "src/features/agents/askRow.ts")).href);
let fails = 0;
const check = (name, ok, more = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : ` ${more}`}`); if (!ok) fails++; };

// 1. Chips: one per chat, in order, its questions in order; a press cycles that chat's own questions.
const chat = (id, code, emoji) => ({ id, code, name: code, emoji });
const list = [
  { id: "q1", who: "MOON3", chat: chat("c1", "MOON3", "🌙") },
  { id: "q2", who: "SPIDER", chat: chat("c2", "SPIDER", "🕷") },
  { id: "q3", who: "MOON3", chat: chat("c1", "MOON3", "🌙") },
];
const chips = R.askChips(list, (id) => (id === "c1" ? "#ffcc00" : "#00ccff"));
check("one chip per asking chat", chips.length === 2 && chips[0].code === "MOON3" && chips[0].ids.join() === "q1,q3" && chips[1].ids.join() === "q2", JSON.stringify(chips));
check("chip carries the chat's colour and icon", chips[0].tone === "#ffcc00" && chips[0].icon === "🌙" && chips[1].tone === "#00ccff");
check("a press opens the chat's first question", R.nextAskId(chips[1], "q1") === "q2");
check("pressed again it steps to that chat's next", R.nextAskId(chips[0], "q1") === "q3" && R.nextAskId(chips[0], "q3") === "q1");
check("the bar's colour is the shown question's chat", R.chipOf(chips, "q3")?.tone === "#ffcc00" && R.chipOf(chips, null) === null);

// 2. Differences: the chat's own `diff` wins; else the phrases no other option has.
check("readDiff takes a string, a list, and boxes", R.readDiff("legs tuck").length === 1 && R.readDiff(["a", { says: "b", box: [0.1, 0.2, 0.3, 0.4] }])[1].box?.[2] === 0.3 && R.readDiff({ says: "x", box: [0, 0, 2, 1] }).box === undefined && R.readDiff(42).length === 0);
const opts = [
  { key: "p1", desc: "Quick flip, knee bend, lands in 14 s" },
  { key: "p2", desc: "Slow drift, knee bend, lands in 14 s" },
  { key: "p3", desc: "anything", diff: [{ says: "Arms out" }] },
];
const d1 = R.diffOf(opts, "p1").map((d) => d.says);
check("diff from the words: only what the others lack", d1.includes("Quick flip") && !d1.includes("knee bend"), JSON.stringify(d1));
check("the option's own diff wins", R.diffOf(opts, "p3")[0]?.says === "Arms out");
check("one option alone has no difference", R.diffOf([opts[0]], "p1").length === 0);

// 3. Iterations: off, 3, 6, 9, each with an estimated cost.
check("iteration steps are 0/3/6/9", R.ITER_STEPS.join() === "0,3,6,9" && R.nextIter(9) === 0 && R.nextIter(0) === 3);
check("cost per choice", R.iterCost(3) === "≈120k tokens" && R.iterCost(9) === "≈360k tokens" && R.iterCost(0) === "");
const store = src("src/features/markup/store.ts");
check("the Iterations store is 3/6/9", /ITERATIONS: Iterations\[\] = \[0, 3, 6, 9\]/.test(store));
const pick = src("src/features/agents/panel/IterPick.tsx"), mv = src("src/features/agents/panel/MessageVoid.tsx");
check("a press on Iterations offers 3, 6 or 9 with the cost", /data-void-iter-step=\{n\}/.test(pick) && /iterCost\(n\)/.test(pick) && /<IterPick /.test(mv) && !/1, 3 or 5/.test(mv));

// 4. Files by round: by chat, newest round first; the round in view.
const rounds = [
  { id: "moon-2", lane: "moon3", title: "Round 2: landings", at: "2026-11-29T10:00:00Z", options: [{ key: "a", label: "A", model: "moon_r2_a", glb: "x.glb" }] },
  { id: "moon-3", lane: "moon3", title: "🌙 Round 3: polished", at: "2026-11-29T17:16:00Z", options: [{ key: "P1", label: "P1", model: "moon_r3_p1" }] },
  { id: "spider-1", lane: "spider", title: "Spider", at: "2026-11-29T12:00:00Z", options: [{ key: "a", label: "A" }] },
];
const g = R.roundsByChat(rounds, (lane) => (lane === "moon3" ? { code: "MOON3", icon: "🌙", tone: "#fc0" } : null));
check("chats with the newest round first", g[0].code === "MOON3" && g[1].code === "SPIDER", JSON.stringify(g.map((x) => x.code)));
check("rounds newest first, numbered from the title", g[0].rounds.map((r) => r.n).join() === "3,2" && R.roundNo({ id: "spider-1", title: "Spider" }) === 1);
check("the round in view: the question shown, else a take on the board", R.roundInView(g, "moon-2", []) === "moon-2" && R.roundInView(g, null, ["moon_r3_p1.glb"]) === "moon-3" && R.roundInView(g, null, []) === null);

// 5. Wiring.
const am = src("src/features/agents/AgentsManager.tsx"), fm = withParts(new URL("../", import.meta.url), "src/features/models/float/FloatModels.tsx"), rs = src("src/features/agents/RoundSwap.tsx"), fp = src("src/features/agents/coordpanel/files/FilesPanel.tsx");
check("the model bar has the question row, coloured by the shown chat", /<QuestionRow /.test(fm) && /askTone \?\?/.test(fm) && /<TakeDiff name=\{name\}/.test(src("src/features/hub/BehaviourPane.tsx")));
check("the big view's console has the row and the glowing difference", /<QuestionRow /.test(rs) && /<DiffNote /.test(rs) && /DiffBoxes/.test(rs));
check("the panel publishes the chips and answers a press", /setAskChips\(askChips\(askedAll/.test(am) && /askWant\?\.n/.test(am) && /setRoundFiles\(roundsByChat/.test(am));
check("one cube per pane: none in the info line", !/feeds\.pictures \? <CubeButton/.test(am) && /<CubeButton count=\{cube\} checks=\{checks\}/.test(am));
check("the files open on the takes by round", /<RoundFiles /.test(fp));

// 6. Part 2 (J, 19:18/19:19): options' words from gives; a round's model takes reach its question; a press on a question
// with takes opens them in the model view; a question with no slide opens its page; every card has its own-words line.
const L = await import(pathToFileURL(path.join(root, 'src/features/agents/lanes.ts')).href);
const ds = L.readDecisions([{ id: 'pop', question: 'How quick?', options: [{ key: 'A', label: 'Slow', gives: 'a gentle turn' }, { key: 'B', label: 'Fast', why: 'snappy' }] }, { id: 'flips', question: 'Which flip?', options: [{ key: 'F1', label: 'One' }] }]);
check('an option says what it gives (gives or why)', ds[0].options[0].desc === 'a gentle turn' && ds[0].options[1].desc === 'snappy', JSON.stringify(ds[0].options));
const wr = L.withRoundPictures(ds, [{ id: 'flips', lane: 'w', title: 'R6', options: [{ key: 'F1', label: 'One', picture: 'a.png', glb: 'C:/Users/Josh/Documents/LanternLive/m/f1.glb', model: 'f1' }], pick: '', chosen: '', sets: [] }]);
check("a question takes its round's model take", wr[1].options[0].glb?.endsWith('f1.glb') && wr[1].options[0].model === 'f1', JSON.stringify(wr[1].options));
const qc = src('src/features/agents/coordpanel/QuestionInChat.tsx');
check('every card has Or type your answer (a round too)', qc.includes('data-chat-question-own={s.kind}') && qc.includes('answerOwn') && !qc.includes('{s.kind === "question" ? (\n          <form data-chat-question-own'));
const am2 = src('src/features/agents/AgentsManager.tsx');
check('a question with takes opens in the model view; hover swaps to one', am2.includes('const said = o ? openTake(o) : openAllTakes(opts);') && am2.includes('showWordQuestion(list[at], key)'));

// 7. Part 3 (J, 19:50): sort by recency or by chat; the stack has no Open or Delete; a live model only in the box in use.
const ss = [{ id: 'x', at: 5, code: 'WEB' }, { id: 'y', at: 9, code: 'MOON' }, { id: 'z', at: 1, code: 'MOON' }];
check('sort newest first', R.sortAsks(ss, 'recent').map((x) => x.id).join() === 'y,x,z');
check('sort by chat, each chat newest first', R.sortAsks(ss, 'chat').map((x) => x.id).join() === 'y,z,x');
const qs = src('src/features/agents/panel/QuestionStack.tsx');
/* 🔠 QBOARD (1 Dec, claude/qboard): the live model left the box; each option is a line with one thumbnail. */
check('no live model in the box, one thumbnail per option', !qs.includes('LiveTake') && qs.includes('data-qbox-thumb={x.key}'));
check('no Open or Delete button in the stack', !/DeleteButton|Open ▸/.test(qs));

// 8. Part 5: a press is followed once (never on a feed re-read); a Tweak reads as an answer naming the option.
check('a wanted option is followed once per press', R.followWant({ id: 's', n: 2 }, 's', 1) && !R.followWant({ id: 's', n: 2 }, 's', 2) && !R.followWant({ id: 't', n: 3 }, 's', 1) && !R.followWant(null, 's', 1));
check('a Tweak answer names the option', R.tweakAnswer('c', 'Look C', ' warmer ') === 'Tweak C (Look C): warmer' && R.tweakAnswer('P1', 'p1', 'x') === 'Tweak P1: x' && R.tweakAnswer('', '', 'y') === 'Tweak: y');

console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);
