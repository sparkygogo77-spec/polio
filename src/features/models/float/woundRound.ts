import { Box3, Vector3, type Mesh } from "three";
import { ownBox, shrunk, EFFECT } from "@/features/creatures/guest";
import { GUNS } from "@/features/play/hotbar";
import { setCharge } from "@/features/play/charge";
import type { ModelStage } from "../viewer";

/** Enter the normal player controller on solid ground looking at an actual actor. */
export function startWoundPlay(st: ModelStage, target: string) {
  if (!st.world || !st.root) return false;
  const actor = target === "main" ? st.root : st.guests.find(g => g.id === target)?.root;
  if (!actor) return false;
  actor.updateWorldMatrix(true, true);
  const bounds = new Box3(), torso = new Box3(), part = new Box3();
  const centres: Mesh[] = [];
  actor.traverseVisible(o=>{
    if (!(o as Mesh).isMesh || shrunk(o) || EFFECT.test(o.name) || /dragline|prey|web_|boulder|^wound/.test(o.name)) return;
    ownBox(o,part);
    bounds.union(part);
    if (/abdomen|torso|body|chest|seg_03/i.test(o.name)) { torso.union(part); centres.push(o as Mesh); }
  });
  if (bounds.isEmpty()) return false;
  const aim = (torso.isEmpty() ? bounds : torso).getCenter(new Vector3()), size = bounds.getSize(new Vector3());
  const distance = Math.max(4, Math.min(65, Math.max(size.x,size.y,size.z) * .52) + Math.min(4,size.y*.27));
  const pos = new Vector3();
  let found = false;
  for (let i=0; i<16; i++) {
    const angle = i*Math.PI/8 + (size.z > size.x ? Math.PI/2 : 0);
    const x = aim.x + Math.sin(angle)*distance, z = aim.z + Math.cos(angle)*distance;
    const ground = st.groundAt(x,z);
    if (ground == null || (st.oneWorld().waterAt(x,z) ?? -Infinity) > ground) continue;
    pos.set(x, ground + 1.62, z);
    if (st.solidAt(pos) || st.inBody(pos)) continue;
    if ([.2,.4,.6,.8].some(t=>st.solidAt(pos.clone().lerp(aim,t)))) continue;
    found = true; break;
  }
  if (st.flyer?.on) st.land();
  if (found) st.camera.position.copy(pos);
  st.controls.target.copy(aim);
  st.camera.lookAt(aim);
  st.camera.updateMatrixWorld();
  st.paused = false;
  const current = st.playKit()?.hotbar.held;
  st.holding = current?.kind === "gun" ? current : st.holding?.kind === "gun" ? st.holding : GUNS[5]!;
  setCharge({view:"fp"});
  st.fly("walk");
  if (st.flyer && centres.length) st.flyer.frameSubject = () => {
    if (!actor.parent || !actor.visible) return null;
    torso.makeEmpty();
    for (const m of centres) if (m.visible) torso.union(ownBox(m,part));
    return torso.isEmpty() ? null : torso.getCenter(aim);
  };
  st.rest(false);
  return true;
}
