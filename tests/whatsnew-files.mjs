#!/usr/bin/env node
/**
 * 📰 WHATSNEW (29 Nov 2026): what's new as one file per entry, so two branches never clash on one number.
 * No server: Node 24 runs the import-free gatherer directly.
 *   node tests/whatsnew-files.mjs
 */
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gather, seenAfter, unseenOf } from "../src/features/whatsnew/gather.ts";
import { loadMerges } from "./lib/whats-new.mjs";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const J = (x) => JSON.stringify(x);
const e = (merge) => ({ merge, commit: "x", at: "", added: [{ words: `m${merge}` }], removed: [] });
const f = (id) => ({ id, entry: { at: "", added: [{ words: id }], removed: [] } });

const legacy = [e(12), e(10), e(11)];
const files = [f("20261130-0900-bbb"), f("20261129-0800-aaa"), f("20261129-0800-aaa")];
const all = gather(legacy, files);
check("1. numbered entries keep their numbers, oldest first", J(all.slice(0, 3).map((m) => m.merge)) === "[10,11,12]");
check("2. file entries follow by file name, numbered after the top, each once", J(all.slice(3).map((m) => [m.merge, m.id])) === J([[13, "20261129-0800-aaa"], [14, "20261130-0900-bbb"]]), J(all.slice(3).map((m) => [m.merge, m.id])));
check("3. a file entry without a commit says \"lane\"", all[3].commit === "lane");

check("4. a browser that saw 11 sees 12 and both files", J(unseenOf(all, 11, new Set()).map((m) => m.merge)) === "[12,13,14]");
check("5. a seen file id stays hidden", J(unseenOf(all, 12, new Set(["20261129-0800-aaa"])).map((m) => m.merge)) === "[14]");
check("6. nothing seen: everything", unseenOf(all, null, new Set()).length === 5);

const after = seenAfter(unseenOf(all, 11, new Set()), 11, new Set());
check("7. seen keeps the top NUMBERED merge, never a file's shown number", after.number === 12, J(after));
check("8. and the run's file ids", J(after.ids) === J(["20261129-0800-aaa", "20261130-0900-bbb"]));
/* An old branch still writing to whats-new.json lands 13 after the files were seen: it must still show. */
const later = gather([...legacy, e(13)], files.slice(0, 2));
check("9. an old branch's numbered entry after the files still shows", J(unseenOf(later, after.number, new Set(after.ids)).map((m) => m.merge)) === "[13]", J(unseenOf(later, after.number, new Set(after.ids)).map((m) => [m.merge, m.id])));
check("10. a run of files only leaves the number alone", seenAfter(all.slice(3), 12, new Set()).number === 12);

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "data", "whats-new");
const names = readdirSync(dir).filter((n) => n.endsWith(".json"));
check("11. every file is named <yyyymmdd-hhmm>-<code>.json", names.length > 0 && names.every((n) => /^\d{8}-\d{4}-[a-z0-9-]+\.json$/.test(n)), J(names));
const real = loadMerges();
check("12. the real list has unique numbers and every file in it", new Set(real.map((m) => m.merge)).size === real.length && names.every((n) => real.some((m) => m.id === n.slice(0, -5))));

console.log(results.every(Boolean) ? `\nwhatsnew-files: all ${results.length} passed` : `\nwhatsnew-files: ${results.filter((x) => !x).length} failed`);
process.exit(results.every(Boolean) ? 0 : 1);
