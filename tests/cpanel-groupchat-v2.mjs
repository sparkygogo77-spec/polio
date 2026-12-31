// Covers: src/features/agents/coordpanel/groupChatModel.ts, src/features/agents/coordpanel/swarmStackModel.ts, src/features/agents/coordpanel/UnifiedGroupDeck.tsx, src/features/agents/running/running.ts, src/features/agents/running/RunningOnPc.tsx, src/features/agents/coordpanel/CoordGroupChat.tsx, src/features/agents/taskline/GroupChat.tsx, src/features/agents/cpages/AllInOneCoordPanel.tsx
// node --import ./tests/lib/ts-resolve.mjs tests/cpanel-groupchat-v2.mjs   (also runs plain: it registers the resolver itself)
// 💬 CPANELCHAT v2 (J, 21 Dec 2026): model bubble colours J can swap, effort badge, prompt/return details, Opus first-class,
// shipped-work thumbnail → open + 2.2 s edge trace, Code/Doc tabs, reply threads, and the feed scrolling to its last question.
import * as termsPlain from "./lib/terms-plain.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "./lib/ts-resolve.mjs";

const g = await import("../src/features/agents/coordpanel/groupChatModel.ts");
let passed = 0;
const ok = (name, fn) => { fn(); passed++; console.log("  ✓ " + name); };
const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m }; };
const at = (min) => new Date(Date.UTC(2026, 11, 21, 10, min)).toISOString();

console.log("groupChatModel");
ok("model keys: neon, opus, astra, helium, fable, dot each resolve, Opus first-class", () => {
  assert.equal(g.modelKeyOf({ fromId: "opus" }), "opus");
  assert.equal(g.modelKeyOf({ fromId: "x", model: "Opus 5.5" }), "opus");
  assert.equal(g.modelKeyOf({ fromId: "c98", model: "claude-opus-5-5" }), "opus");
  assert.equal(g.modelKeyOf({ fromId: "antigravity-neon-1" }), "neon");
  assert.equal(g.modelKeyOf({ fromId: "neon:alpha" }), "astra", "Neon-dispatched workers are Astra's");
  assert.equal(g.modelKeyOf({ fromId: "c96", model: "gpt-6.3-astra" }), "astra");
  assert.equal(g.modelKeyOf({ fromId: "helium" }), "helium");
  assert.equal(g.modelKeyOf({ fromId: "c97" }), "fable");
  assert.equal(g.modelKeyOf({ fromId: "dot" }), "dot");
  assert.equal(g.modelKeyOf({ fromId: "j" }), "j");
  assert.equal(g.modelKeyOf({ fromId: "mystery" }), "other");
  assert.equal(g.modelKeyOf({ fromId: "c99" }, { id: "c99", model: "Fable 5.2" }), "fable", "profile model wins over id");
  const colors = new Set(["neon", "opus", "astra", "helium", "fable", "dot"].map((k) => g.MODEL_INFO[k].color));
  assert.equal(colors.size, 6, "six distinct default accents");
});

ok("bubble colours: swap, persist, reject junk, reset to default", () => {
  const s = memory();
  let map = g.loadBubbleColors(s);
  assert.deepEqual(map, {});
  map = g.saveBubbleColor(s, map, "opus", "#FF0000");
  assert.equal(g.bubbleColorFor("opus", map), "#ff0000");
  assert.equal(g.loadBubbleColors(s).opus, "#ff0000", "kept in localStorage");
  assert.ok(s.getItem(g.COLOR_KEY).includes("opus"));
  map = g.saveBubbleColor(s, map, "neon", "red");
  assert.equal(g.bubbleColorFor("neon", map), g.MODEL_INFO.neon.color, "non-hex ignored");
  s.setItem(g.COLOR_KEY, JSON.stringify({ astra: "#123456", bogus: "#000000", fable: "nope" }));
  assert.deepEqual(g.loadBubbleColors(s), { astra: "#123456" });
  map = g.saveBubbleColor(s, { opus: "#ff0000" }, "opus", null);
  assert.equal(g.bubbleColorFor("opus", map), g.MODEL_INFO.opus.color);
  s.setItem(g.COLOR_KEY, "{broken");
  assert.deepEqual(g.loadBubbleColors(s), {});
  const look = g.bubbleStyle("#ff8a4c");
  assert.ok(look.background.startsWith("#ff8a4c") && look.border.includes("#ff8a4c"));
});

ok("effort badge: low / med / high / xhigh from fields, stats or words", () => {
  assert.equal(g.effortOf({ text: "", effort: "medium" }), "med");
  assert.equal(g.effortOf({ text: "", stats: { effort: "HIGH" } }), "high");
  assert.equal(g.effortOf({ text: "Running with effort: xhigh" }), "xhigh");
  assert.equal(g.effortOf({ text: "Done [low] quick pass" }), "low");
  assert.equal(g.effortOf({ text: "", effort: "max" }), "xhigh");
  assert.equal(g.effortOf({ text: "nothing here" }), null);
  for (const e of ["low", "med", "high", "xhigh"]) assert.ok(g.EFFORT_INFO[e].label && g.EFFORT_INFO[e].bars > 0);
});

const byId = new Map([
  ["neon", { id: "neon", name: "Neon", model: "Gemini Neon" }],
  ["c96", { id: "c96", name: "Astra", model: "gpt-6.3-astra" }],
  ["opus", { id: "opus", name: "Opus", model: "Opus 5.5" }],
]);
ok("prompt / return details replace a bare 'Neon → Astra'", () => {
  const prompt = { id: "p1", at: at(0), fromId: "neon", to: "opus", text: "Brief WAVE21_CPANEL_CHAT: colours + threads", effort: "high", tokens: 1200 };
  const d = g.promptDetail(prompt, byId);
  assert.equal(d.direction, "prompt");
  assert.equal(d.task, "WAVE21_CPANEL_CHAT");
  const line = g.detailLine(d);
  assert.match(line, /Neon ⇢ prompted Opus/);
  assert.match(line, /WAVE21_CPANEL_CHAT/);
  assert.match(line, /1k tok/);
  const ret = { id: "r1", at: at(1), fromId: "opus", to: "neon", model: "Opus 5.5", replyTo: "p1",
    text: "Done: group chat v2 shipped. Tests green.", stats: { status: "done", added: 420, removed: 30, files: 4 }, task: "WAVE21", tokens: 48000 };
  const r = g.promptDetail(ret, byId);
  assert.equal(r.direction, "return");
  assert.equal(r.summary, "Done: group chat v2 shipped.");
  assert.match(g.detailLine(r), /Opus ⇠ returned to Neon · WAVE21 · 48k tok · \+420 −30 · 4 files/);
  assert.equal(g.directionOf({ id: "s", at: at(2), fromId: "c96", text: "Reading files" }), "status");
  assert.equal(g.directionOf({ id: "j", at: at(2), fromId: "j", text: "hi" }), "note");
  assert.equal(g.tokensOf({ text: "used 2.5k tokens" }), 2500);
});

ok("shipped thumbnail: detects finished work and where it lives", () => {
  const usage = { id: "u", at: at(3), fromId: "opus", text: "Shipped the usage graph fix: Opus now logged", stats: { status: "shipped" } };
  assert.ok(g.isShipped(usage));
  assert.ok(!g.isShipped({ id: "w", at: at(3), fromId: "opus", text: "Working on graph" }));
  assert.ok(!g.isShipped({ id: "j", at: at(3), fromId: "j", text: "shipped?" }), "J's own notes never get a thumbnail");
  assert.equal(g.previewTargetOf(usage).panel, "usage");
  assert.equal(g.previewTargetOf({ id: "s", at: at(3), fromId: "c96", text: "Done: sandbox round for the M16" }).panel, "sandbox");
  assert.equal(g.previewTargetOf({ id: "r", at: at(3), fromId: "c96", text: "Done: rating drawer scale" }).panel, "rating");
  assert.equal(g.previewTargetOf({ id: "t", at: at(3), fromId: "c96", text: "x", target: { panel: "rating", selector: "#here" } }).selector, "#here");
  const x = g.previewExplain({ ...usage, code: [{ file: "src/a.tsx" }] }, byId);
  assert.equal(x.who, "Opus");
  assert.ok(x.where.includes("Usage"));
  assert.deepEqual(x.files, ["src/a.tsx"]);
});

ok("click-to-navigate: polio:highlight-target event, 2.2 s edge trace", () => {
  assert.equal(g.HIGHLIGHT_EVENT, "polio:highlight-target");
  assert.equal(g.HIGHLIGHT_MS, 2200);
  const d = g.highlightDetail({ id: "u", at: at(3), fromId: "opus", text: "Shipped usage graph" });
  assert.deepEqual({ panel: d.panel, ms: d.ms, from: d.from }, { panel: "usage", ms: 2200, from: "u" });
  assert.match(d.selector, /data-highlight-target=usage/);
  assert.match(g.HIGHLIGHT_CSS, /@keyframes polio-edge-trace/);
  assert.match(g.HIGHLIGHT_CSS, /2200ms/);
  assert.match(g.HIGHLIGHT_CSS, /prefers-reduced-motion/);
});

ok("code + doc tabs: entries from fields, refs and paths in the text", () => {
  const m = { id: "c", at: at(4), fromId: "opus", text: "Edited src/features/agents/coordpanel/CoordGroupChat.tsx and wrote handovers/open/BRIEF.md.",
    code: [{ file: "src/x.ts", added: 3, removed: 1, diff: "--- a\n+++ b\n@@ -1 +1 @@\n-old\n+new\n same" }],
    refs: [{ kind: "doc", id: "docs/DESIGN.md", label: "Design" }, { kind: "file", id: "tests/y.mjs", label: "y" }] };
  const code = g.codeEntriesOf(m).map((c) => c.file);
  assert.deepEqual(code, ["src/x.ts", "tests/y.mjs", "src/features/agents/coordpanel/CoordGroupChat.tsx"]);
  const docs = g.docEntriesOf(m);
  assert.deepEqual(docs.map((d) => d.folder + "/" + d.file), ["docs/DESIGN.md", "handovers/open/BRIEF.md"]);
  assert.equal(docs[0].title, "Design");
  assert.deepEqual(g.diffLines(m.code[0].diff).map((l) => l.kind), ["file", "file", "hunk", "del", "add", "same"]);
  assert.deepEqual(g.docEntriesOf({ id: "n", at: at(4), fromId: "x", text: "", doc: { file: "a.md", folder: "f", text: "hi" } }).map((d) => d.text), ["hi"]);
});

ok("reply threads: nested back-and-forth between two agents", () => {
  const msgs = [
    { id: "a", at: at(0), fromId: "neon", text: "Brief: fix scroll" },
    { id: "b", at: at(1), fromId: "opus", replyTo: "a", text: "Which panel?" },
    { id: "c", at: at(2), fromId: "neon", replyTo: "b", text: "All-in-one" },
    { id: "d", at: at(3), fromId: "opus", replyTo: "c", text: "Done" },
    { id: "e", at: at(4), fromId: "c96", text: "Status" },
    { id: "f", at: at(5), fromId: "j", replyTo: "missing", text: "orphan" },
    { id: "x", at: at(6), fromId: "j", replyTo: "y", text: "loop" },
    { id: "y", at: at(7), fromId: "j", replyTo: "x", text: "loop" },
  ];
  const roots = g.threadRoots(msgs);
  assert.equal(roots.get("d"), "a");
  assert.equal(roots.get("f"), "f", "broken chain is its own root");
  const threads = g.buildThreads(msgs);
  const t = threads.find((t) => t.root.id === "a");
  assert.deepEqual(t.replies.map((r) => r.id), ["b", "c", "d"]);
  assert.deepEqual(t.speakers, ["neon", "opus"]);
  assert.equal(t.backAndForth, true);
  assert.equal(threads.find((t) => t.root.id === "e").backAndForth, false);
  assert.ok(threads.length >= 3, "a reply loop does not hang");
  const body = g.threadReplyBody(msgs[0], "d", " keep going ", "opus");
  assert.deepEqual(body, { fromId: "j", to: "neon", replyTo: "d", text: "[Thread a] @opus keep going" });
  assert.equal(g.threadReplyBody(msgs[0], "d", "ok").text, "[Thread a] ok");
});

ok("filter pills: Neon, Opus, Astra always shown, others when they speak", () => {
  const pills = g.modelPills([{ id: "1", at: at(0), fromId: "c97", text: "" }, { id: "2", at: at(0), fromId: "neon", text: "" }]);
  assert.deepEqual(pills.slice(0, 3).map((p) => p.key), ["neon", "opus", "astra"]);
  assert.equal(pills.find((p) => p.key === "opus").count, 0);
  assert.equal(pills.find((p) => p.key === "fable").count, 1);
  assert.ok(!pills.some((p) => p.key === "j"));
});

ok("usage: Opus row logged even when the Helper has not reported it", () => {
  const rows = g.withPinnedProviders([{ id: "codex", name: "Codex / Astra", icon: "", colour: "#0f0", model: "gpt-6.3-astra", status: "", note: "",
    window5hPct: 10, weeklyPct: 20, resetsAt: null, tokens: 1, contextPct: null, activeCount: 0, totalChats: 1 }]);
  assert.deepEqual(rows.map((r) => r.id), ["codex", "neon", "opus"]);
  assert.equal(rows.find((r) => r.id === "opus").status, "not logged");
});

ok("scroll: bottom detection and padding", () => {
  assert.ok(g.atBottom({ scrollHeight: 1000, scrollTop: 600, clientHeight: 398 }));
  assert.ok(!g.atBottom({ scrollHeight: 1000, scrollTop: 500, clientHeight: 400 }));
  assert.ok(g.FEED_BOTTOM_PAD >= 20);
});

console.log("plain cards, @J and origins");
ok("a card drops the worker's echoed name, model and effort, and says what happened", () => {
  const p = g.plainSummary;
  assert.equal(p("BO2 Galil Iron Sights Polish v4 (Opus 5.6 low): The new Galil is built. The sights are fixed."), "The new Galil is built. The sights are fixed.");
  assert.equal(p("SPEC_GUNS_3D (warm, Opus 5.6 low): Modern Pistol (Opus 5.6 low): The pistol is built."), "The pistol is built.", "said twice, dropped twice");
  assert.equal(p("Opus 5.6 Low Player-Skin Dr. Doom Builder (Opus 5.6 low): The villain is built."), "The villain is built.");
  assert.equal(p("Fixed it. Then I ran a check (Opus 5.6 low): green."), "Fixed it. Then I ran a check: green.", "a real sentence is never taken for a header");
  assert.equal(p("Audit (Opus 5.6 low): ## Verdict: **PASS** for the zombie changes."), "PASS for the zombie changes.");
  assert.equal(p("Opus 5.6 Low · Triage Fix & Labels: Notes can no longer be hidden."), "Notes can no longer be hidden.");
  assert.equal(p("SUMMARY: **Zombies have a jaw.**"), "Zombies have a jaw.");
  assert.equal(p("Doom Powers (Opus 5.6 low): Exit null"), "Doom Powers: stopped before it sent a report.");
  assert.equal(p("Doom Powers (Opus 5.6 low): Exit 1"), "Doom Powers: stopped with an error (exit 1).");
  assert.equal(p("Exit null"), "Stopped before it sent a report.", "with no job name in front, the line still starts with a capital");
  assert.equal(p("JAR Build (Opus 5.6 low): Ignoring 1 permissions.allow entry from .claude/settings.json: this workspace has not been trusted."), "JAR Build: sent only a setup warning, no report.");
  assert.equal(p(""), "Status updated");
});
ok("a card drops headings, tables, code fences, paths and commit numbers", () => {
  const p = g.plainSummary;
  assert.equal(p("## C123 report\n\n| a | b |\n|--|--|\n~~~\ncode\n~~~\n- **Guard:** now one loop"), "Guard: now one loop");
  assert.equal(p("The helper is ready at `agents/neon/safe-remove.mjs:12`. It is committed as `77773ae4f`."), "The helper is ready at safe-remove.mjs. It is committed.");
  assert.equal(p('Wrote "C:/Users/Josh/Downloads/New folder/a b.md" and C:\\x\\New folder\\c.md today.'), "Wrote a b.md and c.md today.");
  assert.equal(p("Pushed live (d88e5c1c + 284b35da): grid fixed."), "Pushed live: grid fixed.");
  assert.equal(p("C126_W1_NM_REPAIR done, C122 is next at https://example.com/a/b.html."), "C126 nm repair done, C122 is next at https://example.com/a/b.html.");
  assert.equal(p("The .44 fires 1234567 rounds, AR/AK and /snd stay."), "The .44 fires 1234567 rounds, AR/AK and /snd stay.");
});
ok("a card never ends mid-word or on a hanging colon", () => {
  const p = g.plainSummary;
  const relay = "Safe Remover (Opus 5.6 low): The helper is ready and unlinks every shared folder first. " + "It was tried on four checkouts and each one came away clean. ".repeat(2) + "**Dry run:** it found all 4 links:";
  assert.equal(p(relay), "The helper is ready and unlinks every shared folder first. It was tried on four checkouts and each one came away clean.");
  const one = p("word ".repeat(60) + "hal");
  assert.ok(one.length <= 181 && one.endsWith("word…"), one);
  assert.equal(g.clipWords("alpha beta: gamma", 12), "alpha beta…");
  for (const t of ["a", ":", "**", "|", "@J", "((", "C126_W1", "- ", "(".repeat(5000), "@J & ".repeat(2000), "a/".repeat(5000), "a".repeat(20000)]) {
    const t0 = Date.now(); assert.equal(typeof p(t), "string"); assert.ok(Date.now() - t0 < 500, "slow on " + t.slice(0, 8));
  }
});
ok("the whole text stays readable whenever the card leaves some out", () => {
  const text = "The guard is fixed. " + "Another thing was looked at closely here. ".repeat(5);
  assert.equal(g.fullReportOf({ fromId: "opus", text }), text.trim());
  assert.equal(g.fullReportOf({ fromId: "opus", text: "x", fullReport: "## Verdict: kept" }), "## Verdict: kept");
});
ok("@J: found on its own, never in an address or a longer name", () => {
  for (const t of ["@J look", "ok @j.", "(@J)", "hi @J, pick", "@J's call", "@J — now"]) assert.ok(g.hasJMention(t), t);
  for (const t of ["me@j.com", "a@J", "@jo", "@J-bot", "@j.dev", "@J2", "J said", "@@j", ""]) assert.ok(!g.hasJMention(t), t);
  const m = (o) => g.mentionsJ({ fromId: "neon", text: "", ...o });
  assert.ok(m({ text: "@j pick one" }) && m({ summary: "@J" }) && m({ to: "j" }));
  assert.ok(!m({ to: "all", text: "done" }) && !m({ fromId: "j", text: "@J" }), "his own notes wait on nobody");
  assert.deepEqual(g.splitMentions("Hi @j, see me@j.com"), [{ text: "Hi ", mention: false }, { text: "@J", mention: true }, { text: ", see me@j.com", mention: false }]);
});
ok("@J survives the condensing: the roll call goes, the ask to J stays", () => {
  assert.equal(g.plainSummary("@J & C122 Lynx / C123 Mist — Neon Pulse (C126) sync (~50% ctx): All packages are back."), "@J All packages are back.");
  assert.equal(g.plainSummary("⚡ Neon Kite (C121) -> @J & C124 Nova: New rule is in."), "@J New rule is in.");
  assert.equal(g.plainSummary("@J & I agree: ship it."), "@J & I agree: ship it.");
  const late = g.plainSummary("Report (Opus 5.6 low): " + "The first part is finished and checked in full. ".repeat(6) + "@J pick A or B.");
  assert.match(late, /^The first part.*@J pick A or B\.$/);
});
ok("origins: refs, fields, or the note from J it answers", () => {
  const base = { id: "1", at: at(0), fromId: "opus", text: "t" };
  assert.deepEqual(g.originsOf(base), []);
  for (const kind of ["idea", "note", "request", "ask", "markup"]) assert.equal(g.originsOf({ ...base, refs: [{ kind, id: "9", label: "Jaw" }] })[0].label, "Jaw");
  assert.deepEqual(g.originsOf({ ...base, refs: [{ kind: "round", id: "r", label: "R" }] }), []);
  const [w] = g.originsOf({ ...base, originRequest: "make the chat make sense" });
  assert.deepEqual([w.quote, w.ref], ["make the chat make sense", null]);
  assert.deepEqual(g.originsOf({ ...base, ideaRef: "412" })[0].ref, { kind: "idea", id: "412", label: "412" });
  const both = g.originsOf({ ...base, originRequest: "jaw should hang", ideaRef: "412" });
  assert.equal(both.length, 1); assert.deepEqual([both[0].id, both[0].quote, both[0].label], ["412", "jaw should hang", "jaw should hang"]);
  const same = g.originsOf({ ...base, ideaRef: "9", refs: [{ kind: "idea", id: "9", label: "Jaw", quote: "hang it" }] });
  assert.equal(same.length, 1); assert.deepEqual([same[0].label, same[0].quote], ["Jaw", "hang it"]);
  const feed = [{ id: "n", at: at(0), fromId: "j", text: "fix the jaw" }, { id: "p", at: at(1), fromId: "neon", replyTo: "n", text: "Brief" }, { ...base, replyTo: "p" }];
  assert.equal(g.originsOf(feed[2], new Map(feed.map((x) => [x.id, x])))[0].quote, "fix the jaw");
  const loop = [{ ...base, id: "a", replyTo: "b" }, { ...base, id: "b", replyTo: "a" }];
  assert.deepEqual(g.originsOf(loop[0], new Map(loop.map((x) => [x.id, x]))), [], "a loop ends");
  for (const junk of [5, [], {}, null, true]) assert.doesNotThrow(() => g.originsOf({ ...base, ideaRef: junk, originRequest: junk }));
  const kept = g.normalizeMessages([{ id: "1", text: "t", originRequest: "a b", ideaRef: "4" }])[0];
  assert.deepEqual([kept.originRequest, kept.ideaRef], ["a b", "4"]);
});
ok("a link with only an id finds J's note by its number or its time, never by guess", () => {
  const ideas = [{ at: "2026-12-23T19:12:37.000Z", n: 412, words: "make it make sense", lane: "C120" }, { at: "x", words: "other" }];
  assert.equal(g.ideaWordsFor("412", ideas), "make it make sense");
  assert.equal(g.ideaWordsFor("idea-412", ideas), "make it make sense");
  assert.equal(g.ideaWordsFor("2026-12-23T19:12:37.000Z", ideas), "make it make sense");
  assert.equal(g.ideaWordsFor("C120", ideas), ""); assert.equal(g.ideaWordsFor("41", ideas), ""); assert.equal(g.ideaWordsFor("1", null), "");
});

console.log("wiring (source)");
const src = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const chat = src("src/features/agents/coordpanel/CoordGroupChat.tsx");
const panel = src("src/features/agents/cpages/AllInOneCoordPanel.tsx");
const task = src("src/features/agents/taskline/GroupChat.tsx");
ok("CoordGroupChat draws colours, effort, details, thumbnails, tabs, threads", () => {
  for (const needle of ["<ColorSwapper", "<EffortBadge", "detailLine(detail)", "<ShippedThumb", "openShipped", "<CodeTab", "<DocTab",
    "openDoc(", "<ThreadComposer", "buildThreads(", "data-model-pills", "data-thread-toggle", "HIGHLIGHT_EVENT", "OPEN_PANEL_EVENT"])
    assert.ok(chat.includes(needle), "missing " + needle);
  /* helpers Conversation.tsx imports stay exported */
  for (const name of ["usePollRows", "StatusLineBadges", "formatStatusLine", "LiveDock", "noteStyle", "FontPicker", "filterStatusEvents", "triggers"])
    assert.match(chat, new RegExp("export (const|function) " + name + "\\b"));
});
ok("the classic bubbles draw plain words, the @J pill, badge and filter, and the origin chip", () => {
  for (const needle of ["plainSummary(m.text)", "<MentionText", "<AtJBadge", "<AtJFilter", "<OriginChips", "atJRing(forJ)", "onlyJ={onlyJ}", "feed={messages}"]) assert.ok(chat.includes(needle), "missing " + needle);
  assert.ok(!/formatStatusLine\([^)]*\)\)?\.slice/.test(chat), "a quote is never cut mid-word");
});
ok("feed scrolls to the very bottom: min-h 0, flex 1, overflow auto, bottom padding", () => {
  const feed = chat.slice(chat.indexOf("data-gc-feed"), chat.indexOf("data-gc-feed") + 900);
  assert.match(feed, /flex: "1 1 0%", minHeight: 0/);
  assert.match(feed, /overflowY: "auto"/);
  assert.match(feed, /FEED_BOTTOM_PAD/);
  assert.match(chat, /data-gc-to-bottom/);
  assert.match(chat, /data-gc-questions/);
});
ok("All-in-One panel: agent view, definite resizable chat height, usage highlight + Opus row", () => {
  assert.match(panel, /<CoordGroupChat fill \/>/);
  assert.match(panel, /data-allinone-chatbox/);
  assert.match(panel, /resize: "vertical", overflow: "hidden"/);
  assert.match(panel, /data-highlight-target=\{HIGHLIGHT_OF\[id\]\}/);
  assert.match(panel, /quotas: "usage"/);
  assert.match(panel, /withPinnedProviders\(/);
  assert.match(panel, /useHighlightListener\(\)/);
  assert.match(panel, /paddingBottom: 40/);
});
ok("taskline GroupChat shares the model colours and the effort badge", () => {
  assert.match(task, /loadBubbleColors\(localStorage\)/);
  assert.match(task, /<Effort text=/);
  assert.match(task, /MODEL_INFO\.opus\.name/);
});

console.log("clean C-Panel: plain cards, finished work folded, narrow panels");
const R = await import("../src/features/agents/running/running.ts");
const S = await import("../src/features/agents/coordpanel/swarmStackModel.ts");
const NOISE = /\bOPUS_|\b[A-Za-z]:[\\/]|\b(?=[a-f]*\d)(?=\d*[a-f])[0-9a-f]{7,40}\b/;
ok("a card shows no commit, Windows path or OPUS_ code, and the drawer keeps them all", () => {
  for (const [raw, card] of [
    ["OPUS_B18_CPANEL_CLEAN: The cards are clean and committed as 6ce2806e0.", "The cards are clean and committed."],
    ["Both parts of `OPUS_M17_KINO_PROFILER` are done in commit 1234567.", "Both parts of kino profiler are done."],
    ["The one lane here, the block car (OPUS_M15_MC_BLOCKCAR), needs a fix.", "The one lane here, the block car, needs a fix."],
    ["Saved C:\\Program Files\\Git\\bin\\bash.exe and C:\\Users\\Josh\\Downloads\\New folder\\work-a\\notes.md today.", "Saved bash.exe and notes.md today."],
    ["Done and committed on opus-swarm/w17-mc-opus-m17-ground-lands-pmj6.", "Done and committed on its own branch."],
  ]) {
    assert.equal(g.plainSummary(raw), card);
    assert.ok(!NOISE.test(g.plainSummary(raw)));
    assert.equal(g.fullReportOf({ fromId: "opus", text: raw }), raw, "what the card leaves out is one press away");
  }
  assert.equal(g.fullReportOf({ fromId: "opus", text: "Done. See https://example.com" }), "", "nothing left out, no drawer");
  assert.equal(g.plainSummary("Verdict: FIX."), "Review asks for a fix.");
  assert.equal(g.plainSummary("Hit a problem: Ignoring 1 permissions.allow entry from .claude/settings.json: this workspace has not been trusted."), "Sent only a setup warning, no report.");
  const m = { id: "1", at: at(0), fromId: "opus", task: "OPUS_B18_CPANEL_CLEAN", text: "Done." };
  assert.match(g.detailLine(g.promptDetail(m)), /· C-Panel clean/);
  assert.match(g.reportMeta(m), /OPUS_B18_CPANEL_CLEAN/, "the report's own line keeps the code");
  for (const t of ["OPUS_".repeat(4000), "C:\\a ".repeat(4000), "C:\\" + "a ".repeat(9000), "(OPUS_A".repeat(3000)]) { const t0 = Date.now(); g.plainSummary(t); assert.ok(Date.now() - t0 < 500, "slow on " + t.slice(0, 8)); }
});
ok("programs and senders get readable names; a real title is never touched", () => {
  for (const [raw, name] of [
    ["🎛️ OPUS_B18_HARNESS_CONTROL · Opus Med · Harness Contro…", "🎛️ Opus Med · Harness Control"],
    ["✨ OPUS_B18_CPANEL_CLEAN · Opus Med · Clean C-Panel Cards", "✨ Opus Med · Clean C-Panel Cards"],
    ["⚙️ OPUS_COORD_MODSYS_REV15_B2 · Opus Med Review W15#2 ·…", "⚙️ Opus Med Review W15#2 · Mod Systems Review"],
    ["🔧 OPUS_M15_MC_BLOCKCAR_FIX · Opus Refine · OPUS_M15_MC_…", "🔧 Opus Refine · MC Blockcar Fix"],
    ["OPUS_B18_HELPER_STREAM", "Helper Stream"],
    ["node agents/neon/opus-swarm.mjs --pool 3", "Opus swarm"],
    ["C:\\Users\\Josh\\Downloads\\New folder\\agents\\astra-review.ps1", "Astra review"],
    ["Fix tests/board.mjs timing", "Fix tests/board.mjs timing"], ["Codex / Astra", "Codex / Astra"], ["Neon · Next.js", "Neon · Next.js"], ["⚡ Neon Atlas (C215)", "⚡ Neon Atlas (C215)"],
  ]) assert.equal(R.plainTitle(raw), name);
  assert.equal(R.nameWords({ name: "x" }, { emoji: "🎛️", code: "OPUS_B18_HARNESS_CONTROL", name: "", colour: "#fff" }, false), "🎛️ Harness Control");
  assert.deepEqual([42_000, 725_000, 3_840_000, 183_600_000].map((ms) => R.elapsedWords(0, ms)), ["42s", "12m 05s", "1h 04m", "2d 3h"]);
});
const lane = (id, min, task, text, more = {}) => ({ id, at: at(min), fromId: "opus", model: "Opus 5.6", effort: "medium", task, title: "Opus Low Refine · " + task, text, ...more });
const swarm = [
  lane("d1", 1, "OPUS_B1_TOP_BAR", "The top bar is done, commit 6ce2806e0."), lane("d2", 15, "OPUS_B2_API_GUARDS", "The guards are merged."), lane("d3", 30, "OPUS_B3_NOTES", "Notes are finished."),
  lane("r1", 45, "OPUS_B4_LIVE_VIEW", "Working on C:\\Users\\Josh\\a.ts now", { stats: { status: "running" } }),
  { id: "q1", at: at(46), fromId: "neon", text: "@J pick A or B for the menu." },
  lane("d4", 57, "OPUS_B5_SOUND", "Sound is done."), { id: "n1", at: at(58), fromId: "neon", text: "All lanes reported." },
];
ok("finished lanes fold into Completed (N); a running lane and a question to J never do", () => {
  const groups = S.groupStacksByCoordinator(S.buildUnifiedStacks(swarm, []));
  const idsOf = (list) => list.flatMap((s) => s.items.map((i) => i.id.slice(4))).sort();
  assert.deepEqual(idsOf(groups.flatMap((x) => x.completed)), ["d1", "d2", "d3", "d4"]);
  assert.deepEqual(idsOf(groups.flatMap((x) => [...x.active, ...x.loose])), ["n1", "q1", "r1"]);
  for (const x of groups) if (x.completedRollup) assert.equal(x.completedRollup.title, `Completed (${x.completed.length})`);
  assert.deepEqual([...g.waitingOnJ(swarm)], ["q1"]);
  assert.deepEqual([...g.waitingOnJ([...swarm, { id: "a1", at: at(59), fromId: "j", to: "neon", replyTo: "q1", text: "A" }])], [], "answered is not waiting");
  assert.deepEqual([...g.waitingOnJ([{ id: "a0", at: at(2), fromId: "j", to: "neon", text: "hi" }, ...swarm])], ["q1"], "an older word is no answer");
});

/* Both panels, drawn, then measured in a real browser at the widths J uses. */
const React = await import("react"), jsx = await import("react/jsx-runtime");
const { JSDOM } = await import("jsdom");
const { createRequire } = await import("node:module");
const ts = createRequire(import.meta.url)("typescript");
const dom = new JSDOM("<main></main>", { url: "http://localhost/" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, getComputedStyle: dom.window.getComputedStyle, IS_REACT_ACT_ENVIRONMENT: true });
const { createRoot } = await import("react-dom/client");
const load = (path, mods) => {
  const { outputText } = ts.transpileModule(src(path), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } });
  const out = {}; new Function("exports", "require", outputText)(out, (k) => { if (k === "@/features/terms/TermText") return termsPlain; assert.ok(k in mods, "no stand-in for " + k); return mods[k]; }); return out;
};
const base = { react: React, "react/jsx-runtime": jsx };
const drawerMod = load("src/features/agents/coordpanel/FullReportDrawer.tsx", base);
const deck = load("src/features/agents/coordpanel/UnifiedGroupDeck.tsx", { ...base, "./groupChatModel": g, "./swarmStackModel": S, "./FullReportDrawer": drawerMod, "./files/DocOver": { openDoc() {} },
  "./tokenCostModel": await import("../src/features/agents/coordpanel/tokenCostModel.ts"), "../desktopTitle": await import("../src/features/agents/desktopTitle.ts") });
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const act = (fn) => React.act(async () => fn());
const okA = async (name, fn) => { await fn(); passed++; console.log("  ✓ " + name); };
const pages = {};

const deckRoot = createRoot($("main"));
await act(() => deckRoot.render(React.createElement(deck.UnifiedGroupDeck, { messages: swarm, panes: [], profiles: [], colors: {}, usageSessions: [{ id: "o", model: "Opus 5.6", effort: "medium", tokens: 9e5 }] })));
await okA("deck: what needs J, then what runs, stand above the list; finished cards wait in one bar", async () => {
  assert.deepEqual($$("[data-now-row]").map((e) => [e.dataset.nowRow, e.dataset.nowKind]), [["msg:q1", "for-j"], ["msg:r1", "running"]]);
  assert.ok(!$("[data-stack-list]").contains($("[data-now-strip]")), "outside the part that scrolls");
  assert.ok($("[data-now-strip]").compareDocumentPosition($("[data-stack-list]")) & dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
  for (const bar of $$("[data-completed-waves]")) { assert.equal(bar.dataset.completedOpen, "0"); assert.match(bar.textContent, /✓ Completed \(\d+\)/); assert.equal(bar.nextElementSibling, null, "under what still runs"); }
  assert.ok($$("[data-completed-waves]").length > 0 && !$("[data-unified-item='msg:d2']"));
  assert.ok(!NOISE.test($("[data-unified-group-deck]").textContent), $("[data-unified-group-deck]").textContent);
  pages.deck = $("[data-unified-group-deck]").outerHTML;
  await act(() => $("[data-completed-toggle]").click());
  assert.equal($("[data-completed-waves]").dataset.completedOpen, "1");
});
await okA("deck: pressing a running row opens its card, and a path left off a card is in its report", async () => {
  await act(() => $("[data-now-row='msg:r1']").click());
  const card = $("[data-unified-item='msg:r1']");
  assert.ok(card && !NOISE.test(card.textContent));
  await act(() => card.querySelector("[data-report-toggle]").click());
  assert.match(card.querySelector("[data-report-body]").textContent, /C:\\Users\\Josh\\a\.ts/);
  assert.match(card.querySelector("[data-report-meta]").textContent, /OPUS_B4_LIVE_VIEW/);
});
await act(() => deckRoot.unmount());

const started = Date.now() - 725_000;
const chatRow = (pid, name, more = {}) => ({ pid, chat: null, name, status: "busy", idleMin: 0, mb: 170, running: [], startedAt: new Date(started).toISOString(), stopsAt: null, ...more });
const answer = { now: Date.now(), live: true, watcher: "on", servers: [], apps: [{ id: "cx", app: "antigravity", title: "OPUS_B18_REMOTE_LAPTOP" }],
  chats: [chatRow(1, "🎛️ OPUS_B18_HARNESS_CONTROL · Opus Med · Harness Contro…"), chatRow(2, "node agents/neon/opus-swarm.mjs --pool 3"), chatRow(3, "A very long chat title that goes on well past the edge of a narrow panel and then some more", { status: "idle", idleMin: 9 })],
  jobs: [{ pid: 9, kind: "server", port: 3917, mb: 2098, parts: 8, owner: 1, ageMin: 1419, inUse: true, names: ["powershell.exe", "cmd.exe", "node.exe", "node.exe"] }] };
globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => answer });
const strip = load("src/features/agents/running/RunningOnPc.tsx", { ...base, "react-dom": await import("react-dom"), "lucide-react": { Cpu: () => null, X: () => null }, "../context": { HELPER_ORIGIN: "" },
  "../since": { READ_WAIT_MS: 1000, pollHelper: (read) => { void read(); return () => {}; } }, "../feed": { useLive: (pick) => pick({ helper: { state: "on" } }) }, "./running": R });
const stripRoot = createRoot($("main"));
await act(() => stripRoot.render(React.createElement(strip.RunningOnPc, { who: () => null })));
await act(() => $("[data-running-key]").click());
await okA("Running on this PC: readable names and a clock that counts", async () => {
  assert.deepEqual($$("[data-running-row=chat] > span [data-running-name]").slice(0, 2).map((e) => e.textContent).sort(), ["Opus swarm", "🎛️ Opus Med · Harness Control"].sort());
  assert.equal($("[data-running-row=app] [data-running-name]").textContent, "Remote Laptop");
  assert.ok(!NOISE.test($("[data-running-list]").textContent));
  const clocks = () => $$("[data-running-elapsed]").map((e) => e.textContent);
  assert.equal(clocks().length, 2, "an idle chat has no clock");
  const before = clocks()[0]; assert.match(before, /^12m \d\ds$/);
  await act(() => new Promise((r) => setTimeout(r, 1100)));
  assert.notEqual(clocks()[0], before);
  pages.strip = $("[data-running-list]").outerHTML;
});
await act(() => stripRoot.unmount());

const { compile } = await import("@tailwindcss/node");
const css = (await compile('@import "tailwindcss";', { base: new URL("..", import.meta.url).pathname.replace(/^\/(?=[A-Z]:)/i, "").replaceAll("%20", " "), onDependency() {} })).build([...new Set([...pages.strip.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].replaceAll("&amp;", "&").split(/\s+/)))]);
const { chromium } = await import("playwright-core");
const browser = await chromium.launch({ args: ["--no-sandbox"] });
try {
  const page = await browser.newPage({ viewport: { width: 420, height: 800 } });
  for (const [name, width, html] of [["deck", 420, pages.deck], ["deck", 320, pages.deck], ["Running on this PC", 420, pages.strip], ["Running on this PC", 360, pages.strip]]) {
    await okA(`${name} at ${width}px: nothing sticks out, is cut by its box or squeezed to a sliver`, async () => {
      await page.setViewportSize({ width, height: 800 });
      const isStrip = html === pages.strip;
      await page.setContent(`<style>${css}\nbody{margin:0;color:#fff;background:#0b1020;font-family:sans-serif}${isStrip ? "[data-running-list]{left:8px!important;top:8px!important;width:calc(100vw - 16px)!important}" : "body>div{height:780px;padding:0 8px}"}</style>${isStrip ? html : `<div style="display:flex;flex-direction:column">${html}</div>`}`);
      const bad = await page.evaluate(() => {
        const out = [], sideways = (e) => { for (let p = e.parentElement; p; p = p.parentElement) if (p.matches("[data-coord-strip],[data-cost-pills]")) return true; return false; };
        if (document.documentElement.scrollWidth > innerWidth) out.push("the page scrolls sideways");
        for (const e of document.querySelectorAll("button,b,span,li,section")) {
          const r = e.getBoundingClientRect();
          if (!r.width || sideways(e)) continue;
          if (r.right > innerWidth + 1 || r.left < -1) out.push("out of view: " + e.textContent.slice(0, 40));
        }
        for (const e of document.querySelectorAll("[data-running-name],[data-now-row] > span,[data-coord-name]")) if (e.getBoundingClientRect().width < 40 && e.scrollWidth > e.clientWidth) out.push("squeezed: " + e.textContent);
        for (const e of document.querySelectorAll("[data-running-list] ul,[data-stack-list],[data-now-strip]")) if (e.scrollWidth > e.clientWidth + 1) out.push("a list is wider than its box");
        for (const e of document.querySelectorAll("[data-now-row],[data-completed-toggle]")) if (e.getBoundingClientRect().height > 34) out.push("more than one line: " + e.textContent.slice(0, 40));
        return out;
      });
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${isStrip ? "strip" : "deck"}-${width}.png` });
      assert.deepEqual(bad, []);
    });
  }
} finally { await browser.close(); dom.window.close(); }

console.log(`\ncpanel-groupchat-v2: ${passed} passed`);
