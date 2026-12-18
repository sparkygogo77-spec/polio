import * as THREE from "three";

type Joint = { node: THREE.Object3D; home: THREE.Quaternion; axis: THREE.Vector3; bend: number; speed: number; rest: number; limit: number };
const step = 1 / 120;
const halfTurn = Math.PI / 2;

/** Angular joints on the existing voxel rig. Only falling characters allocate a solver. */
export class Ragdoll {
  private joints: Joint[] = [];
  private axis = new THREE.Vector3();
  private turn = new THREE.Quaternion();
  private bounds = new THREE.Box3();
  private body = new THREE.Box3();
  private angle = 0;
  private speed: number;
  private height = 0;
  private vy = 0;
  private elapsed = 0;
  private carry = 0;
  private settled?: number;
  private heading: number;
  private readonly parts: THREE.Mesh[] = [];
  constructor(private root: THREE.Group, direction: [number, number], zone: string | undefined, power: number) {
    this.heading = root.rotation.y;
    const [x,z] = direction;
    this.axis.set(z,0,-x).normalize();
    if (this.axis.lengthSq() < 0.5) this.axis.set(1,0,0);
    const strength = Math.max(0.6, Math.min(power, 1.65));
    this.speed = (zone === "head" ? 3.3 : 2.25) * strength;
    this.vy = strength * 0.7;
    // Ignore items dropped or hidden by the actor before the hit.
    root.traverseVisible(n => { if (n instanceof THREE.Mesh && !(n instanceof THREE.SkinnedMesh)) this.parts.push(n); });
    const side = Math.cos(this.heading)*x - Math.sin(this.heading)*z;
    root.traverse(n => {
      const key = n.name, leg = key.endsWith(" leg"), arm = key.startsWith("arm_"), fore = key.startsWith("elbow_");
      if (!(leg || arm || fore || key === "arms" || key === "head")) return;
      if (n instanceof THREE.Mesh && key !== "arms") return;
      const sign = key.includes("left") ? 1 : -1;
      const hit = zone?.includes(leg ? "leg" : arm || fore ? "arm" : "head");
      const axis = new THREE.Vector3(fore ? -1 : leg ? 0.34 : 0.52,0,fore ? 0 : sign).normalize();
      const limit = leg ? 0.52 : arm ? 1.35 : fore ? 1.1 : 0.38;
      const rest = (fore ? 0.47 : leg ? 0.18 : arm ? 0.78 : 0.16) * (1 + sign * side * 0.37);
      this.joints.push({ node:n, home:n.quaternion.clone(), axis, bend:0, speed:(hit ? 7 : 2.2)*strength*(1+sign*0.18), rest, limit });
    });
  }
  private integrate() {
    this.elapsed += step;
    this.speed += (10 * Math.sin(this.angle) - 1.25 * this.speed) * step;
    this.angle += step * this.speed;
    if (this.angle >= halfTurn) {
      this.angle = halfTurn;
      if (this.speed > 0.65) {
        for (const j of this.joints) j.speed -= this.speed * j.limit * 0.85;
        this.speed *= -0.16;
      } else this.speed = 0;
    }
    for (const j of this.joints) {
      const torque = 48 * (j.rest * Math.sin(this.angle) - j.bend) - 9 * j.speed;
      j.speed += torque * step;
      j.bend += j.speed * step;
      if (Math.abs(j.bend) > j.limit) {
        j.bend = Math.sign(j.bend) * j.limit;
        j.speed *= -0.12;
      }
    }
    this.vy -= 14 * step;
    this.height += this.vy * step;
    if (this.height < 0) { this.height = 0; this.vy = this.vy < -0.65 ? -0.17*this.vy : 0; }
  }
  pose(dt: number, ground: number, recovery: number) {
    if (this.settled !== undefined && !recovery) { this.root.position.y = ground + this.settled; return; }
    this.carry += Math.min(0.1, Math.max(0,dt));
    while (this.carry + 1e-9 >= step && this.elapsed < 2.4) { this.integrate(); this.carry -= step; }
    const weight = 1 - recovery * recovery * (3 - 2 * recovery);
    const root = this.root;
    root.rotation.set(0,this.heading,0);
    root.rotateOnWorldAxis(this.axis, this.angle * weight);
    for (const j of this.joints) j.node.quaternion.copy(j.home).multiply(this.turn.setFromAxisAngle(j.axis,j.bend * weight));
    root.position.y = ground;
    if (!weight) return;
    // Compute contact from each part's oriented bounds, not the box around an upright actor.
    root.updateWorldMatrix(true,true);
    this.bounds.makeEmpty();
    for (const part of this.parts) {
      if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
      this.bounds.union(this.body.copy(part.geometry.boundingBox!).applyMatrix4(part.matrixWorld));
    }
    if (!this.bounds.isEmpty()) root.position.y += ground - this.bounds.min.y + this.height * weight;
    if (this.elapsed >= 2.4 && !recovery) this.settled = root.position.y - ground;
  }
}
