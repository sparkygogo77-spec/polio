/** Progress is SlideMotion's eased entry/exit blend. Angles in radians, +Z forward. */
export function computeThirdPersonSlidePose(slideProgress: number, hasGun: boolean) {
  const t = Math.max(0, Math.min(1, slideProgress));
  return {
    blend: t, drop: .47*t, recline: 31*Math.PI/180*t,
    lead: -1.32*t, tuck: 2.05*t, thigh: -1.85*t,
    track: hasGun ? t : 0, cant: hasGun ? -.14*t : 0,
  };
}
