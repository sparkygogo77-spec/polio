import { DOOM_BOSS_SIM_SPEC } from "./doomBossCoop.ts";
import { MP_REPLICATION_SPEC } from "./mpSyncHarness.ts";
import { MOMENTUM_SIM_SPEC } from "./momentumKnockback.ts";
import { RECOIL_PELLETS_SIM_SPEC } from "./recoilAndPellets.ts";
import { WIZARD_SIM_SPEC } from "./wizardSkillTree.ts";
import { exportUnrealSimSpec } from "./scorchAndGodzilla.ts";
import { RING_LAB_SCHEMA } from "./moonRingLab.ts";
import { IRON_MAN_SIM_SPEC } from "./ironManRig.ts";
import { VILLAGER_BURN_SIM_SPEC } from "./villagerBurn.ts";
import { TITANOBOA_SIM_SPEC } from "./titanoboaBoss.ts";
import { NUKETOWN_SIM_SPEC } from "./nuketownMatch.ts";
import { STORY_CAMPAIGN_SIM_SPEC } from "./lanternStory.ts";

export const unrealSpecs = {
  IRON_MAN_SIM_SPEC, VILLAGER_BURN_SIM_SPEC,
  TITANOBOA_SIM_SPEC, NUKETOWN_SIM_SPEC, STORY_CAMPAIGN_SIM_SPEC,
  DOOM_BOSS_SIM_SPEC, MP_REPLICATION_SPEC, MOMENTUM_SIM_SPEC,
  RECOIL_PELLETS_SIM_SPEC, WIZARD_SIM_SPEC,
  SCORCH_GODZILLA_LAB: exportUnrealSimSpec(), RING_LAB_SCHEMA,
};
type Specs = typeof unrealSpecs;

// The combined lab ships two independently tunable simulations inside one export.
// Read them from the supplied lab so custom bundles cannot retain stale defaults.
function bundleSpecs(specs: Specs) {
  return {
    ...specs,
    SCORCH_TREE: specs.SCORCH_GODZILLA_LAB?.tree,
    GODZILLA_GAIT: specs.SCORCH_GODZILLA_LAB?.gait,
  };
}
type Id = keyof ReturnType<typeof bundleSpecs>;

// Each rule checks a group of required fields. * visits every map or list entry.
const rules: Record<Id, Record<string, string>> = {
  SCORCH_TREE: {
    "": "stages ignitionHeat ticksPerLevel trunkBurnTicks canopyBurnTicks collapseIntegrity fallTicks fallDegrees",
  },
  GODZILLA_GAIT: {
    "": "model stepTicks stepLength halfWidth doubleSupportTicks lift sway compression tailYaw braceDepth bracePitch braceTicks cameraImpulse groundImpulse footprintRadius",
  },
  TITANOBOA_SIM_SPEC: {
    "": "id version targets authority ticksPerSecond axes units hp snapshot.joints snapshot.order",
    spine: "length width count spacing roles solver",
    stalk_submerged: "depth splash footstep approachPerTick trigger",
    breach_lunge: "jawTicks shockRadius shockDamage snapRadius snapDamage",
    co_op_coil: "ticks radius radiansPerTick weakSegments scaleDamage wingmanInterval crushDamage requiresOtherPlayer",
  },
  NUKETOWN_SIM_SPEC: {
    "": "version targets coordinates.width coordinates.height coordinates.unit minSpawnDistance roundMs scoreLimit",
    cover: "axis initial chip breachAt holeHalfHeight",
    "zones.*": "x y", "walls.*": "material x y half", "spawns.*": "side name x y",
    "damage.*": "wood drywall steel_bus brick", "streaks.*": "kills reward",
  },
  STORY_CAMPAIGN_SIM_SPEC: {
    "": "name version authority players.min players.max rules.ascentRoutes rules.moonGravity rules.cutsceneTimeoutTicks",
    "unreal.replicated": "actor fields rpcs",
    "unreal.gameplayTags.*": ".",
    "unreal.questDataAssets.*": "asset class act name place introCutscene",
    "unreal.questDataAssets.*.objectives.*": "id label tag target",
  },
  IRON_MAN_SIM_SPEC: {
    "": "version modelPixelsPerBlock axes units.Unreal box player armor_stand channels poses timing.hz palm.peak palm.radiusPx palm.beamWidthPx interpolation recoilDeg authority slots",
  },
  VILLAGER_BURN_SIM_SPEC: {
    "": "name version tickSeconds zones adjacency stages heat.igniteAt sources charPerSecond saveWindowSeconds ai hp snapshot.fields unreal.component unreal.niagara unreal.replication",
    "ai.*": "speedMul armFlail",
  },
  DOOM_BOSS_SIM_SPEC: {
    "": "schema entity displayName authority tickRate source targets stats phases coop niagara anim snapshot",
    "targets.unreal": "dataAsset animBlueprint stateEnum replication",
    stats: "maxHp phase2At phase3At damage multipliers timings",
    "phases.*": "phase name hp hover cape loop attack.id",
    anim: "states blends", snapshot: "version fields delta",
    "anim.states.*": ".", "niagara.*": ".",
  },
  MP_REPLICATION_SPEC: {
    "": "version transport.unreal transport.serverTickHz channels",
    "channels.*": "channel label hz authority reliability fields unreal.struct unreal.property unreal.netUpdateFrequency unreal.condition unreal.serverRpc",
    "channels.*.fields.*": "name type authority ue fabric",
  },
  MOMENTUM_SIM_SPEC: {
    "": "version axes massKg rounds zones referenceKg launchMps stumbleMps forwardPose launchPose effects.flesh effects.bone rules",
    "zones.*": "flesh bone lever pose", "rounds.*": "energy impulse",
  },
  RECOIL_PELLETS_SIM_SPEC: {
    "": "version kickCount cellCm chipPercent weapons target animation",
    "weapons.*": "label pitchDeg backCm durationMs variation bias pattern count radiusCm spreadCmPerM",
  },
  WIZARD_SIM_SPEC: {
    "": "name version tickRate authority progression lanternLink counterMib glyphRule unreal.skillTreeAsset unreal.gameplayAbilityPrefix unreal.replication",
    "unreal.animBlueprint": "abp slots tags",
    "unreal.animBlueprint.tags.*": ".", "unreal.nodes.*": "id name branch tier kind maxRank cost minLevel dataAsset gameplayTag glyph.shape",
  },
  SCORCH_GODZILLA_LAB: {
    "": "schema version targets units.ticksPerSecond units.centimetersPerBlock heat.stages heat.coolingTicks heat.peakEmission heat.coolingPower tree.stages tree.ignitionHeat tree.fallTicks pig.stages pig.drops gait.model gait.stepTicks gait.braceTicks",
  },
  RING_LAB_SCHEMA: {
    "": "schema version target corps powers tune.axes tune.min tune.max tune.start keybinds moon",
    "powers.*": "id name inMod modMode",
  },
};

const tagPattern = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/;
export function validateUnrealSpecs(specs: Specs = unrealSpecs) {
  const sources = bundleSpecs(specs);
  return (Object.keys(rules) as Id[]).map(id => {
    const missing = new Set<string>();
    function check(value: unknown, path: string, parts: string[]) {
      const [key, ...rest] = parts;
      if (value == null || (typeof value === "string" && !value.trim()) ||
          (typeof value === "number" && !Number.isFinite(value)) ||
          (typeof value === "object" && !Object.keys(value).length)) {
        missing.add(path || id);
        return;
      }
      if (!key) {
        const isTag = /\.(gameplayTag|tag)$|\.(tags|gameplayTags)\./.test(path);
        if (isTag && (typeof value !== "string" || !tagPattern.test(value))) missing.add(path);
        return;
      }
      const obj = value as Record<string, unknown>;
      if (key === "*") {
        if (typeof value !== "object") return void missing.add(path);
        for (const [k, v] of Object.entries(obj)) {
          check(v, path + "." + k, rest);
          if (path === "unreal.nodes" && rest[0] === "kind" && v && typeof v === "object" && "kind" in v && v.kind === "active") {
            for (const field of ["niagara", "animMontage", "spell.power", "spell.duration", "spell.radius", "spell.mana", "spell.cooldown"]) {
              check(v, path + "." + k, field.split("."));
            }
          }
        }
      } else check(obj[key], path ? path + "." + key : key, rest);
    }
    for (const [prefix, fields] of Object.entries(rules[id])) {
      for (const field of fields.split(" ")) {
        check(sources[id], "", [prefix, field].join(".").split(".").filter(Boolean));
      }
    }
    return { id, nested: id === "SCORCH_TREE" || id === "GODZILLA_GAIT", valid: !missing.size, missing: [...missing] };
  });
}

const pascal = (name: string) => name.split(/[^a-zA-Z0-9]+/).map(s => s.charAt(0).toUpperCase() + s.slice(1)).join("");
const cppTypes = { u8: "uint8", u16: "uint16", i32: "int32", f32: "float", bool: "bool", enum: "uint8", string: "FString" };

function headerFor(channels: Specs["MP_REPLICATION_SPEC"]["channels"]) {
  const structs: string[] = [], properties: string[] = [], registrations: string[] = [];
  for (const { channel, fields, unreal, keyed } of channels) {
    const name = pascal(channel);
    const members = fields.map(f => {
      // Placeholder-only paths like {chunk}|{x,y,z} have no C++ identifier.
      const member = pascal(f.name.replace(/\{[^}]+\}/g, "")) || "Value";
      return `    UPROPERTY() ${cppTypes[f.type]} ${f.type === "bool" ? "b" : ""}${member}; // ${f.name}`;
    });
    if (keyed) members.unshift(`    UPROPERTY() FString EntryKey; // ${keyed}`);
    structs.push(`USTRUCT()
struct ${unreal.struct}
{
    GENERATED_BODY()
${members.join("\n")}
};`);
    const type = keyed ? `TArray<${unreal.struct}>` : unreal.struct;
    properties.push(`    // ${channel}\n    UPROPERTY(Replicated) ${type} ${name};`);
    registrations.push(`        DOREPLIFETIME(AMpSyncState, ${name});`);
  }
  return `#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Net/UnrealNetwork.h"
#include "MpSyncState.generated.h"

// Starter layout. Keyed channels use whole arrays until fast-array serializers are supplied.
${structs.join("\n\n")}

UCLASS()
class AMpSyncState : public AActor
{
    GENERATED_BODY()
public:
    AMpSyncState() { bReplicates = true; bAlwaysRelevant = true; }

${properties.join("\n\n")}

    virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const override
    {
        Super::GetLifetimeReplicatedProps(OutLifetimeProps);
${registrations.join("\n")}
    }
};
`;
}

export function buildUnrealBundle(specs: Specs = unrealSpecs) {
  const errors = validateUnrealSpecs(specs).filter(row => !row.valid);
  if (errors.length) throw new Error(errors.map(r => r.id + " " + r.missing.join(", ")).join("\n"));
  const { DOOM_BOSS_SIM_SPEC: doom, MP_REPLICATION_SPEC: mp, MOMENTUM_SIM_SPEC: momentum,
    RECOIL_PELLETS_SIM_SPEC: recoil, WIZARD_SIM_SPEC: wizard, SCORCH_GODZILLA_LAB: lab,
    RING_LAB_SCHEMA: ring, TITANOBOA_SIM_SPEC: boa, NUKETOWN_SIM_SPEC: match,
    STORY_CAMPAIGN_SIM_SPEC: story } = specs;
  const ue = wizard.unreal;
  const sources = bundleSpecs(specs);
  const names: Record<Id, string> = {
    SCORCH_TREE: "DA_ScorchTree", GODZILLA_GAIT: "DA_GodzillaGait",
    TITANOBOA_SIM_SPEC: "DA_TitanoboaBoss", NUKETOWN_SIM_SPEC: "DA_NuketownMatch",
    STORY_CAMPAIGN_SIM_SPEC: "DA_LanternStory",
    IRON_MAN_SIM_SPEC: "DA_IronManRig", VILLAGER_BURN_SIM_SPEC: "DA_VillagerBurn",
    DOOM_BOSS_SIM_SPEC: doom.targets.unreal.dataAsset, MP_REPLICATION_SPEC: "DA_MpReplication",
    MOMENTUM_SIM_SPEC: "DA_Momentum", RECOIL_PELLETS_SIM_SPEC: "DA_RecoilPellets",
    WIZARD_SIM_SPEC: ue.skillTreeAsset, SCORCH_GODZILLA_LAB: "DA_ScorchGodzilla", RING_LAB_SCHEMA: "DA_RingLab",
  };
  const dataAssets = [
    ...(Object.keys(names) as Id[]).map(source => ({ name: names[source], source, properties: sources[source] })),
    ...ue.nodes.map(node => ({ name: node.dataAsset, source: "WIZARD_SIM_SPEC", properties: node })),
    ...story.unreal.questDataAssets.map(act => ({ name: act.asset, source: "STORY_CAMPAIGN_SIM_SPEC", properties: act })),
  ];
  const tags = new Map<string, string>();
  function tag(value: string) {
    if (!tagPattern.test(value)) throw new Error("Invalid GameplayTag " + value);
    const key = value.toLowerCase();
    if (!tags.has(key)) tags.set(key, value);
    return tags.get(key)!;
  }
  const niagara: { system: string; trigger: string; parameters: Record<string, number> }[] = [];
  const animStates: { blueprint: string; state: string; animation: string; tag: string }[] = [];
  function fx(system: string, trigger: string, params: Record<string, number>) {
    const parameters = Object.fromEntries(Object.entries(params).map(([k, v]) => ["User." + pascal(k), v]));
    niagara.push({ system, trigger: tag(trigger), parameters });
  }
  for (const [event, system] of Object.entries(doom.niagara))
    fx(system, "Doom.Event." + pascal(event), { tickRate: doom.tickRate, ...doom.stats.timings });
  for (const [state, animation] of Object.entries(doom.anim.states))
    animStates.push({ blueprint: doom.targets.unreal.animBlueprint, state, animation, tag: tag("Doom.State." + pascal(state)) });
  ue.animBlueprint.tags.forEach(tag);
  for (const node of ue.nodes) {
    const gameplayTag = tag(node.gameplayTag);
    if (node.niagara && node.animMontage && node.spell) {
      const { power, duration, radius } = node.spell;
      fx(node.niagara, gameplayTag, { power, duration, radius });
      animStates.push({ blueprint: ue.animBlueprint.abp, state: node.id, animation: node.animMontage, tag: gameplayTag });
    }
  }
  for (const pose of [momentum.forwardPose, momentum.launchPose, ...Object.values(momentum.zones).map(z => z.pose)])
    animStates.push({ blueprint: "ABP_Momentum", state: pose, animation: pose, tag: tag("Momentum.Pose." + pascal(pose)) });
  for (const effect of Object.values(momentum.effects))
    fx("NS_Impact_" + pascal(effect), "Impact." + pascal(effect), { referenceKg: momentum.referenceKg });
  for (const [weapon, w] of Object.entries(recoil.weapons)) {
    const trigger = tag("Weapon.Recoil." + pascal(weapon));
    fx("NS_Pellets_" + pascal(weapon), trigger, { count: w.count, radiusCm: w.radiusCm, spreadCmPerM: w.spreadCmPerM });
    animStates.push({ blueprint: "ABP_Recoil", state: weapon, animation: "Recoil_" + pascal(weapon), tag: trigger });
  }
  for (const stage of lab.heat.stages)
    fx("NS_Scorch_" + pascal(stage), "Scorch.Heat." + pascal(stage), { peakEmission: lab.heat.peakEmission, coolingTicks: lab.heat.coolingTicks });
  for (const stage of lab.tree.stages)
    fx("NS_Tree_" + pascal(stage), "Scorch.Tree." + pascal(stage), { ignitionHeat: lab.tree.ignitionHeat, fallTicks: lab.tree.fallTicks });
  fx("NS_GodzillaFootstep", "Godzilla.Gait.Step", { groundImpulse: lab.gait.groundImpulse, footprintRadius: lab.gait.footprintRadius });
  for (const state of ["step", "brace"])
    animStates.push({ blueprint: "ABP_Godzilla", state, animation: lab.gait.model + "_" + state, tag: tag("Godzilla.Gait." + pascal(state)) });
  const rig = specs.IRON_MAN_SIM_SPEC;
  const burn = specs.VILLAGER_BURN_SIM_SPEC;
  for (const state of Object.keys(rig.poses))
    animStates.push({ blueprint: "ABP_IronMan", state, animation: state, tag: tag("IronMan.Pose." + pascal(state)) });
  fx("NS_Repulsor", "IronMan.Repulsor.Fire", { peak: rig.palm.peak, radiusPx: rig.palm.radiusPx, beamWidthPx: rig.palm.beamWidthPx });
  for (const state of Object.keys(burn.ai))
    animStates.push({ blueprint: "ABP_VillagerBurn", state, animation: state, tag: tag("Burn.State." + pascal(state)) });
  for (const zone of burn.zones)
    fx(burn.unreal.niagara.split(" ")[0]!, "Burn.Zone." + pascal(zone), {
      igniteAt: burn.heat.igniteAt, charPerSecond: burn.charPerSecond[zone],
    });
  for (const state of ["stalk_submerged", "breach_lunge", "co_op_coil", "defeated"])
    animStates.push({ blueprint: "ABP_Titanoboa", state, animation: state, tag: tag("Titanoboa.Phase." + pascal(state)) });
  fx("NS_TitanoboaBreach", "Titanoboa.Phase.BreachLunge", { shockRadius: boa.breach_lunge.shockRadius, jawTicks: boa.breach_lunge.jawTicks });
  fx("NS_TitanoboaCoil", "Titanoboa.Phase.CoOpCoil", { radius: boa.co_op_coil.radius, ticks: boa.co_op_coil.ticks });
  for (const zone of Object.keys(match.zones)) tag("Nuketown.Zone." + pascal(zone));
  for (const { reward } of match.streaks) tag("Nuketown.Streak." + pascal(reward));
  for (const [weapon, damage] of Object.entries(match.damage))
    fx("NS_NuketownCoverHit", "Nuketown.Weapon." + pascal(weapon), { ...damage, chip: match.cover.chip });
  story.unreal.gameplayTags.forEach(tag);
  for (const act of story.unreal.questDataAssets) {
    for (const objective of act.objectives) tag(objective.tag);
    const state = "Act" + act.act;
    animStates.push({ blueprint: "ABP_LanternStory", state, animation: act.introCutscene, tag: tag("Quest." + state) });
  }
  ring.powers.forEach(p => tag("Ring.Power." + pascal(p.id)));
  mp.channels.forEach(c => tag("Replication." + pascal(c.channel)));
  return {
    schema: "polio.ue5-bundle/1", dataAssets, niagara, animStates,
    gameplayTags: [...tags.values()].sort(), replication: mp.channels,
    replicatedFields: mp.channels.reduce((sum, c) => sum + c.fields.length, 0),
    header: headerFor(mp.channels),
  };
}


