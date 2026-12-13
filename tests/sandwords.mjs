#!/usr/bin/env node
/**
 * 💬 SANDWORDS (J, 10 Dec 2026: "test in the simulation its still massively buggy"; 🧫 SIMTEST bugs 9, 10, 11): the
 * sandbox's thoughts in plain words, its mood and mind agreeing, the first creature named and healthed like a guest,
 * each place showing only its own panels and mobs. No server.
 *
 *   node tests/sandwords.mjs
 *
 * Covers: src/features/creatures/plainName.ts src/features/creatures/mind.ts src/features/models/stage/thoughts.ts
 *         src/features/models/viewer.ts src/features/creatures/PlacePicker.tsx src/features/creatures/prey.ts
 *         src/features/models/stage/places.ts src/features/hub/BehaviourPane.tsx src/features/models/stage/outline.ts
 */
import "./lib/node-ts.mjs";
import { withParts } from "./stagesplit-src.mjs";
import { readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const root = new URL("../", import.meta.url);
const read = (p) => { try { return readFileSync(new URL(p, root), "utf8"); } catch { return ""; } };

/* 1. Thoughts in words. */
const P = await import("../src/features/creatures/plainName.ts");
const names = { main: "croc_r3_t1", "creatures-trex-trex-r3-t3a-a100-glb": "trex_r3_t3a_a100" };
const said = {
  kill: P.sayPlain("killed prey:pig:8", names, "main"),
  going: P.sayPlain("going for prey:cod:49", names, "main"),
  angry: P.sayPlain("angry 0.64 → hunt (pig)", names, "main"),
  patrol: P.sayPlain("hungry 0.52 → patrols for cow", names, "main"),
  tired: P.sayPlain("tired 0.71 → sleep", names, "main"),
  kin: P.sayPlain("keeps with its kind → follow", names, "main"),
  fight: P.sayPlain("hit by main: fighting back", names, "creatures-trex-trex-r3-t3a-a100-glb"),
  egg: P.sayPlain("going for prey:egg:3", names, "main"),
};
check("1. A prey animal is said as one: no \"prey:pig:8\"", said.kill === "killed a pig" && said.going === "going for a cod" && said.egg === "going for an egg", JSON.stringify(said));
check("2. A reason has no numbers and no arrow", Object.values(said).every((s) => !/\d|→|prey:/.test(s)), JSON.stringify(said));
check("3. A reason reads as a person would say it",
  said.angry === "angry, so it hunts the pig" && said.patrol === "hungry, so it looks for cow" && said.tired === "tired, so it goes to sleep" && said.kin === "keeps with its kind" && said.fight === "hit by the croc: fighting back", JSON.stringify(said));
check("4. With no reason it says what it does: asleep is \"sleeping\", never \"waking up\"",
  P.doingWords("rest", "gz_sleep") === "sleeping" && P.doingWords("rest", "trex_lie_down") === "sleeping" && P.doingWords("move", "croc_walk") === "walking about" && P.doingWords("rest", "croc_idle") === "resting" && P.doingWords("move", "croc_swim") === "swimming");
const src = ["src/features/models/stage/thoughts.ts", "src/features/creatures/guest.ts", "src/features/hub/BehaviourPane.tsx"].map(read).join("\n");
check("5. \"waking up\" is gone from the sandbox; the pane and the tag say the same line", !/\|\| "waking up"/.test(src) && read("src/features/hub/BehaviourPane.tsx").includes('thoughtOf("main")') && read("src/features/hub/BehaviourPane.tsx").includes("thoughtOf?.(id)"));
check("6. A tag a panel covers is not drawn", read("src/features/models/stage/thoughts.ts").includes("elementFromPoint") && read("src/features/models/stage/thoughts.ts").includes("covered.call(this, m.id, x, y, clock)"));

/* 2. Mood and mind agree. */
const M = await import("../src/features/creatures/mind.ts");
const { rng } = await import("../src/features/creatures/life.ts");
const sense = { prey: true, threat: false, kin: false, canEat: false, canSleep: true, canMove: true };
const croc = new M.Mind(M.natureOf("croc_r3_t1", 2), rng(7), { aggression: 0.9, hunger: 0.1 });
croc.mood = "calm";
for (let i = 0; i < 600; i++) croc.tick(0.5, sense);
const angryCalm = croc.log.filter((x) => /^angry/.test(x.why)).length;
check("7. Calm, its anger stays low: it never hunts \"angry\"", croc.needs.aggression <= 0.35 && angryCalm === 0, `anger ${croc.needs.aggression.toFixed(2)}, angry reasons ${angryCalm}`);
const rex = new M.Mind(M.natureOf("trex_r3_t3a_a100", 4), rng(9), { tiredness: 0.95 });
rex.mood = "enraged";
for (let i = 0; i < 600; i++) rex.tick(0.5, sense);
const lay = rex.log.filter((x) => x.action === "rest" || x.action === "sleep").length;
check("8. Enraged, it never lies down to rest or sleep, and it is angry", lay === 0 && rex.needs.aggression >= 0.8, `rests ${lay} of ${rex.log.length}, anger ${rex.needs.aggression.toFixed(2)}`);
const life = read("src/features/models/stage/life.ts"), guest = read("src/features/creatures/guest.ts");
check("9. The pane's mood reaches the mind (first creature and guests)", life.includes("M.mood = this.status.mood") && life.includes("M.mood = m;") && guest.includes("this.mind.mood = this.status.mood") && guest.includes("this.mind.mood = m;"));

/* 3. The first creature named and healthed like a guest. */
const viewer = withParts(new URL("../", import.meta.url), "src/features/models/viewer.ts"), outline = read("src/features/models/stage/outline.ts"), guests = read("src/features/models/stage/guests.ts");
check("10. The map, the markup's status line and the others see it by its file's name (not \"Scene\", \"main\" or \"croc root\")",
  viewer.includes("mainName(): string { return this.name ||") && outline.includes('name: st.mainName()') && guests.includes("const n = this.mainName()") && !outline.includes('name: w.look.name || "main"'));
const mc = await import("../src/features/creatures/mc.ts");
check("11. Its health comes from its Minecraft mob and size, as a guest's (the croc is not 20 while a guest croc is 100)",
  viewer.includes("mcStatsFor(`${this.mainName()} ${this.src ?? \"\"}`, r).health") && viewer.includes("if (this.world) { this.weighMain(); this.stepAnvil(real); this.rideWorld(") && guest.includes("mcStatsFor(this.name + \" \" + this.url, this.radius).health"),
  `croc r2: ${mc.mcStatsFor("croc_r3_t1", 2).health}`);

/* 4. The place's own panels and mobs. */
const pick = read("src/features/creatures/PlacePicker.tsx");
check("12. \"Spider by biome\" shows only with a spider in the place", pick.includes("{pick ? <SpiderSlots pick={pick} /> : null}"));
check("13. \"Lives here\" lists who really walks there now; a cave has no villagers",
  pick.includes("livesNow(stage())") && !pick.includes("lives here: ${spot.mobs") && pick.includes('if (cave) g.mobs = g.mobs.filter((m) => m.kind !== "villager")'));
check("14. A loaded place gets its own animals (the old ground's go, its chunks load afresh)",
  read("src/features/creatures/prey.ts").includes("reset() {") && read("src/features/models/stage/places.ts").includes("preyFieldOf(this.scene).reset();"));

process.exit(done());
