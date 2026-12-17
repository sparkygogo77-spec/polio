import assert from 'node:assert/strict'
import {movesOf,heldKind} from '../src/features/models/held/fit.ts'
for(const model of ['astra96_gun_mp5','astra96_gun_mp40','astra96_gun_ak74u']){
 assert.equal(heldKind(model),'gun')
 const moves=movesOf('gun',['g_aim','g_walk','g_idle','g_fire','g_dry','g_reload','g_reload_empty','g_inspect'])
 assert.equal(moves.length,8)
 for(const id of ['idle','walk','aim']){
  const move=moves.find(m=>m.id===id)
  assert.equal(move.clip,'g_'+id)
  assert.equal(move.loop,true)
 }
 assert(!moves.find(m=>m.id==='reload').loop)
}
console.log('PASS authored clip selection, loop flags, eight available controls')
