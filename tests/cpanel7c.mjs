/* 🖥 CPANEL7 (J, 7 Dec 01:50): status lines as chains. A step that came of the one before hangs under it; at a chain's end, icons count what changed. */
const { chainOf, changeOf, fileIn, shortFile } = await import("../src/features/agents/panel/chain.ts");
let bad = 0;
const check = (n, ok, d = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${n}${ok ? "" : " " + d}`); if (!ok) bad++; };
let t = 1_000_000;
const L = (kind, words, extra = {}) => ({ key: `k${t}`, at: (t += 30_000), kind, words, depth: 0, hover: `${kind}: ${words}\nWhere: ${words}`, ...extra });
const feed = [
  L("message", "Started with the kit."),
  L("read", "src/features/agents/panel/FeedBox.tsx"),
  L("edit", "src/features/agents/panel/FeedBox.tsx"),
  L("test", "node tests/cpanel7.mjs"),
  L("read", "src/core/types.ts"),
  L("edit", "src/core/types.ts"),
  L("edit", "public/models/rex.glb"),
  L("helper", "check the clips"),
  L("message", "All done."),
  L("read", "handovers/open/x.md"),
];
const c = chainOf(feed);
const by = (i) => c[i];
check("a message starts nothing: depth 0, no cause", by(0).depth === 0 && by(0).cause === null);
check("a read starts a chain", by(1).depth === 0 && by(1).cause === null);
check("the edit of what it read hangs under the read", by(2).depth === 1 && by(2).cause === by(1).key);
check("the test of that edit hangs under the edit", by(3).depth === 2 && by(3).cause === by(2).key);
check("a read after a test hangs under the test (it went back to read)", by(4).depth === 3 && by(4).cause === by(3).key);
check("depth never passes 3", c.every((l) => l.depth <= 3));
check("a helper hangs under the step that started it, one level in at least", by(7).depth >= 1 && by(7).cause !== null);
check("a message ends a chain: the step before it is last", by(7).last === true && by(8).depth === 0);
check("the chain's last line counts what changed, by kind", by(7).ends && by(7).ends.interface.length === 2 || by(7).ends?.model.length === 1);
check("models, animations, interfaces, documents are told apart", changeOf("a/b.glb") === "model" && changeOf("src/x/anim/walk.ts") === "animation" && changeOf("a/B.tsx") === "interface" && changeOf("n.md") === "document");
check("a file's short name has no folders", shortFile("src/a/b/c.tsx") === "c.tsx" && fileIn("Edited src/a/c.tsx now") === "src/a/c.tsx");
check("a quiet gap of ten minutes ends a chain", (() => { const r = chainOf([L("read", "a/b.ts"), { ...L("edit", "a/b.ts"), at: t + 11 * 60_000 }]); return r[1].depth === 0 && r[0].last === true; })());
check("a line with no kind of change has no icons", chainOf([L("read", "a/b.ts"), L("test", "node t.mjs")]).every((l) => !l.ends));
process.exit(bad ? 1 : 0);
