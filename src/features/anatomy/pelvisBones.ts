/** The pelvis: two broad wings on a wedge of sacrum, a socket round each thighbone's head, and the ring closed in front. */
import * as THREE from "three";
import { tuckUnderSkin } from "./bodyOutline.ts";
import { between, edge, join, knob, rod, sheet, type P3 } from "./boneSheets.ts";

/** The left socket's hollow: its middle and radius. */
export const HIP_SOCKET = { at: [0.0899, 0.9081, 0.0018] as P3, radius: 0.0280 } as const;
/** The left thighbone's head: 4.8 cm across, resting against the deep end of the socket. */
export const FEMUR_HEAD = { at: [0.0861, 0.9097, 0.0005] as P3, radius: 0.024 } as const;

/** Which way the socket opens: out, and a little forward and down. */
const OPENS = new THREE.Vector3(0.86, -0.36, 0.3).normalize();

function socket(): THREE.BufferGeometry {
  const near = HIP_SOCKET.radius + 0.0012;
  const profile: THREE.Vector2[] = [];
  const reach = 88;
  for (let i = 0; i <= 10; i++) {
    const a = THREE.MathUtils.degToRad((reach * i) / 10);
    profile.push(new THREE.Vector2(Math.max(1e-5, near * Math.sin(a)), -near * Math.cos(a)));
  }
  for (let i = 10; i >= 0; i--) {
    const a = THREE.MathUtils.degToRad((reach * i) / 10);
    const far = near + 0.0045 + 0.0012 * (i / 10);
    profile.push(new THREE.Vector2(Math.max(1e-5, far * Math.sin(a)), -far * Math.cos(a)));
  }
  /* Inner face last, so the lathe faces out. */
  const geo = new THREE.LatheGeometry(profile.reverse(), 22);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), OPENS));
  return geo.translate(...HIP_SOCKET.at);
}

/** The socket's lip: a thin ring round the rim, leaving the head in view. */
function socketRing(side: 1 | -1): THREE.BufferGeometry {
  return join([
    new THREE.TorusGeometry(HIP_SOCKET.radius + 0.0034, 0.002, 8, 36)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), OPENS))
      .translate(...HIP_SOCKET.at),
  ], side);
}

function ilium(side: 1 | -1): THREE.BufferGeometry {
  const back: P3 = [0.043, 0.986, -0.066];
  const front: P3 = [0.114, 0.97, 0.05];
  const crest = edge(back, [0.074, 1.011, -0.06], [0.108, 1.016, -0.028], [0.124, 1.006, 0.012], front);
  const low = edge([0.034, 0.944, -0.069], [0.056, 0.93, -0.044], [0.078, 0.932, -0.016], [0.088, 0.939, 0.014], [0.102, 0.94, 0.04]);
  const wing = between(crest, low, edge(back, [0.039, 0.965, -0.068], [0.034, 0.944, -0.069]), edge(front, [0.107, 0.957, 0.047], [0.102, 0.94, 0.04]));
  return join([
    /* Thin in the middle of the wing, thicker towards the socket and the sacrum. */
    sheet(22, 12, (u, v) => 0.0055 + 0.005 * v + 0.004 * Math.pow(1 - u, 3), [0.01, 0.96, 0.05], (u, v) => {
      const p = wing(u, v);
      /* Hollow on the inside, full on the outside. */
      return p.add(new THREE.Vector3(0.006, 0, -0.004).multiplyScalar(Math.sin(u * Math.PI) * Math.sin(v * Math.PI)));
    }, 0),
    rod((t) => crest(t).add(new THREE.Vector3(-0.002, 0, 0.0015)), 22, 8, (t) => [0.0052 + 0.0014 * Math.sin(t * Math.PI * 3) ** 2, 0.005]),
    socket(),
  ], side);
}

function ischium(side: 1 | -1): THREE.BufferGeometry {
  return join([
    rod(edge([0.083, 0.886, -0.02], [0.077, 0.866, -0.03], [0.067, 0.85, -0.03], [0.054, 0.85, -0.006], [0.038, 0.856, 0.026], [0.026, 0.863, 0.047]), 30, 12, (t) => {
      const seat = Math.exp(-Math.pow((t - 0.32) / 0.2, 2));
      return [0.0055 + 0.0065 * seat + 0.003 * (1 - t), 0.0058 + 0.0055 * seat + 0.003 * (1 - t)];
    }),
  ], side);
}

/** One side's bar to the socket, and the short bar down to the sit-bone. */
function pubis(side: 1 | -1): THREE.BufferGeometry {
  return join([
    rod(edge([0.076, 0.899, 0.02], [0.058, 0.9, 0.042], [0.036, 0.896, 0.06], [0.014, 0.889, 0.069]), 20, 12, (t) => [0.0055 + 0.004 * (1 - t) ** 2, 0.0065 + 0.003 * (1 - t) ** 2]),
    rod(edge([0.012, 0.876, 0.066], [0.019, 0.868, 0.057], [0.0265, 0.863, 0.0465]), 10, 10, () => [0.005, 0.006]),
  ], side);
}

/** The two bodies and the pad that joins them in front. */
function symphysis(): THREE.BufferGeometry {
  return join([
    knob([0.0125, 0.883, 0.067], [0.0105, 0.0155, 0.0075]), knob([-0.0125, 0.883, 0.067], [0.0105, 0.0155, 0.0075]),
    knob([0, 0.884, 0.0675], [0.005, 0.0145, 0.0068]),
  ]);
}

/** Half the sacrum's width from its top to its tip. */
const sacrumHalf = (t: number): number => 0.047 - 0.036 * Math.pow(t, 0.85);

function sacrum(): THREE.BufferGeometry {
  const line = edge([0, 0.992, -0.052], [0, 0.968, -0.063], [0, 0.942, -0.073], [0, 0.916, -0.077], [0, 0.894, -0.076]);
  return join([
    rod(line, 18, 18, (t) => [sacrumHalf(t) * (1 + 0.012 * Math.cos(t * 5 * Math.PI * 2)), 0.0165 - 0.0095 * t], [0, 0, 1]),
    /* The ridge down its back. */
    rod((t) => line(0.1 + 0.7 * t).add(new THREE.Vector3(0, 0, -0.0145 + 0.007 * t)), 20, 8, (t) => [0.0032, 0.0045 + 0.0012 * Math.cos(t * 4 * Math.PI * 2)], [0, 0, 1]),
  ]);
}

/** The bone with this id in body coordinates, or null if it is not part of the fitted pelvis. */
export function buildPelvisBone(id: string): THREE.BufferGeometry | null {
  const side = id.endsWith("-right") ? -1 : 1;
  const build = (): THREE.BufferGeometry | null => {
    switch (id.replace(/-(left|right)$/, "")) {
      case "bone-ilium": return ilium(side);
      case "cart-hip-acetabular-labrum": return socketRing(side);
      case "bone-ischium": return ischium(side);
      case "bone-pubis": return pubis(side);
      case "bone-pubis-symphysis": return symphysis();
      case "bone-sacrum": return sacrum();
      default: return null;
    }
  };
  const geo = build();
  return geo && tuckUnderSkin(geo, undefined, 0.004);
}
