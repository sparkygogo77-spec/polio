/**
 * Exercise the Builder sandbox against real local creature assets in an isolated browser profile.
 * Runs alone: records timings and GPU work per frame.
 * Covers: src/features/models/stage/turn.ts, src/features/models/viewer.ts, src/features/models/engine
 * node --import ../../shared/pw-args.mjs tests/sandbox-engine-live.mjs http://127.0.0.1:3916
 */
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { readBoard,seedBoard } from './lib/board.mjs';

const base=process.argv[2]?.replace(/\/$/,'');
const root=process.env.LANTERNS ?? path.join(homedir(),'Documents','LanternLive');
const files=['spider/orb/spider_orb','mammoth/mammoth_r3_t1','croc/croc_r1_t1','titanoboa/titanoboa_r1_t1','spidercrab/crab2_spidercrab'].map(p=>'creatures/'+p+'.glb');
if(!base || !files.every(p=>fs.existsSync(path.join(root,p)))) { console.log('SKIP: requires local sandbox models and URL'); process.exit(0); }
const browser=await chromium.launch({args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']});
try {
  const page=await browser.newPage({viewport:{width:1440,height:850}});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,180))});
  const helper='http://127.0.0.1:47821';
  await page.route('**/*',r=>{
    const url=new URL(r.request().url());
    if(url.origin===base) return r.continue();
    const file=url.searchParams.get('path');
    if(url.origin===helper && files.includes(file)) return r.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'model/gltf-binary',body:fs.readFileSync(path.join(root,file))});
    return r.abort();
  });
  await page.goto(base+'/api/version');
  await seedBoard(page,readBoard('pst'));
  await page.goto(base+'/builder?seed=678230662',{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>{window.__home?.leave?.();return !!window.__floatModels?.sandbox},null,{timeout:60000});
  const F=(name,...args)=>page.evaluate(([n,a])=>window.__floatModels[n](...a),[name,args]);
  const id=await F('sandbox',files.map(p=>({name:path.basename(p,'.glb'),url:helper+'/projects/model?project=lanterns&path='+encodeURIComponent(p),ext:'glb'})));
  console.log('opened',id);
  await page.waitForFunction(i=>{
    const s=window.__floatModels.sandboxState(i);
    return s?.mainAt && Object.keys(s.guests??{}).length===4 && window.__floatModels.engine(i)?.drawn>2;
  },id,{timeout:65000,polling:500});
  await page.waitForTimeout(3000);
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
  async function measure(label,ms=3500) {
    const before=await metrics(), a=await F('engine',id);
    const data=await page.evaluate(duration=>new Promise(resolve=>{
      let last=performance.now(), start=last;
      const gaps=[];
      const frame=now=>{
        if(now>last) gaps.push(now-last);
        last=now;
        if(now-start<duration) return requestAnimationFrame(frame);
        gaps.sort((a,b)=>a-b);
        resolve({fps:+(1000*gaps.length/(now-start)).toFixed(1),p95:+gaps[Math.floor(gaps.length*.95)].toFixed(1),over50:gaps.filter(d=>d>50).length});
      };
      requestAnimationFrame(frame);
    }),ms);
    const b=await F('engine',id), after=await metrics();
    const drawn=b.drawn-a.drawn;
    console.log(label,JSON.stringify({...data,drawn,ratio:b.ratio,calls:b.calls,work:b.work,msScriptPerTick:+(1000*(after.ScriptDuration-before.ScriptDuration)/Math.max(1,b.ticks-a.ticks)).toFixed(2),heapMB:Math.round(after.JSHeapUsedSize/1e6)}));
    return drawn;
  }
  if(process.env.PROF){ await cdp.send('Profiler.enable');await cdp.send('Profiler.start'); }
  assert.ok(await measure('live')>0);
  if(process.env.PROF){
    const {profile:p}=await cdp.send('Profiler.stop');
    const nodes=new Map(p.nodes.map(n=>[n.id,n])),parents=new Map(),inc=new Map(),self=new Map();
    for(const n of p.nodes) for(const c of n.children??[]) parents.set(c,n.id);
    p.samples.forEach((id,i)=>{
      const used=new Set();
      for(let j=id;j;j=parents.get(j)){
        const cf=nodes.get(j).callFrame, name=cf.functionName+' '+cf.url.split('/').pop().slice(-42)+':'+cf.lineNumber;
        if(used.has(name)) continue;
        used.add(name);
        for(const m of (j===id?[self,inc]:[inc])) m.set(name,(m.get(name)??0)+p.timeDeltas[i]);
      }
    });
    console.log('Source CPU time in ms', [...inc].filter(([n])=>n.includes('src_features')).sort((a,b)=>b[1]-a[1]).slice(0,54).map(([n,v])=>Math.round(v/1000)+' '+n.split(' ')[0]).join(', '));
    for(const m of [self,inc]) console.log([...m].sort((a,b)=>b[1]-a[1]).slice(0,27).map(([n,v])=>Math.round(v/1000)+' '+n).join('\n'));
  }
  if(process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'.jpg',quality:85});
  console.log('Rendering',await page.evaluate(()=>({bodies:window.__oneBodies?.(),rims:window.__minimap?.rims()?.bodies.map(b=>b.shells),overlayNodes:document.querySelectorAll('[data-minimap-ground] *').length})));
  await F('pause',id,true);
  await page.waitForTimeout(800);
  const stopped=await F('engine',id);
  const still=await F('sandboxState',id);
  await measure('paused',1800);
  const paused=await F('engine',id);
  assert.equal(paused.work.steps,stopped.work.steps);
  assert.deepEqual((await F('sandboxState',id)).guests.map(g=>g.at),still.guests.map(g=>g.at));
  await F('pause',id,false);
  assert.ok(await measure('resumed')>0);
  const resumed=await F('engine',id);
  assert.ok(resumed.work.steps>paused.work.steps && resumed.calls>1 && resumed.work.triangles>0);

  // Inspect and edit a real creature, then put the setting back.
  const original=await F('senseState',id);
  const see=original.see===10?12:10;
  assert.equal((await F('senseSet',id,'main',{see})).see,see);
  await F('senseSet',id,'main',null);
  assert.equal((await F('senseSet',id,'main',original.own)).see,original.see);
  assert.ok((await F('bodyState',id)).caps>0);
  assert.ok(await F('fly',id,'fly'));
  await F('flyKeys',id,['KeyW','Space']);
  await page.waitForFunction(i=>window.__floatModels.flyState(i)?.moved>1,id);
  await F('flyKeys',id,[]);
  assert.ok(await F('land',id,true));

  await page.locator('[data-model-game]:visible').first().click();
  await page.waitForFunction(i=>window.__floatModels.flyState(i)?.mode==='walk',id);
  assert.deepEqual((await F('sandboxState',id)).guests.map(g=>g.id),still.guests.map(g=>g.id));
  assert.equal(await page.locator('[data-playtest-close]').count(),0);
  await F('flyKeys',id,['KeyW']);
  await page.waitForFunction(i=>window.__floatModels.flyState(i)?.moved>0.5,id);
  await F('flyKeys',id,[]);
  assert.ok(await F('land',id,true));

  const toggle=page.locator('[data-zombies-toggle]:visible').first();
  await toggle.click();
  await page.waitForFunction(()=>window.__zombies?.state()?.round===1 && window.__zombies.state().spawned>0);
  await toggle.click();
  await page.waitForFunction(()=>!window.__zombies);
  console.log('OK: pause, resume, senses, collision shapes, flight, Play in the same scene, Zombies');
  const curtain=await page.addStyleTag({content:'*:has(> canvas[data-model-canvas]) { visibility: hidden !important; }'});
  await page.waitForFunction(i=>window.__floatModels.engine(i)?.inFrame===false,id);
  const asleep=await F('engine',id);
  await page.waitForTimeout(500);
  assert.equal((await F('engine',id)).ticks,asleep.ticks);
  await curtain.evaluate(el=>el.remove());
  await page.waitForFunction(([i,n])=>window.__floatModels.engine(i)?.drawn>n,[id,asleep.drawn]);
  console.log('OK: hidden view sleeps and resumes drawing');

  const canvas=page.locator('canvas[data-model-canvas]:visible').first();
  const supported=await canvas.evaluate(el=>{
    const ext=el.getContext('webgl2')?.getExtension('WEBGL_lose_context');
    if (!ext) return false;
    el.addEventListener('webglcontextlost',()=>setTimeout(()=>ext.restoreContext(),700),{once:true});
    ext.loseContext();
    return true;
  });
  if(supported){
    await page.waitForFunction(i=>window.__floatModels.engine(i)?.inFrame===false,id);
    const lost=await F('engine',id);
    await page.waitForTimeout(250);
    assert.equal((await F('engine',id)).ticks,lost.ticks);
    await page.waitForFunction(([i,n])=>{
      const e=window.__floatModels.engine(i);
      return e.inFrame && e.drawn>n+3 && e.work.triangles>0;
    },[id,lost.drawn]);
    assert.deepEqual((await F('sandboxState',id)).guests.map(g=>g.id),still.guests.map(g=>g.id));
    console.log('OK: WebGL restored with the same sandbox and models');
  } else console.log('SKIP: WebGL loss extension unavailable');
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
