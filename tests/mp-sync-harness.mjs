#!/usr/bin/env node
/**
 * 🛰️ MP_SYNC_HARNESS, headless:
 *   - the scripted 2-player session converges to 0 drift at 0%, 10% and 25% packet loss (with jitter + out-of-order);
 *   - stale deltas / snapshots are refused and don't touch state;
 *   - a forced sequence gap is spotted and repaired by a resync snapshot;
 *   - block chips: identical on server + both clients, broken at the 10% line, a shot at broken cover is refused;
 *   - skeletons never bleed and leave a bone pile; the owner rule on ring loadouts;
 *   - a forced desync is caught by the heartbeat checksum and repaired; same seed → same report;
 *   - MP_REPLICATION_SPEC covers all six channels for Fabric (mc-allin) and Unreal (UPROPERTY Replicated).
 *   node tests/mp-sync-harness.mjs
 */
import { register } from "node:module";
register("./lib/ts-resolve.mjs", import.meta.url);

const M = await import("../src/features/play/mpSyncHarness.ts");
const { MpSyncHarness, runStressTest, runDesyncDemo, MP_REPLICATION_SPEC, CHANNELS, CLIENTS, SCRIPT_CHIP_EXPECT, integrityAt, isSolid, checksum } = M;

let bad = 0;
const ok = (v, what, more = "") => { if (!v) bad++; console.log(v ? "ok  " : "FAIL", what, v ? "" : more); };
const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
const allMatch = (h) => CHANNELS.every((c) => CLIENTS.every((id) => same(h.client(id).state(c), h.serverState(c))));

/* ───────── convergence under loss ───────── */
const runs = {};
for (const [name, net] of [
  ["0% loss", { lossPct: 0, jitterMs: 0, reorderPct: 0 }],
  ["10% loss", { lossPct: 10, jitterMs: 40, reorderPct: 10 }],
  ["25% loss", { lossPct: 25, jitterMs: 60, reorderPct: 20 }],
]) {
  const { h, report: r } = runStressTest({ seed: 7, latencyMs: 80, ...net });
  runs[name] = { h, r };
  ok(r.settled && r.driftAfterSettle === 0, `${name}: settles to 0 drift`, JSON.stringify(h.driftDetail()));
  ok(allMatch(h), `${name}: host + peer state equal the server on all 6 channels`);
  ok(r.channels.every((c) => c.seq > 0 && c.bytesPerSec > 0), `${name}: every channel carried traffic`, JSON.stringify(r.channels.map((c) => [c.ch, c.seq, c.bytesPerSec])));
  ok(r.totalBytesPerSec > 0 && r.totalBytesPerSec < 20000, `${name}: bandwidth ${r.totalBytesPerSec} B/s (control ${r.controlBytesPerSec} B/s)`, r.totalBytesPerSec);
  ok(CLIENTS.every((id) => h.client(id).pending.length === 0), `${name}: every input acknowledged`);
  console.log(`     settle ${r.settleMs} ms, peak drift ${r.peakDrift}, dropped ${r.netStats.dropped}/${r.netStats.sent}, reordered ${r.netStats.reordered}, resyncs ${r.channels.reduce((a, c) => a + c.snapshotsApplied, 0)}`);
}
{
  const z = runs["0% loss"].r;
  ok(z.netStats.dropped === 0 && z.channels.every((c) => c.snapshotsApplied === 0 && c.staleRejected === 0), "0% loss, no jitter: nothing dropped, no resync needed, nothing stale");
  const q = runs["25% loss"].r;
  ok(q.netStats.dropped > 0 && q.netStats.reordered > 0, "25% loss: packets really were dropped and delivered out of order", JSON.stringify(q.netStats));
  ok(q.channels.some((c) => c.gapsDetected > 0) && q.channels.some((c) => c.snapshotsApplied > 0), "25% loss: gaps detected and repaired by snapshots");
  ok(runs["10% loss"].r.channels.some((c) => c.outOfOrderBuffered > 0), "10% loss: out-of-order deltas were parked, not applied early");
}

/* ───────── stale delta rejection ───────── */
{
  const h = new MpSyncHarness({ seed: 3, latencyMs: 30, jitterMs: 0 });
  h.input("host", { ch: "doom_boss", op: "hit", dmg: 40 });
  h.step(400);
  h.input("host", { ch: "doom_boss", op: "hit", dmg: 40 });
  h.step(400);
  const host = h.client("host"), seq = host.ch.doom_boss.seq;
  ok(seq >= 2 && host.state("doom_boss").hp === 920, "boss HP 1000 → 920 reached the host", JSON.stringify([seq, host.state("doom_boss").hp]));
  const before = JSON.stringify(host.state("doom_boss")), stale0 = h.stats.doom_boss.staleRejected;
  host.receive({ t: "d", ch: "doom_boss", seq: 1, set: { hp: 5 }, sum: 0 });
  host.receive({ t: "d", ch: "doom_boss", seq, set: { hp: 5 }, sum: 0 });
  host.receive({ t: "s", ch: "doom_boss", seq: seq - 1, state: { hp: 5 }, sum: 0 });
  ok(h.stats.doom_boss.staleRejected === stale0 + 3, "old + duplicate deltas and an older snapshot are rejected as stale", h.stats.doom_boss.staleRejected - stale0);
  ok(JSON.stringify(host.state("doom_boss")) === before && host.ch.doom_boss.seq === seq, "stale packets left the host's state untouched");
}

/* ───────── gap → resync snapshot ───────── */
{
  const h = new MpSyncHarness({ seed: 4, latencyMs: 40, jitterMs: 10 });
  h.step(300);
  h.blackout("host", 400); // everything to the host vanishes for 400 ms
  for (let i = 0; i < 6; i++) { h.input("peer", { ch: "doom_boss", op: "hit", dmg: 10 }); h.step(50); }
  h.step(200);
  const behind = h.driftDetail().find((d) => d.client === "host" && d.ch === "doom_boss");
  ok(!!behind && behind.seqBehind > 0, "blackout leaves the host behind on doom_boss", JSON.stringify(h.driftDetail()));
  h.input("peer", { ch: "doom_boss", op: "hit", dmg: 10 }); // the next delta arrives over a hole
  h.paused = true;
  const ms = h.settle(3000);
  ok(ms >= 0 && h.drift() === 0, `host recovered in ${ms} ms`, JSON.stringify(h.driftDetail()));
  ok(h.stats.doom_boss.gapsDetected > 0 || h.stats.doom_boss.resyncRequests > 0, "the gap was detected", JSON.stringify(h.stats.doom_boss));
  ok(h.stats.doom_boss.snapshotsApplied > 0, "and repaired with a resync snapshot", JSON.stringify(h.stats.doom_boss));
  ok(h.client("host").state("doom_boss").hp === 930 && h.client("peer").state("doom_boss").hp === 930, "both players see Doom at 930 HP");
}

/* ───────── 10% block-chip parity ───────── */
for (const name of ["0% loss", "25% loss"]) {
  const { h, r } = runs[name];
  const srv = h.serverState("block_chips");
  const bad1 = SCRIPT_CHIP_EXPECT.filter((e) => integrityAt(srv, e.x, e.y, e.z) !== e.integrity
    || CLIENTS.some((id) => integrityAt(h.client(id).state("block_chips"), e.x, e.y, e.z) !== e.integrity));
  ok(bad1.length === 0, `${name}: block chips 100→70→40→broken identical on server, host and peer`, JSON.stringify(bad1));
  ok(CLIENTS.every((id) => !isSolid(h.client(id).state("block_chips"), 3, 64, 5) && isSolid(h.client(id).state("block_chips"), 20, 64, 5)),
    `${name}: broken cover is gone for both players, chipped cover still stands`);
  ok(r.rejected.phantomChips === 1, `${name}: the shot at already-broken cover was refused (no phantom cover)`, JSON.stringify(r.rejected));
}
ok(same(runs["0% loss"].h.serverState("block_chips"), runs["25% loss"].h.serverState("block_chips")), "block-chip result is the same at 0% and 25% loss");
{
  const h = runs["0% loss"].h;
  const stats = h.stats.block_chips;
  ok(stats.deltasSent < 15, `block chips: the 12-block burst rode in batched chunk deltas (${stats.deltasSent} deltas total)`, stats.deltasSent);
}

/* ───────── wounds, ring owner rule, boss ───────── */
{
  const h = runs["25% loss"].h;
  for (const id of CLIENTS) {
    const w = h.client(id).state("mob_wounds");
    ok(w["skeleton_1.blood"] === false && w["skeleton_1.bones"] === true, `${id}: skeleton has no blood and left a bone pile`, JSON.stringify([w["skeleton_1.blood"], w["skeleton_1.bones"]]));
    ok(w["zombie_1.blood"] === true, `${id}: zombie bleeds`);
  }
  const ring = h.client("host").state("ring_loadout");
  ok(ring["peer.corps"] === "violet" && ring["host.corps"] === "green", "peer switched to violet; the bogus corps was refused", JSON.stringify(ring));
  ok(runs["25% loss"].r.rejected.invalid >= 1, "invalid inputs counted", JSON.stringify(runs["25% loss"].r.rejected));
  const b = h.client("peer").state("doom_boss");
  ok(b["anchor.a"] === "broken" && b["anchor.b"] === "broken", "both players broke one anchor each, seen by the peer", JSON.stringify(b));
  ok(b.phase === 3 && b["cap.left"] === "broken" && b["cap.right"] === "broken" && b.stagger === true, "phase 3: both capacitors broken → co-op stagger on both screens", JSON.stringify(b));
}
{
  const h = new MpSyncHarness({ seed: 8, lossPct: 20, jitterMs: 40, reorderPct: 10 });
  h.input("host", { ch: "mob_wounds", mob: "zombie_1", kind: "zombie", zone: "legs", dmg: 45, vx: 3, vz: -2 });
  h.step(300);
  const mid = h.client("peer").state("mob_wounds");
  h.step(1500); h.paused = true; h.settle(3000);
  const end = CLIENTS.map((id) => h.client(id).state("mob_wounds"));
  ok(mid["zombie_1.down"] === true, "45 to the legs knocks the zombie down for the peer too");
  ok(end.every((w) => w["zombie_1.fall.x"] === 0 && w["zombie_1.fall.z"] === 0), "momentum fall vector bleeds off to rest on both clients", JSON.stringify(end.map((w) => [w["zombie_1.fall.x"], w["zombie_1.fall.z"]])));
}
{
  const h = new MpSyncHarness({ seed: 9 });
  h.client("host").queue({ ch: "ring_loadout", key: "power", value: 250 });
  h.step(600);
  ok(h.serverState("ring_loadout")["host.power"] === 100 && h.client("peer").state("ring_loadout")["host.power"] === 100, "ring power clamps to 100 on the server and the peer sees it");
}

/* ───────── forced desync → heartbeat checksum → recovery ───────── */
for (const ch of ["doom_boss", "block_chips", "mob_wounds"]) {
  const d = runDesyncDemo({ seed: 5, ch, lossPct: 10 });
  ok(d.driftAtCorrupt === 1, `${ch}: corrupting the peer's copy registers as drift`, d.driftAtCorrupt);
  ok(d.detectedMs > 0 && d.detectedMs <= 1000, `${ch}: heartbeat checksum caught it in ${d.detectedMs} ms`, d.detectedMs);
  ok(d.recoveredMs > 0 && d.driftAfter === 0, `${ch}: repaired in ${d.recoveredMs} ms, drift back to 0`, JSON.stringify(d.h.driftDetail()));
}

/* ───────── determinism ───────── */
{
  const a = runStressTest({ seed: 11, lossPct: 15, jitterMs: 50, reorderPct: 15 }).report;
  const b = runStressTest({ seed: 11, lossPct: 15, jitterMs: 50, reorderPct: 15 }).report;
  ok(JSON.stringify(a) === JSON.stringify(b), "same seed + settings → byte-identical report");
  ok(checksum({ a: 1, b: "x" }) === checksum({ b: "x", a: 1 }) && checksum({ a: 1 }) !== checksum({ a: "1" }), "checksum ignores key order but not value types");
}

/* ───────── replication spec ───────── */
{
  const S = MP_REPLICATION_SPEC;
  ok(S.channels.length === 6 && CHANNELS.every((c) => S.channels.some((s) => s.channel === c)), "spec covers all 6 channels");
  ok(S.channels.every((s) => s.hz > 0 && s.fields.length > 0 && s.authority.length > 0), "every channel has a rate, fields and an authority rule");
  ok(S.channels.every((s) => Object.values(s.fabric).every((p) => p.startsWith("mc-allin:"))), "every Fabric packet is in the mc-allin namespace");
  ok(S.channels.every((s) => s.unreal.property.includes("ReplicatedUsing=OnRep_") && s.fields.every((f) => f.ue.startsWith("UPROPERTY(Replicated)"))), "every field maps to an Unreal UPROPERTY(Replicated)");
  ok(JSON.parse(JSON.stringify(S)).channels.length === 6, "spec is plain JSON (copyable)");
}

console.log(bad ? `\n${bad} FAILED` : "\nall mp-sync-harness checks passed");
process.exit(bad ? 1 : 0);
