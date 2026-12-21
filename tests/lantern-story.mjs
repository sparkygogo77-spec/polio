#!/usr/bin/env node
/**
 * 📖 LANTERN_STORY_CAMPAIGN, headless:
 *   - 5 acts, Earth → Moon → Doom, every step named as briefed; graph sane (deps exist, same act, no cycles);
 *   - full start-to-end clear via Lantern Flight AND via the 2-seat Apollo Lander (solo seat 2 = autopilot);
 *   - zero dead ends: 300 seeded random play-throughs (1–4 players, joins/leaves, route flips, rewinds) never get stuck;
 *   - Act 2 one-of group (expose MIB OR Knight/Wizard ally); Act 3 route lock;
 *   - co-op steps need two hands, but a partner dropping out never strands the one left;
 *   - mid-act drop-in catch-up, cutscenes wait for everyone (late joiners skip, timeout fallback), 4-player cap, host hand-off;
 *   - checkpoint rewind safety (flags from done-set, meta unlocks kept, host only);
 *   - snapshot round-trip; stale / foreign / tampered / wrong-version refused;
 *   - Unreal Quest DataAssets + GameplayTags + Fabric packets in STORY_CAMPAIGN_SIM_SPEC.
 *   node tests/lantern-story.mjs
 */
import { register } from "node:module";
register("./lib/ts-resolve.mjs", import.meta.url);

const L = await import("../src/features/play/lanternStory.ts");
const {
  StoryCampaign, ACTS, OBJECTIVES, OBJECTIVE_BY_ID, exportStorySnapshot, applyStorySnapshot, STORY_CAMPAIGN_SIM_SPEC,
  STORY_SNAPSHOT_VERSION, MAX_PLAYERS, CUTSCENE_TIMEOUT_TICKS, catchUpFor, flagsOf,
} = L;

let bad = 0;
const ok = (v, what, more = "") => { if (!v) bad++; console.log(v ? "ok  " : "FAIL", what, v ? "" : more); };

/** Everyone connected presses "continue" on the cutscene. */
const watch = (c) => { for (const p of c.connected()) c.ackCutscene(p.id); };
/** Play every open step with every connected player until victory (or stuck). Returns the order steps finished in. */
const playOut = (c, route = "flight", max = 400) => {
  const order = [];
  for (let i = 0; i < max && !c.s.victory; i++) {
    watch(c);
    if (c.s.core.act === 3 && !c.s.core.choices.ascent) c.chooseAscent(c.connected()[0].id, route);
    const open = c.available();
    if (!open.length) { if (c.stuck()) return { order, stuck: true }; continue; }
    const id = open[0];
    for (const p of c.connected()) {
      const r = c.contribute(p.id, id);
      for (const e of r.events) if (e.type === "done") order.push(e.id);
      if (c.isDone(id)) break;
    }
  }
  return { order, stuck: !c.s.victory };
};

/* ───────── shape ───────── */
{
  ok(ACTS.length === 5 && ACTS.map((a) => a.id).join() === "1,2,3,4,5", "5 acts in order");
  ok(ACTS.map((a) => a.name).join("|") === "Ring Awakening|Village Threat & MIB Alert|Ascent to the Moon|Monolith Crater Defense|The Iron Sovereign", "act names", ACTS.map((a) => a.name).join("|"));
  ok(ACTS[0].place === "Earth" && ACTS[2].place === "Moon" && ACTS[4].place === "Doom Ravine", "Earth → Moon → Doom");
  const labels = OBJECTIVES.map((d) => d.label).join(" / ");
  for (const word of ["Green Lantern Ring", "Ring Lab calibration", "construct shield", "emerald beam", "town alarm", "MIB agents", "Loyal Knight or Wizard", "extraction",
    "containment bubble", "Apollo Lunar Lander", "Retro-burn", "0.22G Lunar Stalker ridge", "Monolith", "Stalker waves", "Doom coordinates", "Twin Beams", "Mountain Lift", "Monarch Nova"])
    ok(labels.includes(word), `step mentions "${word}"`);
  let sane = true;
  for (const d of OBJECTIVES) for (const a of [...d.after, ...(d.afterAny ?? [])]) {
    const dep = OBJECTIVE_BY_ID[a];
    if (!dep || dep.act !== d.act || OBJECTIVES.indexOf(dep) >= OBJECTIVES.indexOf(d)) sane = false;
  }
  ok(sane, "every dependency exists, is in the same act and comes earlier (no cycles)");
  ok(new Set(OBJECTIVES.map((d) => d.tag)).size === OBJECTIVES.length, "unique GameplayTags");
  for (const a of ACTS) ok(OBJECTIVES.some((d) => d.act === a.id && !d.after.length && !d.afterAny && !d.route), `act ${a.id} has an open first step`);
}

/* ───────── full clear: Lantern Flight, solo ───────── */
{
  const c = new StoryCampaign({ host: "J" });
  ok(c.s.cutscene?.id === "cs_ring_falls", "intro cutscene plays at start");
  ok(!c.contribute("J", "a1_find_ring").ok && c.contribute("J", "a1_find_ring").reason === "cutscene", "can't play through a cutscene");
  const { order, stuck } = playOut(c, "flight");
  ok(!stuck && c.s.victory, "solo Lantern Flight: campaign won", JSON.stringify({ act: c.s.core.act, open: c.available() }));
  ok(order.includes("a3_flight_bubble") && order.includes("a3_flight_land") && !order.includes("a3_lander_board"), "flight route steps used, lander skipped");
  ok(order.indexOf("a1_find_ring") === 0 && order[order.length - 1] === "a5_victory", "starts at the ring, ends at Doom's fall");
  ok(order.indexOf("a5_twin_beams") < order.indexOf("a5_mountain_lift") && order.indexOf("a5_mountain_lift") < order.indexOf("a5_monarch_nova"), "Doom phases 1 → 2 → 3");
  const f = c.flags();
  ok(f.ringBearer && f.onMoon && f.doomCoords && f.doomDefeated && f.synergyLevel === 2, "flags: ring, moon, coordinates, Doom down, synergy 2", JSON.stringify(f));
  ok(c.s.meta.newGamePlus && c.s.meta.bossReplay && c.s.meta.clears === 1, "victory unlocks New Game+ and Boss Replay");
  ok(c.available().length === 0 && !c.stuck(), "after victory: nothing open, not 'stuck'");
  const br = c.startBossReplay("J");
  ok(br.ok && c.s.core.act === 5 && c.s.mode === "boss_replay" && c.flags().doomCoords, "Boss Replay jumps to Act 5 with the kit");
  watch(c);
  ok(c.available().join() === "a5_twin_beams", "boss replay opens on Phase 1");
  const ng = c.startNewGamePlus("J");
  ok(ng.ok && c.s.core.act === 1 && c.s.meta.ngPlus === 1 && c.s.meta.bossReplay, "New Game+ restarts at Act 1, keeps unlocks");
}

/* ───────── full clear: Apollo Lander, 2 players, then solo autopilot ───────── */
{
  const c = new StoryCampaign({ host: "J" });
  c.join("Sam");
  const { order, stuck } = playOut(c, "lander");
  ok(!stuck && c.s.victory, "co-op Apollo Lander: campaign won");
  ok(order.includes("a3_lander_board") && order.includes("a3_lander_burn") && !order.includes("a3_flight_bubble"), "lander route steps used, flight skipped");
  ok(c.s.checkpoints.some((k) => k.label.includes("Retro-burn")), "checkpoint after the retro-burn touchdown");

  const solo = new StoryCampaign({ host: "J" });
  const r = playOut(solo, "lander");
  ok(!r.stuck && solo.s.victory, "solo Apollo Lander also completes");
  const s2 = new StoryCampaign({ host: "J" });
  ok(s2.landerSeats().join() === "J,autopilot", "solo lander: seat 2 is autopilot");
}

/* ───────── Act 2 one-of group, Act 3 route lock ───────── */
{
  const c = new StoryCampaign({ host: "J" });
  watch(c);
  for (const id of ["a1_find_ring", "a1_calibrate", "a1_shield", "a1_beam"]) c.contribute("J", id);
  ok(c.s.core.act === 2, "Act 1 done → Act 2");
  watch(c);
  ok(c.available().join() === "a2_alarm", "Act 2 opens on the town alarm");
  ok(c.contribute("J", "a2_alarm", 1).ok && !c.isDone("a2_alarm"), "alarm takes 3 waves (1/3)");
  c.contribute("J", "a2_alarm", 5);
  ok(c.isDone("a2_alarm"), "alarm survived (progress clamps)");
  ok(c.available().sort().join() === "a2_ally,a2_expose_mib", "then: expose MIB OR team up with an ally");
  ok(!c.contribute("J", "a2_extract").ok, "can't extract before dealing with the MIB");
  const r = c.chooseAlly("J", "knight");
  ok(r.ok && c.isDone("a2_ally") && c.s.core.choices.ally === "knight", "Loyal Knight chosen, step done");
  ok(c.status("a2_expose_mib") === "group_closed" && c.contribute("J", "a2_expose_mib").reason === "group_closed", "MIB route closed by the ally route");
  c.contribute("J", "a2_extract");
  ok(c.s.core.act === 3, "extracted → Act 3");
  ok(c.available().length === 0 && !c.stuck(), "Act 3 waits on the route vote, not stuck");
  watch(c);
  ok(c.chooseAscent("J", "lander").ok && c.chooseAscent("J", "flight").ok && c.s.core.choices.ascent === "flight", "route can be flipped before it starts");
  ok(c.isDone("a3_choose"), "the vote completes the choose step");
  ok(c.contribute("J", "a3_lander_board").reason === "other_route", "other route's steps refused");
  c.contribute("J", "a3_flight_bubble", 40);
  ok(c.chooseAscent("J", "lander").ok && !c.s.core.progress.a3_flight_bubble, "switching mid-way drops the old route's half progress");
  c.contribute("J", "a3_lander_board");
  ok(c.routeLocked() && c.chooseAscent("J", "flight").reason === "route_locked", "route locks once a route step is done");
}

/* ───────── co-op hands & drop-out ───────── */
{
  const c = new StoryCampaign({ host: "J" });
  c.join("Sam");
  watch(c);
  playOutTo(c, 4);
  ok(c.s.core.act === 4, "reached Act 4 with two players");
  watch(c);
  c.contribute("J", "a4_channel");
  ok(!c.isDone("a4_channel") && c.s.core.progress.a4_channel.amount === 100, "channel full but one pair of hands isn't enough with 2 present");
  c.contribute("Sam", "a4_channel", 0);
  ok(c.isDone("a4_channel"), "partner joins the channel → done");
  c.contribute("J", "a4_waves");
  c.contribute("J", "a4_coords");
  ok(c.s.core.act === 5 && c.flags().doomCoords, "Doom coordinates decoded → Act 5");
  watch(c);
  c.contribute("J", "a5_twin_beams"); c.contribute("J", "a5_mountain_lift"); c.contribute("J", "a5_monarch_nova");
  ok(!c.isDone("a5_monarch_nova"), "Monarch Nova stagger waits for a second player");
  const lv = c.leave("Sam");
  ok(lv.ok && c.isDone("a5_monarch_nova"), "partner drops → the need shrinks → solo player not stranded");
  c.contribute("J", "a5_victory");
  ok(c.s.victory, "victory solo after the drop");
}
function playOutTo(c, act) {
  for (let i = 0; i < 200 && c.s.core.act < act; i++) {
    watch(c);
    if (c.s.core.act === 3 && !c.s.core.choices.ascent) c.chooseAscent("J", "flight");
    const id = c.available()[0]; if (!id) continue;
    for (const p of c.connected()) { c.contribute(p.id, id); if (c.isDone(id)) break; }
  }
}

/* ───────── drop-in, cutscenes, cap, host ───────── */
{
  const c = new StoryCampaign({ host: "J" });
  playOutTo(c, 3);
  watch(c);
  c.chooseAscent("J", "flight");
  c.contribute("J", "a3_flight_bubble", 50);
  const j = c.join("Rae");
  const rae = c.player("Rae");
  ok(j.ok && rae.joinedAct === 3 && rae.caughtUp.includes("lantern_ring") && rae.caughtUp.includes("construct_beam"), "mid-Act-3 drop-in gets the ring + constructs", JSON.stringify(rae?.caughtUp));
  ok(!rae.caughtUp.includes("doom_coordinates"), "…but not rewards from later acts");
  c.contribute("Rae", "a3_flight_bubble", 50);
  ok(c.isDone("a3_flight_bubble"), "late joiner finishes the bubble with J");
  // a cutscene waits for every connected player, late joiners skip it
  c.contribute("J", "a3_flight_land"); c.contribute("J", "a3_ridge");
  ok(c.s.core.act === 4 && c.s.cutscene?.id === "cs_monolith_wakes", "Act 4 cutscene playing");
  c.ackCutscene("J");
  ok(c.s.cutscene !== null, "cutscene waits for Rae");
  c.join("Kit");
  ok(c.s.cutscene.acks.includes("Kit"), "joiner during a cutscene skips it");
  c.ackCutscene("Rae");
  ok(c.s.cutscene === null, "everyone seen → cutscene over");
  c.join("Moe");
  ok(c.connected().length === MAX_PLAYERS && c.join("Extra").reason === "full", "4-player cap");
  c.leave("J");
  ok(c.player("Rae").host && !c.player("J").host, "host hands off when the host leaves");
  c.join("Sam");
  ok(c.join("J").ok === false, "J can't rejoin a full lobby");
  c.leave("Moe");
  const rj = c.join("J");
  ok(rj.ok && rj.events[0].rejoin && c.player("J").caughtUp.includes("moon_suit_0.22g"), "J rejoins with the moon kit");
  // timeout fallback: someone AFK never blocks the story
  const t = new StoryCampaign({ host: "J" });
  t.join("Afk");
  ok(t.s.cutscene.acks.includes("Afk"), "joiner during the intro skips it");
  t.ackCutscene("J");
  for (const id of ["a1_find_ring", "a1_calibrate", "a1_shield", "a1_beam"]) t.contribute("J", id);
  ok(t.s.core.act === 2 && t.s.cutscene?.id === "cs_town_alarm", "Act 2 cutscene starts");
  t.ackCutscene("J");
  ok(t.s.cutscene !== null, "AFK player holds the cutscene…");
  t.step(CUTSCENE_TIMEOUT_TICKS);
  ok(t.s.cutscene === null, "…until the timeout");
}

/* ───────── checkpoint rewind safety ───────── */
{
  const c = new StoryCampaign({ host: "J" });
  c.join("Sam");
  playOutTo(c, 4);
  const cps = c.s.checkpoints.map((k) => k.label);
  ok(cps[0].startsWith("Act 1") && cps.some((l) => l.startsWith("Act 3")) && cps.some((l) => l.includes("touchdown")), "checkpoints at act starts and key steps", cps.join(" | "));
  ok(c.rewind("Sam", 0).reason === "not_host", "only the host can rewind");
  ok(c.rewind("J", 999).reason === "bad_checkpoint", "unknown checkpoint refused");
  const act2 = c.s.checkpoints.find((k) => k.label.startsWith("Act 2"));
  const r = c.rewind("J", act2.idx);
  ok(r.ok && c.s.core.act === 2 && c.s.cutscene === null, "rewound to Act 2 start");
  ok(c.available().join() === "a2_alarm", "Act 2 open again");
  const f = c.flags();
  ok(f.ringBearer && !f.onMoon && !f.extracted && f.synergyLevel === 1, "flags match the rewound point (no stray Moon kit)", JSON.stringify(f));
  ok(c.player("Sam").connected && !c.player("Sam").caughtUp.includes("moon_suit_0.22g"), "teammates kept and their kit re-synced");
  ok(c.s.checkpoints.every((k) => k.idx <= act2.idx), "later checkpoints dropped");
  ok(c.s.core.choices.ascent === null && !c.routeLocked(), "route choice re-opens after rewinding before Act 3");
  const { stuck } = playOut(c, "lander");
  ok(!stuck && c.s.victory, "campaign still completes after rewind (other route)");
  c.rewind("J", 0);
  ok(c.s.meta.bossReplay && c.s.meta.clears === 1 && !c.s.victory, "rewind after victory keeps the meta unlocks");
}

/* ───────── zero dead ends: seeded chaos ───────── */
{
  let seed = 1234567;
  const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  let stuckRuns = 0, wins = 0, flight = 0, lander = 0;
  const names = ["J", "Sam", "Rae", "Kit", "Moe"];
  for (let run = 0; run < 300; run++) {
    const c = new StoryCampaign({ host: "J" });
    for (let i = 0; i < 1 + Math.floor(rnd() * 3); i++) c.join(pick(names));
    let rewinds = 0;
    for (let step = 0; step < 3000 && !c.s.victory; step++) {
      if (!c.connected().length) c.join(pick(names));
      if (c.stuck()) { stuckRuns++; console.log("  stuck at", c.s.core.act, JSON.stringify(c.s.core)); break; }
      const roll = rnd(), who = pick(c.connected()).id;
      if (roll < 0.04) c.join(pick(names));
      else if (roll < 0.07 && c.connected().length > 1) c.leave(who);
      else if (roll < 0.075 && rewinds < 2) { const h = c.connected().find((p) => p.host); if (h && c.s.checkpoints.length) { c.rewind(h.id, pick(c.s.checkpoints).idx); rewinds++; } }
      else if (roll < 0.2) c.ackCutscene(who);
      else if (roll < 0.25) c.chooseAscent(who, rnd() < 0.5 ? "flight" : "lander");
      else if (roll < 0.27) c.chooseAlly(who, rnd() < 0.5 ? "knight" : "wizard");
      else if (roll < 0.3) c.step(60);
      else { const open = c.available(); if (open.length) c.contribute(who, pick(open), rnd() < 0.5 ? undefined : 1 + rnd() * 40); }
    }
    if (c.s.victory) { wins++; if (c.s.core.done.includes("a3_flight_land")) flight++; if (c.s.core.done.includes("a3_lander_burn")) lander++; }
  }
  ok(stuckRuns === 0, "300 random co-op runs: never stuck (incl. rewinds to act-final checkpoints)", `${stuckRuns} stuck`);
  ok(wins === 300, "300 random co-op runs: all reach victory", `${wins} wins`);
  ok(flight > 20 && lander > 20, `both routes won in chaos (flight ${flight}, lander ${lander})`);
}

/* ───────── snapshots ───────── */
{
  const server = new StoryCampaign({ campaignId: "camp-7", host: "J" });
  server.join("Sam");
  playOutTo(server, 3);
  watch(server);
  server.chooseAscent("Sam", "lander");
  server.contribute("J", "a3_lander_board");
  ok(!server.isDone("a3_lander_board"), "boarding needs both crew when two are present");
  server.contribute("Sam", "a3_lander_board");
  const snap = exportStorySnapshot(server);
  const size = JSON.stringify(snap).length;
  ok(size < 6000, `snapshot is compact (${size} bytes)`);
  const client = new StoryCampaign({ campaignId: "camp-7" });
  const a = applyStorySnapshot(client, snap);
  ok(a.ok, "client applies server snapshot", a.reason);
  ok(JSON.stringify(exportStorySnapshot(client)) === JSON.stringify(snap), "round-trip is exact");
  ok(client.s.core.act === 3 && client.s.core.choices.ascent === "lander" && client.available().join() === server.available().join(), "client sees same act, route and open steps");
  ok(client.landerSeats().join() === "J,Sam", "both lander seats synced");
  ok(client.player("Sam").caughtUp.includes("lantern_ring"), "client rebuilds catch-up kit");
  // the client keeps playing in lock-step with the server
  server.contribute("J", "a3_lander_burn", 100);
  applyStorySnapshot(client, exportStorySnapshot(server));
  ok(client.isDone("a3_lander_burn") && client.flags().onMoon, "next snapshot: touchdown synced");
  ok(applyStorySnapshot(client, snap).reason === "stale", "older snapshot refused (stale)");
  ok(applyStorySnapshot(new StoryCampaign({ campaignId: "other" }), snap).reason === "foreign", "other campaign refused");
  const tampered = { ...snap, d: [...snap.d, "a5_victory"] };
  ok(applyStorySnapshot(new StoryCampaign({ campaignId: "camp-7" }), tampered).reason === "checksum", "tampered snapshot refused (checksum)");
  ok(applyStorySnapshot(new StoryCampaign({ campaignId: "camp-7" }), { ...snap, v: 99 }).reason === "version", "wrong version refused");
  // determinism: same calls → same snapshot
  const mk = () => { const c = new StoryCampaign({ host: "J" }); c.join("Sam"); playOut(c, "flight"); return JSON.stringify(exportStorySnapshot(c)); };
  ok(mk() === mk(), "deterministic: identical runs give identical snapshots");
}

/* ───────── helpers stay pure ───────── */
{
  const core = { act: 4, done: [], progress: {}, choices: { ascent: "flight", ally: null } };
  ok(catchUpFor(core).includes("moon_suit_0.22g") && !catchUpFor(core).includes("doom_coordinates"), "catch-up for Act 4: moon kit, no coords yet");
  ok(flagsOf(core).synergyLevel === 1, "synergy 1 before the Monolith");
}

/* ───────── Unreal / Fabric spec ───────── */
{
  const S = STORY_CAMPAIGN_SIM_SPEC;
  ok(S.name === "LANTERN_STORY_CAMPAIGN" && S.version === STORY_SNAPSHOT_VERSION && S.authority === "server", "spec header");
  ok(S.unreal.questDataAssets.length === 5 && S.unreal.questDataAssets.every((q) => q.asset.startsWith("DA_Quest_Act") && q.objectives.length >= 3), "5 Quest DataAssets with objectives");
  ok(S.unreal.questDataAssets.reduce((n, q) => n + q.objectives.length, 0) === OBJECTIVES.length, "every objective exported");
  ok(OBJECTIVES.every((d) => S.unreal.gameplayTags.includes(d.tag)) && S.unreal.gameplayTags.includes("Quest.Unlock.BossReplay"), "GameplayTags cover every step + unlocks");
  ok(S.unreal.replicated.fields.length >= 8 && S.unreal.replicated.rpcs.some((r) => r.startsWith("Server_Contribute")), "replicated fields + server RPCs");
  ok(S.fabric.packets.some((p) => p.id === "lantern:story_snapshot_s2c") && S.fabric.advancements.length === OBJECTIVES.length, "Fabric packets + advancements");
  ok(S.rules.moonGravity === 0.22, "0.22G recorded");
  ok(JSON.parse(JSON.stringify(S)).unreal.questDataAssets[2].objectives.some((o) => o.route === "lander"), "spec is plain JSON (routes survive)");
}

console.log(bad ? `\n${bad} FAILED` : "\nall lantern-story checks passed");
process.exit(bad ? 1 : 0);
