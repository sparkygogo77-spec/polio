// Covers: src/features/play/unrealConverter.ts, src/features/play/UnrealBundlePanel.tsx
import assert from "node:assert/strict";
import ts from "typescript";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";

// The harness uses constructor parameter properties and a bundler-style import.
const harness = new URL("../src/features/play/mpSyncHarness.ts", import.meta.url).href;
const hooks = registerHooks({
  resolve(id, context, next) {
    return next(context.parentURL === harness && id === "./doomBossCoop" ? id + ".ts" : id, context);
  },
  load(url, context, next) {
    if (url !== harness) return next(url, context);
    const { outputText: source } = ts.transpileModule(readFileSync(new URL(url), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    });
    return { format: "module", shortCircuit: true, source };
  },
});
const { buildUnrealBundle, validateUnrealSpecs, unrealSpecs } = await import("../src/features/play/unrealConverter.ts");
hooks.deregister();

const validation = validateUnrealSpecs();
assert.deepEqual(validation.map(r => r.id).sort(), [
  "DOOM_BOSS_SIM_SPEC", "IRON_MAN_SIM_SPEC", "MOMENTUM_SIM_SPEC", "MP_REPLICATION_SPEC", "RECOIL_PELLETS_SIM_SPEC",
  "RING_LAB_SCHEMA", "SCORCH_GODZILLA_LAB", "VILLAGER_BURN_SIM_SPEC", "WIZARD_SIM_SPEC",
]);
assert.deepEqual(validation.filter(r => !r.valid || r.missing.length), []);
const broken = structuredClone(unrealSpecs);
const field = broken.MP_REPLICATION_SPEC.channels[1]?.fields[0];
const spell = broken.WIZARD_SIM_SPEC.unreal.nodes[0];
assert.ok(field && spell);
Reflect.deleteProperty(field, "type");
Reflect.deleteProperty(spell, "niagara");
assert.equal(validateUnrealSpecs(broken).filter(r => !r.valid).length, 2);
assert.throws(() => buildUnrealBundle(broken), /channels.1.fields.0.type/);

const bundle = buildUnrealBundle();
assert.deepEqual(JSON.parse(JSON.stringify(bundle)), bundle);
assert.deepEqual(buildUnrealBundle(), bundle);
const { dataAssets, gameplayTags, niagara, animStates, header } = bundle;
assert.equal(new Set(dataAssets.map(a => a.name)).size, dataAssets.length);
for (const [id, spec] of Object.entries(unrealSpecs))
  assert.deepEqual(dataAssets.find(a => a.source === id)?.properties, spec);
assert.equal(new Set(gameplayTags.map(t => t.toLowerCase())).size, gameplayTags.length);
for (const t of gameplayTags) assert.match(t, /^[A-Za-z]\w*(\.[A-Za-z]\w*)+$/);
for (const fx of niagara) {
  assert.ok(gameplayTags.includes(fx.trigger));
  assert.ok(Object.keys(fx.parameters).length);
  for (const [key, value] of Object.entries(fx.parameters)) {
    assert.match(key, /^User\.\w+$/);
    assert.ok(Number.isFinite(value));
  }
}
for (const row of animStates) assert.ok(gameplayTags.includes(row.tag));
for (const node of unrealSpecs.WIZARD_SIM_SPEC.unreal.nodes) {
  assert.ok(gameplayTags.includes(node.gameplayTag));
  assert.ok(dataAssets.some(a => a.name === node.dataAsset));
  if (node.kind !== "active") continue;
  assert.ok(node.spell);
  assert.equal(niagara.find(f => f.system === node.niagara)?.parameters["User.Power"], node.spell.power);
  assert.ok(animStates.some(a => a.animation === node.animMontage));
}
const doom = unrealSpecs.DOOM_BOSS_SIM_SPEC;
for (const system of Object.values(doom.niagara)) assert.ok(niagara.some(f => f.system === system));
for (const [state, animation] of Object.entries(doom.anim.states))
  assert.ok(animStates.some(a => a.state === state && a.animation === animation));

const { channels } = unrealSpecs.MP_REPLICATION_SPEC;
assert.equal(channels.length, 6);
assert.equal(bundle.replicatedFields, channels.flatMap(c => c.fields).length);
assert.equal(header.match(/UPROPERTY\(Replicated\)/g)?.length, channels.length);
for (const c of channels) {
  const name = c.unreal.property.match(/(\w+);$/)?.[1];
  assert.ok(name);
  const type = c.keyed ? `TArray<${c.unreal.struct}>` : c.unreal.struct;
  assert.ok(header.includes(`UPROPERTY(Replicated) ${type} ${name};`), c.channel);
  assert.ok(header.includes(`DOREPLIFETIME(AMpSyncState, ${name});`));
  const body = header.split("struct " + c.unreal.struct + "\n")[1]?.split("};")[0];
  assert.ok(body);
  for (const f of c.fields) assert.ok(body.includes("; // " + f.name), f.name);
}
assert.match(header, /uint8 Value;/);
assert.doesNotMatch(header, /uint8 \|;/);
console.log(`PASS: ${validation.length} specs, ${dataAssets.length} assets, ${niagara.length} FX, ${animStates.length} states, ${gameplayTags.length} tags, ${bundle.replicatedFields} fields`);

