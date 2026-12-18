import assert from 'node:assert/strict'
import {workerEvents,workersOf,teamSummary} from '../src/features/agents/taskline/workerReports.ts'
const now=Date.now(), row=(id,state,model,seconds=0)=>({at:new Date(now-seconds*1000).toISOString(),text:'[Agent '+id+'] '+state+' | PANEL96 | '+model+' | Inspect\nEvidence'})
const events=workerEvents([
 row('first','Working','Claude Opus 5.5',20),row('first','Done','Claude Opus 5.5',2),
 row('second','Checking','Opus 5.5',10),row('neon22','Working','Gemini 4 Neon',1),
 row('third','Working','Opus 5.5',901),row('fourth','Queued','Opus 5.5'),row('fifth','Failed','Opus 5.5'),
 row('sixth','Stopped','Opus 5.5'),{...row('private','Working','Opus 5.5'),public:false}])
const team=workersOf(events,now)
assert.equal(team.length,7)
assert.equal(team.find(x=>x.id==='first').logs.length,2)
assert.equal(team.find(x=>x.id==='third').status,'Stale')
const s=teamSummary(team)
assert.equal(s.active,2);assert.equal(s.neon,true);assert.equal(s.opus,1)
assert.equal(s.waiting,1);assert.equal(s.trouble,2)
assert.equal(teamSummary(workersOf(events,now+901000)).active,0)
console.log('PASS · latest report only, active Opus, queued, failed, stopped, stale, private and history')
