import { JarNow } from '../helper/server/jarNow.ts'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const pleo=mkdtempSync(join(tmpdir(),'status-'))
mkdirSync(join(pleo,'agents','jar'),{recursive:true})
const write=(state,endedAt)=>writeFileSync(join(pleo,'agents','jar','now.json'),JSON.stringify({state,endedAt,steps:[]}))
write('failed',10)
const job=new JarNow({pleo})
assert.equal(job.status().state,'failed')
write('done',12)
assert.equal(job.status().state,'done')
write('failed',11)
assert.equal(job.status().state,'done')
write('running',14)
assert.equal(job.status().state,'done')
console.log('PASS newer local install replaces old failure, older or unfinished records ignored')
