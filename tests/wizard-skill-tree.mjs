#!/usr/bin/env node
/**
 * 🧙 WIZARD_SKILL_TREE_AND_COOP_SPELLS, headless:
 *   - 3 branches × 6 nodes, 3 tiers, names as briefed; prerequisites + level gates lock nodes;
 *   - XP → levels → skill points; spending; respec refunds everything (cooldowns kept);
 *   - mana cost, mana regen, cooldowns (and rank shortening them);
 *   - co-op Lantern synergy: an ALLY channelling boosts Ward Dome + Shatter Lance; you alone don't; Resonance adds more;
 *   - Soul Reveal exposes undercover MIB agents (hidden → can't be targeted or splashed; revealed → +25% damage);
 *   - full + delta snapshot round-trip, stale/gap/foreign refused; Fabric 26.3 + Unreal spec; no 5-sided glyphs.
 *   node tests/wizard-skill-tree.mjs
 */
import { register } from "node:module";
register("./lib/ts-resolve.mjs", import.meta.url);

const W = await import("../src/features/play/wizardSkillTree.ts");
const {
  WizardSim, newCaster, newTarget, SKILL_NODES, NODE_BY_ID, xpToNext, maxManaFor, rankCooldown, LANTERN_LINK, REVEAL_DAMAGE_MULT,
  exportWizardSnapshot, applyWizardSnapshot, WIZARD_SIM_SPEC, WIZARD_SNAPSHOT_VERSION, spentPoints, isHidden,
} = W;

let bad = 0;
const ok = (v, what, more = "") => { if (!v) bad++; console.log(v ? "ok  " : "FAIL", what, v ? "" : more); };
const DT = 0.05;
const run = (sim, secs) => { const ev = []; for (let i = 0; i < Math.round(secs / DT); i++) ev.push(...sim.step(DT)); return ev; };
/** Level a caster to `lvl` with exact XP. */
const levelTo = (sim, id, lvl) => { const c = sim.caster(id); let need = 0; for (let l = c.level; l < lvl; l++) need += xpToNext(l); sim.addXp(id, need); };

/* ───────── tree shape ───────── */
{
  ok(SKILL_NODES.length === 18, "18 nodes", SKILL_NODES.length);
  const want = {
    aegis: ["Ward Dome", "Ally Link", "Spell Reflect", "Bastion Pulse", "Lantern Resonance", "Sanctum"],
    arcane: ["Bolt Volley", "Chain Arc", "Gravity Well", "Ember Nova", "Shatter Lance", "Meteor Sigil"],
    hex: ["Blind Haze", "Silence Pulse", "Decoy Echo", "Time Snare", "Soul Reveal", "Rift Step"],
  };
  for (const [b, names] of Object.entries(want)) {
    const got = SKILL_NODES.filter((n) => n.branch === b);
    ok(names.every((nm) => got.some((n) => n.name === nm)) && got.length === 6, `${b}: all 6 named nodes`, got.map((n) => n.name).join(","));
    ok([1, 2, 3].every((t) => got.filter((n) => n.tier === t).length === 2), `${b}: 2 nodes per tier`);
  }
  ok(SKILL_NODES.every((n) => n.requires.every((r) => NODE_BY_ID[r] && NODE_BY_ID[r].tier < n.tier)), "every prerequisite exists and sits in a lower tier");
  ok(SKILL_NODES.filter((n) => n.tier > 1).every((n) => n.requires.length > 0), "every tier 2/3 node has a prerequisite");
}

/* ───────── XP, levels, prerequisites, spending ───────── */
{
  const sim = new WizardSim({ casters: [newCaster("J")] });
  const j = sim.caster("J");
  ok(j.level === 1 && j.points === 1, "starts level 1 with 1 point");
  ok(sim.unlock("J", "spell_reflect").reason === "prereq", "Spell Reflect locked without Ward Dome");
  ok(sim.unlock("J", "ward_dome").ok && j.points === 0 && j.hotbar[0] === "ward_dome", "Ward Dome unlocked, point spent, auto-slotted");
  ok(sim.unlock("J", "bolt_volley").reason === "points", "no points left → refused");
  let ev = sim.addXp("J", xpToNext(1) - 1);
  ok(j.level === 1 && ev.length === 0, "1 XP short: still level 1");
  ev = sim.addXp("J", 1);
  ok(j.level === 2 && j.points === 1 && ev.some((e) => e.type === "level_up" && e.level === 2), "level 2 → +1 point");
  ok(j.maxMana === maxManaFor(2) && j.mana === j.maxMana, "max mana grows and refills on level-up");
  ok(sim.unlock("J", "spell_reflect").reason === "level", "Spell Reflect (tier 2) needs level 4");
  levelTo(sim, "J", 4);
  ok(j.level === 4 && j.points === 3, "level 4 with 3 unspent", `${j.level} ${j.points}`);
  ok(sim.unlock("J", "spell_reflect").ok, "Spell Reflect unlocks at level 4 with Ward Dome");
  const lr = sim.unlock("J", "lantern_resonance");
  ok(lr.reason === "prereq" && lr.missing?.includes("bastion_pulse"), "Lantern Resonance still needs Bastion Pulse", JSON.stringify(lr));
  ok(sim.unlock("J", "meteor_sigil").reason === "prereq" && sim.canUnlock("J", "meteor_sigil").missing.length === 2, "Meteor Sigil needs Gravity Well AND Ember Nova");
  ok(sim.unlock("J", "ward_dome").ok && j.ranks.ward_dome === 2, "rank Ward Dome up to 2");
  ok(sim.unlock("J", "ward_dome").ok && sim.unlock("J", "ward_dome").reason === "max_rank", "rank 3 is the cap", j.ranks.ward_dome);
  ok(sim.unlock("J", "nope").reason === "unknown", "unknown node refused");
  // multi-level jump in one big XP grant
  const before = j.level;
  ev = sim.addXp("J", 100000);
  ok(ev.filter((e) => e.type === "level_up").length === j.level - before && j.level > 8, "one big XP grant → several level-ups", j.level);
  sim.addXp("J", 1e9);
  ok(j.level === 30 && j.xp === 0, "capped at level 30", j.level);

  /* respec */
  const spent = spentPoints(j), pts = j.points;
  sim.cast("J", "ward_dome");
  const cd = j.cooldowns.ward_dome;
  ev = sim.respec("J");
  ok(j.points === pts + spent && Object.keys(j.ranks).length === 0 && j.hotbar.every((h) => h === null), "respec refunds every point and clears the tree + hotbar", `${j.points} vs ${pts + spent}`);
  ok(ev[0]?.refund === spent && j.respecs === 1, "respec event reports refund");
  ok(j.cooldowns.ward_dome === cd, "cooldowns survive respec (no dodge)");
  ok(sim.cast("J", "ward_dome").reason === "locked", "can't cast a refunded spell");
}

/* ───────── mana & cooldowns ───────── */
{
  const sim = new WizardSim({ casters: [newCaster("J", { level: 10 })], targets: [newTarget("m1", "mob", 3, 0, { hp: 10000 })] });
  const j = sim.caster("J");
  sim.unlock("J", "bolt_volley"); sim.unlock("J", "ember_nova"); sim.unlock("J", "shatter_lance");
  ok(sim.cast("J", "ally_link").reason === "locked", "unowned spell refused");
  sim.unlock("J", "ally_link");
  ok(sim.cast("J", "ally_link").reason === "passive", "passives can't be cast");
  ok(sim.cast("J", "bolt_volley").reason === "no_target", "Bolt Volley needs a target");
  const m0 = j.mana;
  let r = sim.cast("J", "bolt_volley", { targetId: "m1" });
  ok(r.ok && j.mana === m0 - NODE_BY_ID.bolt_volley.spell.mana, "cast spends mana");
  ok(r.events.filter((e) => e.type === "hit").length === 3 && sim.target("m1").hp === 10000 - 36, "3 bolts × 12", sim.target("m1").hp);
  ok(sim.cast("J", "bolt_volley", { targetId: "m1" }).reason === "cooldown", "on cooldown right after");
  run(sim, 1.5 + DT);
  ok(sim.cast("J", "bolt_volley", { targetId: "m1" }).ok, "ready again after 1.5 s");
  // drain mana
  j.mana = 20;
  ok(sim.cast("J", "shatter_lance", { targetId: "m1" }).reason === "no_mana", "not enough mana → refused (no cooldown started)");
  ok(!j.cooldowns.shatter_lance, "failed cast didn't start the cooldown");
  run(sim, 5);
  ok(Math.abs(j.mana - 45) < 0.01, "regen 5 mana/s (20 → 45 in 5 s)", j.mana);
  ok(sim.cast("J", "shatter_lance", { targetId: "m1" }).ok, "now it casts");
  run(sim, 100);
  ok(j.mana === j.maxMana, "regen stops at max");
  // rank shortens cooldowns
  sim.unlock("J", "bolt_volley"); sim.unlock("J", "bolt_volley");
  sim.cast("J", "bolt_volley", { targetId: "m1" });
  ok(Math.abs(j.cooldowns.bolt_volley - rankCooldown(1.5, 3)) < 1e-9 && j.cooldowns.bolt_volley < 1.5, "rank 3 cooldown is shorter", j.cooldowns.bolt_volley);
  // hotbar
  ok(sim.castSlot("J", 0, { targetId: "m1" }).reason === "cooldown", "castSlot goes through the hotbar");
  ok(!sim.setHotbar("J", 2, "meteor_sigil") && sim.setHotbar("J", 5, "bolt_volley") && j.hotbar[5] === "bolt_volley" && j.hotbar[0] !== "bolt_volley", "hotbar: only owned actives, moves without duplicates");
  // ally link: faster regen with an ally near
  const s2 = new WizardSim({ casters: [newCaster("J"), newCaster("A", { x: 3 })] });
  s2.unlock("J", "ally_link"); s2.caster("J").mana = 0; s2.caster("A").mana = 0;
  run(s2, 2);
  ok(s2.caster("J").mana > s2.caster("A").mana + 1, "Ally Link: faster regen with an ally near", `${s2.caster("J").mana} vs ${s2.caster("A").mana}`);
}

/* ───────── co-op Lantern synergy ───────── */
{
  const mk = () => {
    const sim = new WizardSim({
      casters: [newCaster("J", { level: 12 }), newCaster("ally", { x: 3, level: 12 })],
      targets: [newTarget("boss", "mob", 6, 0, { hp: 100000 })],
    });
    for (const n of ["ward_dome", "bolt_volley", "ember_nova", "shatter_lance"]) sim.unlock("J", n);
    return sim;
  };
  const plain = mk();
  plain.cast("J", "ward_dome");
  const plainWard = plain.caster("J").wardHp;
  plain.cast("J", "shatter_lance", { targetId: "boss" });
  const plainLance = 100000 - plain.target("boss").hp;
  ok(plainWard === 120 && plainLance === 140, "no link: Ward Dome 120, Shatter Lance 140", `${plainWard} ${plainLance}`);
  ok(plain.caster("ally").wardHp === 120, "Ward Dome covers the ally in range");

  const selfOnly = mk();
  selfOnly.setChanneling("J", true);
  ok(selfOnly.lanternMult("J") === 1, "channelling your own ring doesn't self-boost");

  const linked = mk();
  linked.setChanneling("ally", true);
  ok(linked.lanternMult("J") === LANTERN_LINK.base, "ally channelling → ×1.5 link");
  const r = linked.cast("J", "ward_dome");
  ok(r.events[0].lantern && linked.caster("J").wardHp === 180, "linked Ward Dome = 180", linked.caster("J").wardHp);
  linked.cast("J", "shatter_lance", { targetId: "boss" });
  ok(100000 - linked.target("boss").hp === 210, "linked Shatter Lance = 210", 100000 - linked.target("boss").hp);
  const before = linked.target("boss").hp;
  linked.cast("J", "bolt_volley", { targetId: "boss" });
  ok(before - linked.target("boss").hp === 36, "link does NOT boost other spells (Bolt Volley still 36)");
  ok(linked.s.castLog.at(-2).lantern === true && linked.s.castLog.at(-1).lantern === false, "cast log records which casts were linked");

  // resonance adds more
  const res = mk();
  const j = res.caster("J");
  j.points += 20;
  for (const n of ["spell_reflect", "ally_link", "bastion_pulse", "lantern_resonance", "lantern_resonance"]) ok(res.unlock("J", n).ok, `unlock ${n}`);
  res.setChanneling("ally", true);
  ok(res.lanternMult("J") === 2, "Lantern Resonance rank 2 → ×2.0", res.lanternMult("J"));

  // range + ring drain
  const far = mk(); far.caster("ally").x = 30; far.setChanneling("ally", true);
  ok(far.lanternMult("J") === 1, "ally out of range → no link");
  const drain = mk(); drain.caster("ally").ringCharge = 1; drain.setChanneling("ally", true);
  const ev = run(drain, 0.5);
  ok(!drain.caster("ally").channeling && ev.some((e) => e.type === "ring_empty") && drain.lanternMult("J") === 1, "ring runs dry → link drops");
}

/* ───────── Soul Reveal vs undercover MIB ───────── */
{
  const sim = new WizardSim({
    casters: [newCaster("J", { level: 12 })],
    targets: [newTarget("agent", "mib_agent", 4, 0), newTarget("mob", "mob", 3, 1, { hp: 1000 }), newTarget("farAgent", "mib_agent", 40, 0)],
  });
  const j = sim.caster("J"); j.points += 20;
  for (const n of ["bolt_volley", "ember_nova", "silence_pulse", "time_snare", "soul_reveal"]) sim.unlock("J", n);
  ok(isHidden(sim.target("agent")), "MIB agent starts undercover");
  ok(sim.cast("J", "bolt_volley", { targetId: "agent" }).reason === "hidden", "can't target an undercover agent");
  const nova = sim.cast("J", "ember_nova");
  ok(nova.events.some((e) => e.id === "mob" && e.type === "hit") && !nova.events.some((e) => e.id === "agent"), "Ember Nova splash skips the hidden agent");
  const rv = sim.cast("J", "soul_reveal");
  ok(rv.ok && rv.events.some((e) => e.type === "reveal" && e.id === "agent" && e.fresh), "Soul Reveal marks the nearby agent");
  ok(!rv.events.some((e) => e.id === "farAgent") && isHidden(sim.target("farAgent")), "agent 40 blocks away stays hidden");
  ok(!rv.events.some((e) => e.id === "mob"), "plain mobs aren't 'revealed'");
  const hp = sim.target("agent").hp;
  const hit = sim.cast("J", "bolt_volley", { targetId: "agent" });
  ok(hit.ok && Math.abs(hp - sim.target("agent").hp - 36 * REVEAL_DAMAGE_MULT) < 1e-6, "revealed agent takes +25% damage", hp - sim.target("agent").hp);
  run(sim, 10.1);
  ok(isHidden(sim.target("agent")), "reveal wears off after 10 s");
  // kill → XP
  const s2 = new WizardSim({ casters: [newCaster("J", { level: 12 })], targets: [newTarget("a", "mib_agent", 2, 0, { hp: 10 })] });
  s2.caster("J").points += 20;
  for (const n of ["bolt_volley", "silence_pulse", "time_snare", "soul_reveal"]) s2.unlock("J", n);
  s2.cast("J", "soul_reveal");
  const xp0 = s2.caster("J").xp;
  const k = s2.cast("J", "bolt_volley", { targetId: "a" });
  ok(s2.target("a").dead && k.events.some((e) => e.type === "kill") && s2.caster("J").xp === xp0 + 120, "killing an MIB agent gives 120 XP");
  ok(s2.cast("J", "bolt_volley", { targetId: "a" }).reason !== "ok" && !s2.cast("J", "bolt_volley", { targetId: "a" }).ok, "can't cast at a dead target");
}

/* ───────── wards, reflect, heal, control ───────── */
{
  const sim = new WizardSim({ casters: [newCaster("J", { level: 12 }), newCaster("ally", { x: 2 })], targets: [newTarget("m", "mob", 5, 0, { hp: 500 }), newTarget("m2", "mob", 6, 1, { hp: 500 })] });
  const j = sim.caster("J"); j.points += 30;
  for (const n of ["ward_dome", "spell_reflect", "ally_link", "bastion_pulse", "blind_haze", "silence_pulse", "time_snare", "decoy_echo", "rift_step", "chain_arc", "gravity_well"]) sim.unlock("J", n);
  sim.cast("J", "ward_dome");
  let ev = sim.damageCaster("J", 50, "m");
  ok(j.wardHp === 70 && j.hp === 100 && ev[0].type === "ward_soak", "ward soaks the hit");
  run(sim, 8.1);
  ok(j.wardHp === 0, "ward expires after 8 s");
  sim.cast("J", "spell_reflect");
  ev = sim.damageCaster("J", 50, "m");
  ok(j.hp === 100 && ev.some((e) => e.type === "reflect") && sim.target("m").hp === 470, "Spell Reflect bounces 60% back", sim.target("m").hp);
  run(sim, 3.1);
  sim.damageCaster("J", 30); sim.damageCaster("ally", 30);
  ok(j.hp === 70, "reflect over → hit lands");
  sim.cast("J", "bastion_pulse");
  ok(j.hp === 100 && sim.caster("ally").hp === 100, "Bastion Pulse heals J and ally");
  const ch = sim.cast("J", "chain_arc", { targetId: "m" });
  ok(ch.events.filter((e) => e.type === "hit").length === 2, "Chain Arc jumps to the second mob");
  sim.cast("J", "blind_haze", { targetId: "m" });
  sim.cast("J", "time_snare", { targetId: "m2" });
  ok(sim.target("m").blindT > 0 && sim.target("m2").snareT > 0, "Blind Haze + Time Snare apply");
  const d = sim.cast("J", "decoy_echo");
  ok(d.ok && sim.s.decoys.length === 1, "Decoy Echo spawns a decoy");
  run(sim, 6.1);
  ok(sim.s.decoys.length === 0, "decoy fades after 6 s");
  const x0 = j.x;
  sim.cast("J", "rift_step", { x: 100, z: 0 });
  ok(j.x === x0 + 8, "Rift Step blinks 8 blocks", j.x);
}

/* ───────── multiplayer snapshots ───────── */
{
  const server = new WizardSim({ casters: [newCaster("J", { level: 12 }), newCaster("ally", { x: 3, level: 12 })], targets: [newTarget("m", "mob", 4, 0, { hp: 5000 }), newTarget("agent", "mib_agent", 5, 0)] });
  server.caster("J").points += 20;
  for (const n of ["ward_dome", "bolt_volley", "ember_nova", "shatter_lance", "silence_pulse", "time_snare", "soul_reveal"]) server.unlock("J", n);
  const client = new WizardSim();
  const full = JSON.parse(JSON.stringify(exportWizardSnapshot(server)));
  ok(applyWizardSnapshot(client, full).ok && JSON.stringify(client.s) === JSON.stringify(server.s), "full snapshot round-trips (through JSON)");
  const seq0 = server.s.seq;
  server.setChanneling("ally", true);
  server.cast("J", "ward_dome"); server.cast("J", "soul_reveal"); server.cast("J", "shatter_lance", { targetId: "agent" });
  run(server, 1);
  const delta = JSON.parse(JSON.stringify(exportWizardSnapshot(server, seq0)));
  ok(delta.kind === "delta" && delta.casts.length === 3 && delta.casts[2].lantern, "delta carries the 3 casts (lance was linked)");
  ok(applyWizardSnapshot(client, delta).ok && JSON.stringify(client.s) === JSON.stringify(server.s), "delta brings the client to the exact server state");
  ok(applyWizardSnapshot(client, delta).reason === "stale", "same delta twice → stale");
  const seq1 = server.s.seq;
  server.cast("J", "bolt_volley", { targetId: "m" }); run(server, 0.5);
  const seq2 = server.s.seq;
  server.cast("J", "ember_nova"); run(server, 0.5);
  ok(applyWizardSnapshot(client, exportWizardSnapshot(server, seq2)).reason === "gap", "delta that skips unseen seqs → gap (ask for full)");
  ok(applyWizardSnapshot(client, exportWizardSnapshot(server, seq1)).ok && JSON.stringify(client.s) === JSON.stringify(server.s), "catch-up delta from the right seq works");
  ok(applyWizardSnapshot(client, { ...exportWizardSnapshot(server), v: WIZARD_SNAPSHOT_VERSION + 1 }).reason === "version", "foreign version refused");
  const old = exportWizardSnapshot(server); run(server, 0.2); applyWizardSnapshot(client, exportWizardSnapshot(server));
  ok(applyWizardSnapshot(client, old).reason === "stale", "older full snapshot refused");
  // client keeps stepping identically after sync
  run(server, 2); run(client, 2);
  ok(JSON.stringify(client.s) === JSON.stringify(server.s), "after sync, client and server step identically");
}

/* ───────── Fabric / Unreal spec + glyph rules ───────── */
{
  const spec = JSON.parse(JSON.stringify(WIZARD_SIM_SPEC));
  ok(spec.fabric.minecraft === "26.3" && spec.fabric.packets.length >= 6, "Fabric 26.3 packet list");
  ok(["lantern:wizard_cast_c2s", "lantern:wizard_snapshot_s2c", "lantern:wizard_delta_s2c", "lantern:wizard_unlock_c2s", "lantern:wizard_respec_c2s"].every((id) => spec.fabric.packets.some((p) => p.id === id)), "cast / snapshot / delta / unlock / respec packets present");
  ok(spec.unreal.nodes.length === 18 && spec.unreal.nodes.every((n) => n.dataAsset.startsWith("DA_Spell_") && n.gameplayTag.startsWith("Wizard.")), "Unreal: 18 DataAssets + gameplay tags");
  ok(spec.unreal.nodes.filter((n) => n.kind === "active").every((n) => n.niagara?.startsWith("NS_Wizard_") && n.animMontage?.startsWith("AM_Wizard_Cast_")), "Unreal: every active spell has Niagara + AnimMontage");
  ok(spec.unreal.animBlueprint.abp === "ABP_Wizard", "AnimBlueprint named");
  ok(SKILL_NODES.every((n) => n.glyph.sides !== 5), "no 5-sided glyphs");
  ok(!/\bstars?\b|pentagram|pentacle/i.test(JSON.stringify(spec)), "no stars / pentagrams anywhere in the spec");
}

console.log(bad ? `\n${bad} FAILED` : "\nall wizard skill tree checks passed");
process.exit(bad ? 1 : 0);
