#!/usr/bin/env node
/**
 * E2541 / Item 04 pure unit test:
 * Verifies that Godzilla / giant boss-scale models:
 *  - are recognized as giants (by name, filename, or explicit giant/scale metadata)
 *  - are NOT misclassified as generic `theropod` (`hunts: "pack"`) even inside `creatures/theropods/` or labeled `Theropods`
 *  - are NOT auto-spawned as duplicate miniature arrival clones alongside a single opened model
 *  - are NOT shrunk to the 3.2-block arrival cap
 *  - preserve normal non-giant arrival behavior, explicit giant requests, and mobset/shark rules
 *
 *   node tests/mini-actors-e2541.mjs
 */
import assert from "node:assert/strict";
import "./lib/node-ts.mjs";
import {
  ARRIVAL_CAP,
  arrivalScale,
  giantSpeciesId,
  isGiantModel,
  selectArrivalActors,
  shouldAutoGreet,
} from "../src/features/creatures/giant.ts";
import { kindFor } from "../src/features/creatures/smart/kinds.ts";
import { placeFile, speciesList } from "../src/features/creatures/species.ts";
import { chartScale, CHART_KEY, EMPTY, mobOf, withHeight } from "../src/features/sizechart/chart.ts";

let passed = 0;
const test = (name, fn) => {
  fn();
  passed++;
  console.log(`  ok   ${name}`);
};

const H = (p) => `http://127.0.0.1:47821/projects/model?project=lanterns&path=${encodeURIComponent(p)}`;
const GZ_PATH = "creatures/theropods/astra96_godzilla_full.glb";
const GZ_URL = H(GZ_PATH);

test("1. isGiantModel detects all boss/giant names and explicit metadata without false positives", () => {
  for (const name of ["astra96_godzilla_full", "godzilla_d02_t6", "kong_r1_t1", "titan_a1", "cthulhu_r1_B", "megalodon_a100", "kraken_a101", "behemoth_v2", "titanoboa_r1_t1"]) {
    assert.equal(isGiantModel(name), true, `expected giant: ${name}`);
  }
  assert.equal(isGiantModel("custom_boss", "creatures/other/custom_boss.glb", { giant: true }), true);
  assert.equal(isGiantModel("custom_boss", "creatures/other/custom_boss.glb", { scale: 2.5 }), true);
  assert.equal(isGiantModel("custom_mob", "creatures/other/custom_mob.glb", { scale: 1.5 }), false);
  for (const name of ["theropod_t6sa_lab_hybrid", "spider_orb", "villager", "cow", "titanium_sword", "gun1911b_A"]) {
    assert.equal(isGiantModel(name), false, `unexpected giant: ${name}`);
  }
});

test("2. giantSpeciesId and kindFor classify astra96_godzilla_* inside theropods/ as godzilla (herd=0, hunts=giants)", () => {
  assert.equal(giantSpeciesId("Theropods", GZ_URL), "godzilla");
  const k = kindFor("Theropods", GZ_URL);
  assert.equal(k.id, "godzilla");
  assert.equal(k.hunts, "giants");
  assert.equal(k.does.herd, 0);
  assert.equal(k.fearless, true);
  // Real theropods remain theropods.
  const th = kindFor("Theropods", H("creatures/theropods/theropod_t6sa_lab_hybrid.glb"));
  assert.equal(th.id, "theropod");
  assert.equal(th.hunts, "pack");
});

test("3. species.ts classifies astra96_godzilla_* as Godzilla (not Theropods) while keeping mobset.json rules", () => {
  const table = {
    species: {
      shark: {
        name: "Shark",
        types: [
          { match: "creatures/shark/megalodon_", type: "Megalodon" },
          { match: "creatures/shark/shark_", type: "Shark" },
        ],
      },
    },
  };
  const gz = { path: GZ_PATH, name: "astra96_godzilla_full", ext: "glb", label: "", stage: "", at: 2 };
  const th = { path: "creatures/theropods/theropod_t6sa_lab_hybrid.glb", name: "theropod_t6sa_lab_hybrid", ext: "glb", label: "", stage: "", at: 1 };
  const mg = { path: "creatures/shark/megalodon_a100.glb", name: "megalodon_a100", ext: "glb", label: "", stage: "", at: 1 };

  assert.equal(placeFile(gz, table)?.species, "godzilla");
  assert.equal(placeFile(th, table)?.species, "theropods");
  assert.equal(placeFile(mg, table)?.species, "shark");

  const list = speciesList([gz, th, mg], table);
  assert.equal(list.find((s) => s.id === "godzilla")?.name, "Godzilla");
  assert.equal(list.find((s) => s.id === "theropods")?.name, "Theropods");
  assert.equal(list.find((s) => s.id === "shark")?.name, "Shark");
});

test("4. sizechart/chart.ts classifies astra96_godzilla_* as godzilla and uses Godzilla height, not Theropod height", () => {
  const m = mobOf(GZ_URL);
  assert.deepEqual(m, { id: "godzilla", name: "Godzilla" });
  assert.deepEqual(mobOf("creatures/theropods/theropod_t6sa_lab_hybrid.glb"), { id: "theropods", name: "Theropod" });

  const kv = new Map();
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (k) => kv.get(k) ?? null,
    setItem: (k, v) => void kv.set(k, String(v)),
    removeItem: (k) => void kv.delete(k),
  };
  try {
    let chart = {
      ...EMPTY,
      at: 1,
      mobs: {
        theropods: { name: "Theropod", file: "creatures/theropods/theropod_t6sa_lab_hybrid.glb", came: { h: 4, l: 8, w: 2 } },
        godzilla: { name: "Godzilla", file: GZ_PATH, came: { h: 48, l: 60, w: 20 } },
      },
    };
    chart = withHeight(chart, "theropods", 3.5);
    chart = withHeight(chart, "godzilla", 60);
    kv.set(CHART_KEY, JSON.stringify(chart));
    assert.equal(chartScale(GZ_URL, () => ({ h: 48, l: 60, w: 20 })), 1.25);
    assert.ok(Math.abs(chartScale(H("creatures/theropods/theropod_t6sa_lab_hybrid.glb"), () => ({ h: 4, l: 8, w: 2 })) - 0.875) < 1e-6);
  } finally {
    globalThis.localStorage = prevStorage;
  }
});

test("5. arrivalScale never shrinks Godzilla/giants to 3.2-block miniatures, while shrinking ordinary arrival previews", () => {
  assert.equal(arrivalScale(48, true, true), 1);
  assert.equal(arrivalScale(48, false, true), 1);
  assert.equal(arrivalScale(48, false, false), 1);
  assert.ok(Math.abs(arrivalScale(10, true, false) - ARRIVAL_CAP / 10) < 1e-9);
  assert.equal(arrivalScale(2.5, true, false), 1);
});

test("6. shouldAutoGreet disables ambient arrival crowd when a single giant model is opened", () => {
  assert.equal(shouldAutoGreet("astra96_godzilla_full", GZ_URL), false);
  assert.equal(shouldAutoGreet("kong_v1", H("creatures/kong/kong_v1.glb")), false);
  assert.equal(shouldAutoGreet("boss", H("creatures/boss/boss.glb"), { giant: true }), false);
  assert.equal(shouldAutoGreet("spider_orb", H("creatures/spider/orb/spider_orb.glb")), true);
});

test("7. selectArrivalActors blocks duplicate/giant mini-clones automatically while preserving normal actors & explicit requests", () => {
  const incoming = [
    { name: "astra96_godzilla_full", url: GZ_URL, round: "r1" },
    { name: "astra96_godzilla_full", url: GZ_URL, round: "r2" },
    { name: "astra96_godzilla_full", url: GZ_URL, round: "r3" },
    { name: "kong_take1", url: H("creatures/kong/kong_take1.glb"), round: "r4" },
    { name: "villager_bystander", url: H("creatures/villager/villager_bystander.glb"), round: "r5" },
    { name: "villager_bystander", url: H("creatures/villager/villager_bystander.glb"), round: "r6" },
  ];

  // Auto-arrival when Godzilla is the opened main model: 0 mini Godzilla clones, 0 Kong mini-clone, 1 bystander preserved.
  const auto = selectArrivalActors(incoming, { mainUrl: GZ_URL, mainName: "astra96_godzilla_full" });
  assert.equal(auto.actors.length, 1);
  assert.equal(auto.actors[0].name, "villager_bystander");
  assert.equal(auto.skippedMain, 3);
  assert.equal(auto.skippedGiants, 1);
  assert.equal(auto.skippedDupes, 1);

  // Explicit request with a different main model allows one giant actor (still deduplicated, never 3 mini-clones).
  const explicit = selectArrivalActors(incoming, { mainUrl: H("creatures/spider/orb/spider_orb.glb"), allowGiants: true });
  assert.equal(explicit.actors.length, 3);
  assert.deepEqual(explicit.actors.map((a) => a.name), ["astra96_godzilla_full", "kong_take1", "villager_bystander"]);
});

test("8. selectArrivalActors preserves distinct paths sharing a filename while deduplicating repeated references (C96 review)", () => {
  const distinct = [
    { name: "sheep", url: "/one/sheep.glb" },
    { name: "sheep", url: "/two/sheep.glb" },
    { name: "sheep", url: "/one/sheep.glb" }, // exact repeat of first
  ];
  const res = selectArrivalActors(distinct, { mainUrl: "/main/sheep.glb" });
  assert.equal(res.actors.length, 2, "distinct paths /one/sheep.glb and /two/sheep.glb must both survive");
  assert.deepEqual(res.actors.map((a) => a.url), ["/one/sheep.glb", "/two/sheep.glb"]);
  assert.equal(res.skippedMain, 0, "different folder /main/sheep.glb must not drop /one/sheep.glb");
  assert.equal(res.skippedDupes, 1, "exact repeat /one/sheep.glb must be deduplicated once");

  const crossProj = selectArrivalActors(
    [
      { name: "sheep", url: "http://127.0.0.1:47821/projects/model?project=alpha&path=sheep.glb" },
      { name: "sheep", url: "http://127.0.0.1:47821/projects/model?project=beta&path=sheep.glb" },
      { name: "sheep", url: "http://127.0.0.1:47821/projects/model?project=alpha&path=sheep.glb" },
    ],
  );
  assert.equal(crossProj.actors.length, 2);
  assert.equal(crossProj.skippedDupes, 1);
});

console.log(`\nall ${passed} mini-actors-e2541 checks passed`);
