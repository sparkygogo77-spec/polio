/** Short, bounded angular recoil in local joint space. Sample by elapsed time so frame rate
 * does not change the peak. Each motor returns to rest without a per-frame physics allocation. */
export class ImpactPose {
  private age = 2;
  private force = 0;
  private side = 1;
  private zone = "";
  neck = 0;
  bend = 0;
  stagger = 0;
  strike(zone: string | undefined, amount: number, dir: [number,number], yaw: number) {
    this.age = 0;
    this.force = Math.min(1.35, Math.max(0.3, amount) + Math.abs(this.bend));
    this.side = dir[0] * Math.cos(yaw) - dir[1] * Math.sin(yaw) > 0 ? -1 : 1;
    this.zone = zone || "body";
  }
  step(dt: number) {
    if (this.age >= 1.25) return;
    const t = this.age += Math.max(0,dt);
    const a = t >= 1.25 ? 0 : this.force;
    this.neck = this.side * a * (this.zone === "head" ? 0.66 : 0.16) * Math.exp(-7*t) * Math.sin(21*t);
    this.bend = this.side * a * (this.zone === "body" ? 0.31 : 0.12) * Math.exp(-5*t) * Math.sin(14*t);
    this.stagger = a * (this.zone === "limb" ? 0.68 : 0.13) * Math.exp(-4*t) * Math.sin(9*t);
  }
}
