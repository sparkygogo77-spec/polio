import "./lib/ts-resolve.mjs";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { registerPreview } from "../scripts/local-builder.mjs";
import { startHelperServer } from "../helper/server/server.ts";
import { Pairing } from "../helper/server/pairing.ts";

const dir = mkdtempSync(join(tmpdir(), "connected-workspace-"));
const lanes = join(dir, "lanes.json");
const file = join(dir, "sessions", "test-servers.json");
const read = () => JSON.parse(readFileSync(file, "utf8"));
const write = data => writeFileSync(file, JSON.stringify(data));
const origin = "http://127.0.0.1:3000";
const unregister = registerPreview(lanes);
const helper = await startHelperServer({
  runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) },
  pairing: new Pairing({ show() {} }), port: 0, builderOrigin: "https://polio-two.vercel.app",
  lanes: { file: lanes, beats: join(dir, "beats") },
});
const get = (path, from = origin) => fetch("http://127.0.0.1:" + helper.port + path, { headers: { origin: from } });
try {
  assert.equal((await get("/health")).headers.get("access-control-allow-origin"), origin);
  assert.equal((await get("/lanes/all-pc")).status, 403);
  assert.ok((await get("/dock", "")).status === 403);
  const dock = await fetch("http://127.0.0.1:" + helper.port + "/dock");
  assert.ok(dock.headers.get("content-security-policy").includes(origin));
  const other = { id: "other", url: "http://127.0.0.1:3222/other" };
  write({ items: [...read().items,other], extra: 1 });
  unregister();
  assert.deepEqual(read(), {items:[other],extra:1});
  assert.equal((await get("/health")).status,403);
  assert.equal((await get("/health","http://127.0.0.1:3222")).status,200);
  const release = registerPreview(lanes);
  const child = spawn(process.execPath, ["-e", "process.stdin.resume()"], {windowsHide:true});
  try {
    const data = read();
    data.items[0].ownerPid = child.pid;
    write(data);
    release();
    assert.equal((await get("/health")).status,200);
  } finally {
    const done = once(child, "exit");
    child.stdin.end();
    await done;
  }
  assert.equal((await get("/health")).status,403, "cached access expires with the owner");
  write({items:[{id:"local-builder-workspace",url:origin + "/workspace"}]});
  assert.equal((await get("/health")).status,403, "ownerless workspace must not retain access");
  write({items:null});
  assert.throws(()=>registerPreview(lanes));
  assert.deepEqual(read(),{items:null});
} finally {
  await helper.close();
  rmSync(dir,{recursive:true,force:true});
}
const { predictOptimizationGains, computeDelta, formatChange } = await import("../src/systems/pc-benchmark-hud/predictor.ts");
const { loadLocalBench } = await import("../src/systems/pc-benchmark-hud/store.ts");
assert.deepEqual([0,-0,1,-1,0.2].map(formatChange),["0","0","-1","+1","-0.2"]);
const point = { totalProcesses: 100, usedRamMB: 1024, totalRamMB: 2048, ramPct:50, totalCpuPct:10, worthyProcs:2, worthyRamMB:30 };
assert.equal(computeDelta(point,{...point,totalProcesses:null}),null);
assert.equal(computeDelta(point,{...point,usedRamMB:1023}).ramSavedMB,1);
for (const bad of [NaN,Infinity,-Infinity,null,-1]) {
  const pred = predictOptimizationGains(bad,bad,[null,{before:point,delta:null}],{processes:bad,ramMB:bad});
  assert.equal(pred.predictedRamSavedMB,0);
  assert.equal(pred.predictedProcsSaved,0);
  assert.equal(pred.sampleCount,0);
}
globalThis.window = { localStorage:{ getItem:key=>JSON.stringify({before:key.endsWith(".live")?point:{},history:null}) } };
assert.deepEqual(loadLocalBench(),{before:null,after:null,history:[]});
assert.deepEqual(loadLocalBench("live").before,point);
const tray = readFileSync("helper/install/tray.ps1","utf8");
assert.match(tray,/finally\s*\{\s*foreach \(var p in procs\) p\.Dispose\(\)/);
assert.match(tray,/micWindows\.Enqueue\(GetForegroundWindow\(\)\)/);
assert.match(tray,/GetForegroundWindow\(\) != original\) return/);
assert.match(tray,/MicOn && id == 0x4147/);
assert.match(tray,/Set-Content -LiteralPath \$micFlag[^}]+} catch \{\s*\[void\]\$clipKey.SetMic\(\$false\)/);
assert.match(tray,/\$micItem.Checked -and -not \$clipKey.MicOn/);
for (const patch of [{totalRamMB:0},{totalCpuPct:101},{ramPct:101},{usedRamMB:4096}]) {
  assert.equal(computeDelta(point,{...point,...patch}),null);
}
const { loadHudConfig } = await import("../src/systems/pc-benchmark-hud/store.ts");
window.localStorage.getItem = () => JSON.stringify({corner:{},compact:"false",ramGauge:false});
assert.equal(loadHudConfig().corner,"bottom-right");
assert.equal(loadHudConfig().compact,false);
assert.equal(loadHudConfig().ramGauge,false);
assert.doesNotMatch(readFileSync("src/app/workspace/page.tsx","utf8"),/47830\/ping/);
const { LocalPing } = await import("../src/app/document.tsx");
process.env.POLIO_LOCAL_BUILDER = "0";
assert.equal(LocalPing(),null);
process.env.POLIO_LOCAL_BUILDER = "1";
assert.match(LocalPing().props.dangerouslySetInnerHTML.__html,/47830\/ping/);
const { WHATS_NEW } = await import("../src/features/whatsnew/registry.ts");
const workspace = WHATS_NEW.filter(e=>e.id==="c223-workspace-bmw-hud-router");
assert.equal(workspace.length,1);
assert.match(workspace[0].text,/5 workspace layouts/);
assert.match(readFileSync("src/core/shell/TopBar.tsx","utf8"),/data-topbar-pages/);
const sessions = mkdtempSync(join(tmpdir(),"workspace-api-"));
try {
  process.env.LANES_FILE = join(sessions,"lanes.json");
  delete process.env.LIVE_CALL_FILE;
  delete process.env.COORD_ROUTER_FILE;
  const call = await import("../src/app/api/live-call/route.ts");
  const router = await import("../src/app/api/coord-router/route.ts");
  const req = (body,headers={}) => new Request(origin,{headers:{host:"127.0.0.1:3000","x-forwarded-for":"127.0.0.1",...headers},
    ...(body === undefined ? {} : {method:"POST",body:JSON.stringify(body)})});
  const post = (route,body) => route.POST(req(body));
  // Who counts as this PC. Next fills x-forwarded-for from the socket when the caller sent none.
  const { localSession } = await import("../src/app/api/workspace-session.ts");
  const own = {host:"127.0.0.1:3000","x-forwarded-host":"127.0.0.1:3000","x-forwarded-for":"127.0.0.1"};
  const asks = (headers,env={}) => {
    const before = {...process.env};
    Object.assign(process.env,env);
    try { return localSession(new Request(origin,{headers:{...own,...headers}})); }
    finally { for (const k of Object.keys(env)) { if (k in before) process.env[k] = before[k]; else delete process.env[k]; } }
  };
  const wrong = [];
  const expect = (name,want,...args) => { if (asks(...args) !== want) wrong.push(name); };
  expect("own page",true,{origin,"sec-fetch-site":"same-origin"});
  expect("own page on localhost",true,{host:"localhost:3000","x-forwarded-host":"localhost:3000","x-forwarded-for":"::1",origin:"http://localhost:3000"});
  expect("no Origin, from this PC",true,{});
  expect("DNS rebinding",false,{host:"evil.test:3000","x-forwarded-host":"evil.test:3000",origin:"http://evil.test:3000","sec-fetch-site":"same-origin"});
  expect("another site's page",false,{origin:"https://evil.test"});
  expect("another local port's page",false,{"sec-fetch-site":"same-site"});
  expect("Host says localhost, caller is on the network",false,{"x-forwarded-for":"192.168.1.50"});
  expect("proxy chain with an outside caller",false,{"x-forwarded-for":"127.0.0.1, 203.0.113.9"});
  expect("tunnel that rewrites Host",false,{"x-forwarded-host":"demo.tunnel.test"});
  expect("Forwarded header",false,{forwarded:"for=203.0.113.9"});
  expect("deployed build",false,{},{NODE_ENV:"production"});
  expect("deployed build with the local flag set",false,{},{NODE_ENV:"production",POLIO_LOCAL_BUILDER:"1"});
  expect("server not started by the local launcher",false,{},{POLIO_LOCAL_BUILDER:"0"});
  assert.deepEqual(wrong,[],"localSession answered these wrongly");
  assert.equal(localSession(new Request(origin,{headers:{host:"127.0.0.1:3000"}})),false,"unknown caller address");
  for (const route of [call,router]) {
    for (const headers of [{host:"remote.test"},{origin:"https://remote.test"},{"sec-fetch-site":"cross-site"}]) {
      assert.equal((await route.GET(req(undefined,headers))).status,403);
      assert.equal((await route.POST(req({action:"clear"},headers))).status,403);
    }
    assert.equal((await post(route,null)).status,400);
    assert.equal((await post(route,{action:"unknown",text:"bad"})).status,400);
  }
  assert.equal((await post(call,{action:"append",text:"hello",speaker:"J"})).status,200);
  const log = join(sessions,"sessions","live-call.json");
  const data = JSON.parse(readFileSync(log,"utf8"));
  writeFileSync(log,JSON.stringify({...data,active:false,waitingOnJ:["keep"],entries:[null,{},...data.entries]}));
  assert.deepEqual((await (await call.GET(req())).json()).entries,data.entries);
  assert.deepEqual(await (await post(call,{action:"clear"})).json(),{ok:true,active:false,waitingOnJ:["keep"],entries:[]});
  assert.equal((await post(router,{target:"invalid",text:"test"})).status,400);
  const first = (await (await post(router,{text:"Astra verify before Opus"})).json()).task;
  assert.equal(first.target,"astra");
  const queue = join(sessions,"sessions","coord-router-queue.json");
  writeFileSync(queue,JSON.stringify({tasks:[null,{},first]}));
  assert.deepEqual((await (await router.GET(req())).json()).tasks,[first]);
  const status = (id,status) => post(router,{action:"status",id,status});
  assert.equal((await status(first.id,{})).status,400);
  assert.equal((await status("missing","running")).status,404);
  await status(first.id,"running");
  const jobs = await Promise.all(Array.from({length:24},(_,i)=>post(router,{text:"test "+i,target:"opus"})));
  const last = await jobs.at(-1).json();
  assert.equal(last.tasks.length,25);
  assert.equal(last.task.target,"opus");
  assert.equal((await post(router,{text:"overflow"})).status,409);
  await status(last.task.id,"done");
  const updated = await (await post(router,{text:"next"})).json();
  assert.equal(updated.tasks[0].status,"running");
  assert.equal(updated.tasks.length,25);
  assert.ok(!updated.tasks.some(t=>t.id===last.task.id));
  writeFileSync(queue,"{");
  await assert.rejects(post(router,{text:"keep unreadable queue"}));
  assert.equal(readFileSync(queue,"utf8"),"{");
} finally { rmSync(sessions,{recursive:true,force:true}); }
console.log("Call and router isolation, validation, concurrent requests and backlog passed");
console.log("Workspace preview lifecycle, benchmark inputs and tray guards passed");
