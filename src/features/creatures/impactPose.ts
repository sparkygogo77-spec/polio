/** Seconds until a hit has fully settled. */
const REST = 1.25;

/** Short, bounded angular recoil in local joint space. Sample by elapsed time so frame rate
 * does not change the peak. Each motor returns to rest without a per-frame physics allocation. */
export class ImpactPose {
  private age = REST;
  private force = 0;
  private side = 1;
  private zone = "";
  neck = 0;
  bend = 0;
  stagger = 0;
  strike(zone: string | undefined, amount: number, dir: [number,number], yaw: number) {
    this.age = 0;
    // A hit whose strength is no real number lands as the lightest one; a direction that is none falls to the usual side.
    const push = Number.isFinite(amount) ? Math.max(0.3, amount) : 0.3;
    this.force = Math.min(1.35, push + (Number.isFinite(this.bend) ? Math.abs(this.bend) : 0));
    const aimed = Number.isFinite(dir[0]) && Number.isFinite(dir[1]) && Number.isFinite(yaw);
    this.side = aimed && dir[0] * Math.cos(yaw) - dir[1] * Math.sin(yaw) > 0 ? -1 : 1;
    this.zone = zone || "body";
  }
  step(dt: number) {
    if (!(dt > 0)) return;
    const t = this.age + dt;
    // Settled: plain zeros. The maths below would make NaN of an endless step (0 * Infinity) and can leave a -0.
    if (t >= REST) { this.age = REST; this.neck = this.bend = this.stagger = 0; return; }
    this.age = t;
    const a = this.force;
    this.neck = this.side * a * (this.zone === "head" ? 0.66 : 0.16) * Math.exp(-7*t) * Math.sin(21*t);
    this.bend = this.side * a * (this.zone === "body" ? 0.31 : 0.12) * Math.exp(-5*t) * Math.sin(14*t);
    this.stagger = a * (this.zone === "limb" ? 0.68 : 0.13) * Math.exp(-4*t) * Math.sin(9*t);
  }
}
