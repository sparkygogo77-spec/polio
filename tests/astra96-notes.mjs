import assert from 'node:assert/strict'
import {answerOf,noteWhere} from '../src/features/agents/replies/coordLive.ts'
import {notesOf} from '../helper/feeds/notesRead.ts'
import {isAnswered} from '../src/features/agents/coordpanel/sentNotes.ts'
const now=Date.now(), iso=d=>new Date(now+d).toISOString()
const rows=[{kind:'markup-model',at:iso(-1000),readAt:iso(-500)},{kind:'note',at:iso(-800)},{kind:'verdict',at:iso(-700)}]
const reads=notesOf(rows,new Map(),now)
assert.equal(reads.length,2)
assert.equal(noteWhere(iso(-1000),reads).stage,'read')
assert.equal(noteWhere(iso(-800),reads).stage,'sent')
const answers=[{...rows[0],n:1},{...rows[2],n:2}]
assert.equal(answerOf(iso(-950),answers,reads).n,1)
assert.equal(answerOf(iso(-650),answers,reads),null)
assert.equal(answerOf(iso(-650),[answers[1]]),null)
assert.equal(answerOf(iso(-800),[...answers,{...rows[1],n:3}],reads).n,3)
const send={at:iso(-800),to:{id:'later'}}
assert.equal(isAnswered(send,()=>iso(0)),false)
assert.equal(isAnswered({...send,led:[{state:'working',words:'working'}]}),false)
assert.equal(isAnswered({...send,led:[{state:'doc',words:'design recorded'}]}),true)
console.log('PASS model marks, rapid sends, adjacent ratings, unrelated activity and closing lines')
