/**
 * 🎪 SANDSTAGE (J, 13 Dec 2026: "I want to see randomly true generated villagers performing these actions, from shooting a
 * clip till empty and when i click on him he gets a reload, another one shooting until his gun is emty and i can see him
 * carrying an empty gun"): the villagers who act a round out. Each is the sandbox person's own body and hands
 * (creatures/companion) with looks, a name and a magazine of their own; they live only while the round is out.
 */
import * as THREE from "three";
import type { ModelStage } from "@/features/models/viewer";
import { Companion, type Gift } from "@/features/creatures/companion/companion";
import { PersonBody, randomLooks } from "@/features/creatures/companion/body";
import { VILLAGER_NAMES } from "@/features/models/anvil/items";

export type Player = { man: Companion; key: string };
export class Cast {
  list: Player[] = [];
  private ver = 0;
  constructor(readonly st: ModelStage) {}
  /** One villager at a spot with a thing in his hands. `mag`: shots he starts with. */
  async add(key: string, gift: Gift, x: number, z: number, mag: number | null): Promise<Companion | null> {
    const me = this.ver, body = new PersonBody(randomLooks(Math.random)), g = body.root;
    const used = new Set([this.st.person?.name, ...this.list.map((p) => p.man.name)]), names = VILLAGER_NAMES.filter((n) => !used.has(n));
    g.name = "sim_person_cast"; g.userData.body = body; g.userData.head = body.head; g.userData.name = names[Math.floor(Math.random() * names.length)] ?? "Walt";
    const y = this.st.groundAt(x, z); g.position.set(x, y ?? 0, z); g.rotation.y = Math.random() * Math.PI * 2;
    this.st.scene.add(g); this.st.sun.dress(g);
    const man = new Companion(this.st, g);
    man.mag = mag; man.home = { x, z, r: 2 }; man.needs.left = 0;
    this.list.push({ man, key });
    const ok = await man.give(gift, g.position.clone().add(new THREE.Vector3(0, 1.8, 0.4)));
    if (me !== this.ver || !ok) { if (me === this.ver) this.remove(man); return null; }
    return man;
  }
  private remove(man: Companion) { man.dispose(); man.person.removeFromParent(); man.person.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !m.parent?.userData.kept) m.geometry.dispose(); }); this.list = this.list.filter((p) => p.man !== man); }
  clear() { this.ver++; for (const p of [...this.list]) this.remove(p.man); this.st.sun.stale = true; }
  step(dt: number) { for (const { man } of this.list) { man.needs.food = 20; man.needs.left = 0; man.step(dt); } }
  /** Who is under the pointer, and whether it is the thing in their hands. */
  hit(ray: THREE.Ray): { p: Player; held: boolean; d: number } | null {
    let best: { p: Player; held: boolean; d: number } | null = null; const b = new THREE.Box3(), v = new THREE.Vector3();
    for (const p of this.list) {
      const at = p.man.person.position;
      b.setFromCenterAndSize(v.copy(at).setY(at.y + 1), new THREE.Vector3(1, 2.2, 1));
      const far = ray.intersectBox(b, v) ? v.distanceTo(ray.origin) : Infinity; let held = Infinity;
      const h = p.man.held;
      if (h?.pivot.visible) { b.setFromObject(h.pivot).expandByScalar(0.04); if (ray.intersectBox(b, v)) held = v.distanceTo(ray.origin); }
      const d = Math.min(far, held); if (d < (best?.d ?? Infinity)) best = { p, held: held < Infinity, d };
    }
    return best;
  }
  state() { return this.list.map(({ man, key }) => { const q = this.st.toScreen(man.person.position.clone().setY(man.person.position.y + 0.5)); return { key, screen: [Math.round(q.x), Math.round(q.y)], ...man.state() }; }); }
}
