#!/usr/bin/env node
/**
 * ⚡ ROWSONLY (21 Dec 2026): a read of the chats sends only the rows that changed, and the page still holds exactly what
 * a whole read would have given it.
 *
 *   1. 400 random changes (rows changed, added, taken away, moved, doubled; shelves come and go), three pages reading at
 *      their own pace: each page's answer is the whole answer, every time;
 *   2. a quiet board answers in a few bytes, with the very same feed object, and one changed chat sends one chat;
 *   3. an older Builder (no `have`) gets the plain answer; an older Helper (no tag) is still read;
 *   4. a tag from before a restart, or too old, gets the whole answer; an answer for another base is asked for again;
 *   5. a real Helper server: whole, then only what changed, with the reading thread;
 *   6. the copy kept for a reload fits the browser's store and still opens on the work in sight;
 *   7. a round's replacement is found as before (the old way, written out here, against the new one);
 *   8. an answer J gives while a script is writing the board is kept, and so is the script's own change.
 *
 *   node tests/rowsonly-lanes.mjs        (no browser, scratch folders only)
 * Covers: src/features/agents/lanesDelta.ts, src/features/agents/feed.ts, helper/server/lanes.ts, helper/server/fileLock.ts, helper/server/reads/, src/features/rounds/supersede.ts
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import "./lib/node-ts.mjs";

const { LanesWriter, haveOf, readTagged } = await import("../src/features/agents/lanesDelta.ts");
const F = await import("../src/features/agents/feed.ts");
const { readFeed } = await import("../src/features/agents/lanes.ts");
const { supersededRounds } = await import("../src/features/rounds/supersede.ts");
const { lanesText, readLanes, forgetKept } = await import("../helper/server/lanes.ts");
const ok = (s) => console.log(`  ok   ${s}`);
let seed = 7;
const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >>> 9) % n; };
const plain = (v) => JSON.parse(JSON.stringify(v));

/* 1 ---- */
{
  let id = 0;
  const chat = () => ({ id: `local_${++id}`, name: `Chat ${id}`, state: ["work", "done", "need"][rnd(3)], messages: [{ at: "2026-12-21T00:00:00Z", text: `m${rnd(5)}` }], history: [], log: [] });
  const round = () => ({ id: `round-${++id}`, lane: `l${rnd(4)}`, options: [{ key: "A", picture: "a.png" }] });
  let a = { feed: { updated: "0", decisions: [], checks: [{ id: "c", lane: "x", what: "w" }], iterations: [round(), round()], merges: [], coordinators: [{ id: "one", name: "One", chats: [chat(), chat(), chat()] }, { id: "two", name: "Two", chats: [chat()] }, { id: "odd", chats: null }, null] }, beats: [], now: 1 };
  const w = new LanesWriter(), pages = [{ held: null }, { held: null }, { held: null }];
  let whole = 0, part = 0, again = 0;
  for (let step = 0; step < 400; step++) {
    a = plain(a);
    a.now = step; a.feed.updated = String(step);
    const cs = a.feed.coordinators, c = cs[rnd(2)];
    switch (rnd(12)) {
      case 0: c.chats.push(chat()); break;
      case 1: c.chats.splice(rnd(c.chats.length || 1), 1); break;
      case 2: if (c.chats[0]) c.chats[rnd(c.chats.length)].state = "merge"; break;
      case 3: c.chats.reverse(); break;
      case 4: if (c.chats[0]) c.chats.push(plain(c.chats[0])); break;
      case 5: a.feed.iterations.unshift(round()); break;
      case 6: a.feed.iterations.pop(); break;
      case 7: a.inbox = rnd(2) ? { since: [step], guides: [] } : undefined; break;
      case 8: a.verdicts = rnd(2) ? { r: { A: { level: "pick", words: "", at: String(step) } } } : undefined; break;
      case 9: a.feed.decisions = [{ id: "q", question: "?", options: [] }, null, "odd"].slice(rnd(4)); break;
      case 10: c.note = `n${step}`; break;
      default: a.beats = [{ session: "s", name: "n", at: step }]; break;
    }
    const want = plain(a);
    for (const p of pages) {
      if (rnd(3) === 0) continue; // this page skips a turn, and so falls behind
      const text = w.write(plain(a), p.held?.tag ?? "new"), raw = JSON.parse(text);
      if (raw.base) part++; else whole++;
      const got = readTagged(raw, p.held);
      assert.ok(got, "written against what the page holds");
      p.held = got.held;
      const { tag: _t, ...mine } = plain(got.answer);
      /* `updated` alone is not worth sending; nothing draws it. */
      mine.feed.updated = want.feed.updated;
      assert.deepEqual(mine, want, `step ${step}`);
    }
    if (rnd(60) === 0) { pages[0].held = { ...pages[0].held, tag: "gone.1" }; again++; }
  }
  assert.ok(part > 500 && whole > 3 && again > 0, `parts ${part}, whole ${whole}`);
  ok(`400 changes, three pages: always the whole answer's content (${part} sent as changes, ${whole} whole)`);
}

const root = mkdtempSync(join(tmpdir(), "rowsonly-"));
try {
  const handovers = join(root, "handovers"), beats = join(root, "agents", "lanes");
  mkdirSync(join(handovers, "open"), { recursive: true }); mkdirSync(beats, { recursive: true });
  const file = join(handovers, "lanes.json"), now = Date.now(), iso = new Date(now).toISOString();
  const long = "word ".repeat(200);
  const board = { updated: iso, decisions: [], iterations: Array.from({ length: 60 }, (_, i) => ({ id: `r-${i}`, lane: "x", title: long, at: iso, ...(i > 2 ? { chosen: "A" } : {}), options: [{ key: "A", picture: "handovers/open/a.png" }] })),
    coordinators: [{ id: "c", name: "Coordinator 1", chats: Array.from({ length: 300 }, (_, i) => ({ id: `local_${i}`, name: `Chat ${i}`, lane: `lane${i}`, state: i < 4 ? "work" : "done", kind: "lane", ...(i >= 4 ? { archived: true } : {}), lastSeen: iso, note: long, messages: [{ at: iso, text: long }] })) }] };
  const save = () => { writeFileSync(file, JSON.stringify(board, null, 1)); forgetKept(); };
  save();
  const at = { file, beats }, URL_ = "http://x/lanes";

  /* 2 ---- */
  const first = lanesText(at, "new", now), r1 = F.readAnswer(URL_, first);
  assert.deepEqual(plain(r1.raw.feed), plain(readLanes(at, now).feed));
  const tag = JSON.parse(first).tag, quiet = lanesText(at, tag, now + 5000), r2 = F.readAnswer(URL_, quiet);
  assert.ok(quiet.length < 300, `a quiet read is ${quiet.length} characters`);
  assert.equal(r2.raw.feed, r1.raw.feed); assert.equal(r2.parts, r1.parts);
  board.updated = new Date(now + 1000).toISOString(); save();
  assert.equal(JSON.parse(lanesText(at, tag, now)).feed, true, "a rewrite that changes no row is quiet too");
  board.coordinators[0].chats[2].note = "changed"; save();
  const one = lanesText(at, tag, now), r3 = F.readAnswer(URL_, one);
  assert.ok(one.length < 5000, `one changed chat is ${one.length} of ${first.length} characters`);
  assert.notEqual(r3.parts, r1.parts);
  const chats = (r) => r.raw.feed.coordinators[0].chats;
  assert.equal(chats(r3)[2].note, "changed"); assert.equal(chats(r3)[3], chats(r1)[3], "the others are the same objects");
  const fa = readFeed(r1.raw.feed), fb = readFeed(r3.raw.feed);
  assert.equal(fa.coordinators[0].chats[3], fb.coordinators[0].chats[3]); assert.equal(fb.coordinators[0].chats[2].note, "changed");
  ok(`quiet: ${quiet.length} characters; one changed chat: ${one.length}; whole: ${first.length}`);

  /* 3 ---- */
  assert.equal(haveOf("/lanes"), null); assert.equal(haveOf("/lanes?have=new"), "new"); assert.equal(haveOf("/lanes?have=a.1&x=2"), "a.1"); assert.equal(haveOf("/lanes?have=%22%3Cscript"), null);
  const old = F.readAnswer(URL_, JSON.stringify(readLanes(at, now)));
  assert.ok(old !== "again" && old.raw.feed.coordinators[0].chats.length === 300);
  ok("an older Helper's plain answer is read as before");

  /* 4 ---- */
  assert.equal(JSON.parse(lanesText(at, "zzz.9", now)).base, undefined);
  assert.equal(F.readAnswer("http://y/lanes", one), "again", "changes against an answer this page does not hold");
  ok("an unknown tag gets the whole answer; a wrong base is asked for again");

  /* 6 ---- */
  const slim = F.slimRaw(r3.raw), kept = readFeed(slim.feed);
  assert.equal(kept.coordinators[0].chats.length, 4); assert.equal(kept.rounds.length, 3);
  assert.equal(r3.raw.feed.coordinators[0].chats.length, 300, "the page's own feed is untouched");
  ok(`the reload copy is ${JSON.stringify(slim).length} of ${JSON.stringify(r3.raw).length} characters`);

  /* 5 ---- */
  const { Reader } = await import("../helper/server/reads/reader.ts");
  const reads = new Reader();
  try {
    const w1 = JSON.parse((await reads.read("lanesSince", { ...at, have: "new" })).text);
    board.coordinators[0].chats[1].note = "again"; save(); reads.wrote();
    const w2 = JSON.parse((await reads.read("lanesSince", { ...at, have: w1.tag })).text);
    assert.equal(w2.base, w1.tag);
    assert.equal(w2.feed.coordinators[0].chats.filter((x) => typeof x !== "number").length, 1);
    for (let i = 0; i < 40; i++) await reads.read("lanesSince", { ...at, have: `t.${i}` });
    assert.ok(reads.last.size <= 24, "old answers do not pile up");
  } finally { reads.close(); }
  ok("the reading thread sends the one row that changed, and keeps a bounded number of answers");
} finally { rmSync(root, { recursive: true, force: true }); }

/* 7 ---- */
{
  const str = (v) => (typeof v === "string" ? v.trim() : ""), flat = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const timeOf = (r) => Date.parse(str(r.at)) || 0, takeOf = (id) => { const m = /^(.*?)-(\d+)$/.exec(id.trim()); return m ? { stem: m[1], n: Number(m[2]) } : null; };
  const clipsOf = (r) => { const c = [...new Set(r.options.map((o) => str(o.clip)).filter(Boolean))]; return c.length >= 2 ? c : []; };
  const before = (all) => {
    const out = new Map();
    for (const old of all) {
      if (old.chosen) continue;
      const id = str(old.id), at = timeOf(old), clips = clipsOf(old), take = takeOf(id);
      const newer = all.filter((y) => y !== old && flat(str(y.lane)) === flat(str(old.lane)) && (timeOf(y) > at || (timeOf(y) === at && (takeOf(str(y.id))?.n ?? 0) > (take?.n ?? 0))));
      let by;
      if (clips.length) by = newer.find((y) => { const c = clipsOf(y); return c.length && clips.filter((x) => c.includes(x)).length >= Math.ceil(clips.length / 2); });
      else if (take) by = newer.find((y) => { const t = takeOf(str(y.id)); return !clipsOf(y).length && str(y.linked) === id && t && t.stem === take.stem && t.n > take.n; });
      if (by) out.set(id, str(by.id));
    }
    for (const [k, v] of out) { let to = v, guard = 0; while (out.has(to) && guard++ < 50) to = out.get(to); out.set(k, to); }
    return out;
  };
  let found = 0;
  for (let t = 0; t < 200; t++) {
    const rows = Array.from({ length: 30 }, () => { const s = `m${rnd(3)}`, n = 1 + rnd(4); return { id: `${s}-${n}`, lane: ["A b", "a-B", "c"][rnd(3)], at: `2026-12-0${1 + rnd(3)}T00:00:00Z`, ...(rnd(2) ? { linked: `${s}-${n - 1}` } : {}), ...(rnd(4) ? {} : { chosen: "A" }), options: rnd(3) ? [{ key: "A" }] : [0, 1, 2].map(() => ({ key: "k", clip: `c${rnd(4)}` })) }; });
    const want = before(rows); found += want.size;
    assert.deepEqual([...supersededRounds(rows)], [...want]);
  }
  assert.ok(found > 100, `only ${found} found`);
  ok(`replaced rounds as before (${found} found in 200 random boards)`);
}
/* 8 ---- */
{
  const { spawn } = await import("node:child_process");
  const { default: fs, existsSync, readFileSync, renameSync, unlinkSync, utimesSync } = await import("node:fs");
  const { syncBuiltinESMExports } = await import("node:module");
  const { withFileLock } = await import("../helper/server/fileLock.ts");
  const { answerLanes, pressLanes } = await import("../helper/server/lanes.ts");
  const dir = mkdtempSync(join(tmpdir(), "rowsonly-lock-")), file = join(dir, "lanes.json"), lock = `${file}.lock`;
  const presses = join(dir, "console-presses.json");
  const swaps = [], failures = [];
  try {
    // Check the Helper's lock at the instant of every swap. The coordinator runs in a separate process.
    fs.renameSync = (tmp, dest) => {
      assert.equal(JSON.parse(readFileSync(`${dest}.lock`, "utf8")).pid, process.pid);
      const code = failures.shift();
      if (code) throw Object.assign(new Error(code), { code });
      swaps.push(dest);
      return renameSync(tmp, dest);
    };
    syncBuiltinESMExports();
    writeFileSync(file, JSON.stringify({ decisions: [{ id: "q" }, { id: "other" }], coordinators: [{ chats: [{ id: "c", kind: "coordinator" }] }] }, null, 1));
    /* Hold a coordinator's snapshot past the old 600 ms bypass. Check it before replacing it
       so a premature write is detected even if a later retry happens to save the answer. */
    const script = `
      const fs = require("node:fs"), f = process.argv[1];
      fs.writeFileSync(f + ".lock", JSON.stringify({ pid: process.pid }), { flag: "wx" });
      const before = fs.readFileSync(f, "utf8"), board = JSON.parse(before);
      console.log("held");
      setTimeout(() => {
        if (fs.readFileSync(f, "utf8") !== before) process.exitCode = 1;
        board.decisions[1].answer = "A";
        fs.writeFileSync(f + ".t", JSON.stringify(board, null, 1));
        fs.renameSync(f + ".t", f);
        fs.unlinkSync(f + ".lock");
      }, 950);
    `;
    const p = spawn(process.execPath, ["-e", script, file], { stdio: ["ignore", "pipe", "inherit"] });
    const over = new Promise((r) => p.on("exit", r));
    await new Promise((r) => p.stdout.once("data", r));
    assert.equal(answerLanes(file, { id: "q", answer: "B" }).ok, true);
    assert.equal(await over, 0, "no write while the coordinator owns the lock");
    const read = () => JSON.parse(readFileSync(file, "utf8"));
    assert.deepEqual(read().decisions.map((q) => q.answer), ["B", "A"]);
    assert.deepEqual(swaps, [file]);
    assert.ok(!existsSync(lock));
    ok("950 ms lock: no unlocked writes and both answers kept");

    const held = JSON.stringify({ pid: process.pid });
    writeFileSync(lock, held);
    let writes = 0;
    assert.throws(() => withFileLock(file, () => writes++, 40), /timed out/i);
    assert.equal(writes, 0);
    assert.equal(readFileSync(lock, "utf8"), held);
    unlinkSync(lock);

    /* A dead holder can be reclaimed immediately. An incomplete lock needs to age first. */
    writeFileSync(lock, JSON.stringify({ pid: p.pid }));
    failures.push("EPERM", "EACCES");
    assert.equal(answerLanes(file, { id: "q", skip: true }).ok, true);
    assert.deepEqual(swaps, [file, file], "Skip retries the rename and swaps only once");
    assert.equal(read().decisions[0].skipped, true);
    assert.equal(read().decisions[0].answer, "B");
    assert.ok(!existsSync(lock));
    writeFileSync(lock, "{}"); const old = new Date(Date.now() - 60_000); utimesSync(lock, old, old);
    assert.equal(pressLanes(presses, { kind: "colour", target: "c", value: "#123456" }).ok, true);
    assert.equal(read().coordinators[0].chats[0].colour, "#123456");
    assert.deepEqual(swaps, [file, file, file, presses]);
    assert.ok(!existsSync(lock));
    ok("timeout leaves the holder alone, Skip and colour reclaim abandoned locks");

    const before = readFileSync(file, "utf8");
    failures.push("EIO");
    assert.equal(answerLanes(file, { id: "q", answer: "C" }).status, 500);
    assert.equal(readFileSync(file, "utf8"), before);
    assert.deepEqual(fs.readdirSync(dir).sort(), ["console-presses.json", "lanes.json"]);
    ok("transient rename errors retry under lock, a failed swap leaves the board intact");
  } finally {
    fs.renameSync = renameSync;
    syncBuiltinESMExports();
    rmSync(dir, { recursive: true, force: true });
  }
}
console.log("\nrowsonly-lanes: all good");
