/**
 * 🌍 SANDWORLD (J, 15 Dec, note 63: "these villagers cant be selected for some reason when everything should, i should be
 * able to blow his brains out too, and kill him and all that"; "the gun hit registration is very poor on the zombies"):
 * everyone in the sandbox besides the creatures is something your gun and your powers hit: the sandbox's own villager,
 * the villagers acting a round out, a place's stand-in villagers and creepers, and the zombies. Each takes the round's real
 * damage where it went in, is thrown by it, falls when killed and (villagers) gets up again.
 */
import type * as THREE from "three";
import type { Creature } from "@/features/play/kit";
import type { Companion } from "@/features/creatures/companion/companion";
import type { Standins } from "@/features/creatures/standins";
import type { ModelStage } from "../viewer";
import { applyLiveAnatomyHit } from "@/features/sandbox/anatomyLayers";

const villager = (id: string, man: Companion): Creature => ({
  id, root: man.person, name: `villager ${man.name}`, alive: () => man.alive,
  hurt: (d, by, hit) => man.hurt(d, by, hit),
});

/** The people, stand-ins and zombies of this sandbox as things to hit. */
export function worldTargets(st: ModelStage): Creature[] {
  const out: Creature[] = [];
  if (st.person && st.person.person.visible) out.push(villager("villager", st.person));
  for (const p of st.rounds?.cast.list ?? []) out.push(villager(`cast_${p.key}`, p.man));
  const mobs = (st.gen as unknown as { mobs?: Standins } | null)?.mobs;
  for (const m of mobs?.list ?? []) if (m.root.visible) out.push({ id: `standin_${m.kind}_${mobs!.list.indexOf(m)}`, root: m.root, name: m.kind, alive: () => m.down === null, hurt: (d, by, hit) => mobs!.hurt(m, d, by, hit?.burst ? 1e6 : hit?.damage, hit?.zone, hit?.caliber, hit?.point), ...(m.kind === "villager" ? { ignite: (where = "torso") => { mobs!.villagerFire(m, where); } } : {}) });
  for (const z of st.zombieMode?.handTargets() ?? []) out.push(z);
  return out;
}

/** The same targets; a hit on one with layered anatomy also peels it where the round went in. */
export function peelTargets(st: ModelStage, list: Creature[]): Creature[] {
  return list.map((t) => ({
    ...t,
    hurt: (d, by, hit) => {
      if (t.alive?.() === false) return;
      t.hurt(d, by, hit);
      if (applyLiveAnatomyHit(t.root, hit)) { st.dirty = true; st.rest(false); }
    },
  }));
}

/** The selectable bodies among them (Select in Mark models): each villager and stand-in by the name it goes by. */
export function worldBodies(st: ModelStage): { root: THREE.Object3D; name: string }[] {
  return [
    ...(st.rounds?.cast.list ?? []).map((p) => ({ root: p.man.person as THREE.Object3D, name: `villager ${p.man.name}` })),
    ...(st.zombieMode?.handTargets() ?? []).map((z) => ({ root: z.root, name: "zombie" })),
  ];
}
