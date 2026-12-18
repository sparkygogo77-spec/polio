import assert from "node:assert/strict";
import { workerEvents, workersOf } from "../src/features/agents/taskline/workerReports.ts";
const at="2026-12-17T15:00:00Z",now=Date.parse(at);
const entry=(state,detail)=>({at,text:"[Agent art] "+state+" | ARMORY96 | Codex | Review models\n"+detail});
const events=workerEvents([
 entry("Working","Look"),entry("Done","Found it\nResult"),
 {...entry("Working","Private"),public:false},
 {...entry("Working","Invalid"),at:"bad time"},
 {at,text:"[Work] ARMORY96 | Working | Separate lane"},
 {at,text:"[Agent second] Checking | PANEL96 | Codex | Check\nTesting"}
]);
assert.equal(events.length,3);
const workers=workersOf(events,now);
assert.equal(workers.length,2);
assert.equal(workers[0].busy,true);
assert.equal(workers[1].detail,"Found it\nResult");
assert.equal(workers[1].logs.length,2);
assert.equal(workers[1].status,"Done");
assert.equal(workersOf(events,now+901000).filter(r=>r.busy).length,0);
console.log("PASS worker updates, public reports, history, stable ordering and idle timeout");
