// 📚 RESEARCH: the kit's writer (Pleo/.claude/skills/kit-research-chat/write.mjs) makes a file the Builder reads:
// new, think, source, section, close; close refuses an unsourced claim. Skips when the kit is not beside the checkout.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const tool = resolve(process.cwd(), "..", ".claude", "skills", "kit-research-chat", "write.mjs");
if (!existsSync(tool)) { console.log("skip - no kit beside this checkout"); process.exit(0); }
const F = await import("../src/features/research/format.ts");
const dir = mkdtempSync(join(tmpdir(), "rsw-"));
const w = (...a) => execFileSync(process.execPath, [tool, ...a, "--dir", dir], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
w("new", "bikes", "--kind", "report", "--title", "Bikes", "--question", "Why?");
w("think", "bikes", "read", "Drais rode in 1817.", "--fills", "origins", "--sources", "drais", "--learn", "Check the date.");
w("source", "bikes", "drais", "Karl Drais", "https://en.wikipedia.org/wiki/Karl_Drais");
w("section", "bikes", "origins", "Origins", "Body.", "--status", "writing", "--claim", "Drais rode in 1817.|drais");
w("section", "bikes", "later", "Later", "Body.", "--claim", "Unsourced.|");
assert.throws(() => w("close", "bikes", "--summary", "s", "--consensus", "c", "--thesis", "t"), /claim has no source/);
w("section", "bikes", "later", "Later", "Body.", "--claim", "Now sourced.|drais");
w("close", "bikes", "--summary", "s", "--consensus", "c", "--thesis", "t");
assert.throws(() => w("source", "bikes", "bad", "Bad", "javascript:x"));
const doc = F.readDoc(JSON.parse(readFileSync(join(dir, "bikes.json"), "utf8")));
assert.equal(doc.status, "done");
assert.equal(doc.sections.length, 2);
assert.equal(doc.thinking[0].learn, "Check the date.");
assert.equal(F.progressOf(doc), 1);
const idx = JSON.parse(readFileSync(join(dir, "index.json"), "utf8"));
assert.deepEqual(idx.list.map((r) => r.id), ["bikes"]);
console.log("ok - the writer makes a file the Builder reads, and refuses to close with an unsourced claim");
