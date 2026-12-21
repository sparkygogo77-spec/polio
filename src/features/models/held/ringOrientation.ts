import { Quaternion, Vector3 } from "three";

const up = new Vector3(0, 1, 0);

/** Turn the band's +Z normal to model forward (+X), keeping the top at +Y. */
export function ringOrientation() {
  return new Quaternion().setFromAxisAngle(up, Math.PI / 2);
}

// First-person cameras look down -Z. Cancel wrist tilt without moving the anchor.
const inView = new Quaternion().setFromAxisAngle(up, Math.PI / 2).multiply(ringOrientation());
export function faceRingOutward(target: Quaternion, wrist: Quaternion) {
  return target.copy(wrist).invert().multiply(inView);
}
