// Covers: src/features/models/roundDiff.ts
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pressLanes } from "../helper/server/lanes.ts";
import { buildRoundScrapAction, diffModelVersions, rankBestPieces } from "../src/features/models/roundDiff.ts";

const note = "  J’s reference\n  keep the square edges  ";
const dir = mkdtempSync(join(tmpdir(), "round-diff-"));
try {
  for (const reason of /** @type {const} */ (["low_score", "wrong_ref", "retry_new_inspo"])) {
    const file = join(dir, reason + ".json");
    const action = buildRoundScrapAction("round-19", reason, note);
    assert.equal(action.referenceNote, note);
    for (const body of action.presses) assert.equal(pressLanes(file, body).ok, true);
    /** @type {typeof action.presses} */
    const rows = JSON.parse(readFileSync(file, "utf8"));
    assert.deepEqual(rows.map(row => [row.kind, row.target]), [["note", "round-19"], ["choose", "round-19"]]);
    assert.equal(rows[0].tags[0].name, reason);
    assert.ok(rows[0].text.includes(note));
    assert.equal(rows[1].option, "none");
    assert.match(rows[0].text, /Keep no originals/);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
assert.throws(() => buildRoundScrapAction(" ", "wrong_ref", note));
// @ts-expect-error Exercise the runtime guard for an unsupported reason.
assert.throws(() => buildRoundScrapAction("r", "restore", note));
assert.throws(() => buildRoundScrapAction("r", "wrong_ref", "x".repeat(100000)));

const prev = {
  id: "v1", boxCount: 390, faces: 4680, clipCount: 2, rating: 10,
  partIds: ["grip", "rail", "sight", "pin"], revisions: { rail: "a" },
  partScores: { grip: 9, rail: 7, sight: 8 },
};
const next = {
  id: "v2", boxCount: 370, faces: 4440, clipCount: 3, rating: 5,
  partIds: ["stock", "rail", "handle", "pin"], revisions: { rail: "b" },
  renames: { grip: "handle" }, partScores: { handle: 8, stock: 9.5, rail: 7.9 },
};
const snapshot = structuredClone([prev, next]);
const { partIds, highlights, ...metrics } = diffModelVersions(prev, next);
assert.deepEqual(metrics, { boxCount: -20, faces: -240, clipCount: 1, rating: -5 });
assert.deepEqual(partIds, {
  added: ["stock"], removed: ["sight"], modified: ["rail"], renamed: [{ from: "grip", to: "handle" }],
});
assert.deepEqual(highlights, [
  { kind: "added", versionId: "v2", partId: "stock" },
  { kind: "modified", versionId: "v2", partId: "rail" },
  { kind: "renamed", versionId: "v2", partId: "handle", previousId: "grip" },
  { kind: "removed", versionId: "v1", partId: "sight" },
]);
assert.equal(diffModelVersions(prev, { ...next, rating: null }).rating, null);
assert.deepEqual(diffModelVersions(prev, { ...next, renames: {} }).partIds.renamed, []);
assert.deepEqual(rankBestPieces([prev, next]), [
  { versionId: "v2", partId: "stock", score: 9.5 },
  { versionId: "v1", partId: "grip", score: 9 },
  { versionId: "v1", partId: "sight", score: 8 },
]);
assert.deepEqual(rankBestPieces([prev, next, { ...next, id: "v3", partScores: { handle: 10 } }])[0],
  { versionId: "v3", partId: "handle", score: 10 });
assert.deepEqual([prev, next], snapshot);
console.log("Round scrap, Helper presses, version diffs and benchmark lineage passed.");
