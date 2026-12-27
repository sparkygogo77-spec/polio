/** The shoulder blade: a thin hollow triangle on the back of ribs 2 to 7, its ridge and tip, its hook, and the muscles over it. */
import * as THREE from "three";
import { tuckUnderSkin } from "./bodyOutline.ts";
import { edge, join, rod, sheet, type Edge, type P3 } from "./boneSheets.ts";
import { buildSideSheet, pressUnderTrunk, read, type Knots } from "./trunkMuscles.ts";

/** The middle and radius of the left upper-arm bone's head, as buildOrganShapeGeometry("humerus") draws it. */
export const ARM_HEAD = { at: [0.2153, 1.4128, -0.0077] as P3, radius: 0.023 } as const;
/** From the arm bone's head back to its socket. */
const TO_SOCKET = new THREE.Vector3(-0.8, -0.05, -0.55).normalize();
/** How wide the shallow socket opens, in degrees from its middle. */
const SOCKET_REACH = 36;

/** The rib cage at each height of the back: half its width, its depth, and where its middle lies front to back. */
const CAGE: Knots = [
  [1.4075, 0.1007, 0.0625, 0.0066], [1.3847, 0.121, 0.0733, 0.0113], [1.361, 0.1372, 0.0807, 0.0127], [1.3345, 0.1471, 0.085, 0.0129],
  [1.3065, 0.1541, 0.087, 0.0121], [1.278, 0.1568, 0.0866, 0.0107], [1.25, 0.1554, 0.0834, 0.0085], [1.2193, 0.15, 0.0764, 0.0034],
];

/** The back of the rib cage, `out` metres off the ribs' own middle lines. */
function cageBack(x: number, y: number, out: number): number {
  const share = Math.min(0.995, x / (read(CAGE, y, 1) + out));
  return read(CAGE, y, 3) - (read(CAGE, y, 2) + out) * Math.sqrt(1 - share * share);
}

/** The blade's outer face stands this far off the ribs' middle lines, and it is this thick. */
const OFF_RIBS = 0.0118;
const BLADE = 0.0036;
const INNER = edge([0.066, 1.402, 0], [0.0655, 1.372, 0], [0.069, 1.325, 0], [0.0765, 1.282, 0], [0.0865, 1.262, 0]);
const OUTER = edge([0.172, 1.412, -0.03], [0.17, 1.39, -0.032], [0.148, 1.36, -0.04], [0.126, 1.322, -0.05], [0.1065, 1.284, -0.062], [0.0915, 1.261, -0.07]);

/** The blade's outer face. It lies along the ribs, then runs straight out to the arm. */
function bladeAt(u: number, v: number, lift = 0): THREE.Vector3 {
  const from = INNER(v);
  const to = OUTER(v);
  const p = from.clone().lerp(to, u);
  /* The upper edge dips a little between its two corners. */
  p.y -= 0.006 * Math.sin(u * Math.PI) * Math.pow(1 - v, 4);
  const end = Math.min(to.z, cageBack(to.x, to.y, OFF_RIBS));
  let z = Math.min(cageBack(p.x, p.y, OFF_RIBS), end + (1 - u) * 0.2);
  for (let k = 0; k < 10; k++) {
    const at = (u * k) / 10;
    const near = cageBack(from.x + (to.x - from.x) * at, p.y, OFF_RIBS);
    z = Math.min(z, near + ((end - near) * (u - at)) / (1 - at));
  }
  return p.setZ(z - lift);
}

/** The ridge starts at the inner edge and climbs to the shoulder tip. Share across the blade, then down it. */
const ridgeFoot = (t: number): THREE.Vector3 => bladeAt(0.02 + 0.86 * t, 0.235 - 0.135 * t);

function socketDish(): THREE.BufferGeometry {
  const near = ARM_HEAD.radius + 0.0015;
  const profile: THREE.Vector2[] = [];
  const point = (r: number, i: number): void => {
    const a = THREE.MathUtils.degToRad((SOCKET_REACH * i) / 6);
    profile.push(new THREE.Vector2(Math.max(1e-5, r * Math.sin(a)), r * Math.cos(a)));
  };
  for (let i = 0; i <= 6; i++) point(near, i);
  for (let i = 6; i >= 0; i--) point(near + 0.0045, i);
  const geo = new THREE.LatheGeometry(profile, 20);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), TO_SOCKET));
  return geo.translate(...ARM_HEAD.at);
}

function scapula(side: 1 | -1): THREE.BufferGeometry {
  const lift = (t: number): number => 0.002 + 0.0085 * Math.pow(t, 0.8);
  const ridge: Edge = (t) => {
    const p = ridgeFoot(Math.min(1, Math.max(0, t)));
    return p.setZ(p.z - lift(Math.min(1, Math.max(0, t))) * 0.5);
  };
  const root = ridge(1);
  return join([
    /* Thin in the middle, firmer along the outer edge and towards the socket. */
    sheet(20, 18, (u, v) => BLADE + 0.0015 * Math.pow(u, 6) + 0.004 * Math.pow(u, 5) * Math.pow(1 - v, 5), [0.09, 1.34, 0.1], (u, v) => bladeAt(u, v), 0),
    rod(ridge, 16, 8, (t) => [0.0022 + 0.0014 * t, 0.0012 + lift(t) * 0.5], [0, 0.25, -1]),
    /* The shoulder tip: a flat bar over the joint to the end of the collarbone. */
    rod(edge([root.x - 0.01, root.y - 0.001, root.z], [0.1665, 1.4165, -0.0445], [0.179, 1.4305, -0.036], [0.1875, 1.4375, -0.019], [0.191, 1.4378, 0.006], [0.1905, 1.43, 0.0335]), 22, 10, (t) => [0.0032 + 0.0036 * Math.sin(Math.PI * Math.pow(t, 1.4)), 0.0034]),
    /* The neck and the socket. */
    rod(edge([0.156, 1.398, -0.0395], [0.176, 1.405, -0.0335], [0.1945, 1.4115, -0.0232]), 8, 12, (t) => [0.0045 + 0.004 * t, 0.0085 + 0.002 * t]),
    socketDish(),
    /* The hook in front, under the collarbone. */
    rod(edge([0.177, 1.41, -0.03], [0.1715, 1.425, -0.018], [0.1665, 1.4275, 0.002], [0.1705, 1.4225, 0.0185]), 14, 8, (t) => [0.0052 - 0.0018 * t, 0.0048 - 0.0014 * t]),
  ], side);
}

/** The socket's lip: a thin ring round the rim. */
function socketRing(side: 1 | -1): THREE.BufferGeometry {
  const r = ARM_HEAD.radius + 0.0015;
  const a = THREE.MathUtils.degToRad(SOCKET_REACH);
  return join([
    new THREE.TorusGeometry(r * Math.sin(a) + 0.0008, 0.0019, 8, 28)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), TO_SOCKET))
      .translate(...new THREE.Vector3(...ARM_HEAD.at).addScaledVector(TO_SOCKET, r * Math.cos(a)).toArray()),
  ], side);
}

/** A flat muscle lying on the blade between two shares of its height, `off` metres over the bone. */
function overBlade(v0: Edge, v1: Edge, off: number, thick: number, nu: number, nv: number): THREE.BufferGeometry {
  return sheet(nu, nv, thick, [0.09, 1.34, 0.1], (u, v) => {
    const a = v0(u);
    const b = v1(u);
    const swell = Math.sin(Math.PI * Math.min(1, Math.max(0, v))) * 0.0016 + 0.0004 * Math.cos(v * 5 * Math.PI * 2);
    const p = bladeAt(Math.min(1, a.x + (b.x - a.x) * v), Math.min(1, a.y + (b.y - a.y) * v), off + thick + swell);
    pressUnderTrunk(p, 0.0112);
    return p;
  }, 0);
}

/** Two bellies: one over the ridge, one under it, down to the blade's lower point. */
function rotatorCuff(side: 1 | -1): THREE.BufferGeometry {
  return join([
    overBlade(edge([0, 0, 0], [0.5, 0, 0], [0.96, 0, 0]), edge([0, 0.2, 0], [0.5, 0.135, 0], [0.96, 0.07, 0]), 0.0008, 0.005, 14, 6),
    overBlade(edge([0, 0.27, 0], [0.5, 0.205, 0], [1, 0.13, 0]), edge([0, 1, 0], [0.5, 1, 0], [1, 1, 0]), 0.0008, 0.005, 14, 18),
  ], side);
}

/** From the spine to the blade's inner edge, slanting down as it goes out. */
function rhomboid(side: 1 | -1): THREE.BufferGeometry {
  return join([sheet(12, 16, 0.005, [0.05, 1.34, 0.1], (u, v) => {
    const out = INNER(0.12 + 0.88 * v);
    const x = 0.012 + (out.x + 0.006 - 0.012) * u;
    const y = 1.425 - 0.115 * v + (out.y - (1.425 - 0.115 * v)) * u;
    const p = new THREE.Vector3(x, y, cageBack(x, y, OFF_RIBS + 0.0065) - 0.0004 * Math.cos(v * 6 * Math.PI * 2));
    pressUnderTrunk(p, 0.0112);
    return p;
  }, 0)], side);
}

/** The sheet over the side ribs, and its back part, which runs on between the ribs and the blade. */
function serratus(side: 1 | -1): THREE.BufferGeometry {
  const back = sheet(18, 14, 0.003, [0, 1.3, 0], (u, v) => {
    /* Its hem rises towards the front, so it never comes out through the side belly muscle. */
    const y = 1.37 - (0.17 - 0.026 * Math.min(1, Math.max(0, (u - 0.5) / 0.3))) * v;
    const round = THREE.MathUtils.degToRad(26 + 76 * u);
    const out = 0.0076 - 0.0005 * (1 + Math.cos((v - 0.3 * u) * 6 * Math.PI * 2));
    return new THREE.Vector3((read(CAGE, y, 1) + out) * Math.sin(round), y, read(CAGE, y, 3) - (read(CAGE, y, 2) + out) * Math.cos(round));
  }, 0);
  return join([buildSideSheet("serratus", 1), back], side);
}

/** The shoulder part with this id in body coordinates, or null if it is not one built here. */
export function buildShoulderPart(id: string): THREE.BufferGeometry | null {
  const side = id.endsWith("-right") ? -1 : 1;
  const build = (): THREE.BufferGeometry | null => {
    switch (id.replace(/-(left|right)$/, "")) {
      case "bone-scapula": return scapula(side);
      case "cart-shoulder-glenoid-labrum": return socketRing(side);
      case "musc-rotator-cuff": return rotatorCuff(side);
      case "musc-rhomboids": return rhomboid(side);
      case "musc-serratus-anterior": return serratus(side);
      default: return null;
    }
  };
  const geo = build();
  return geo && tuckUnderSkin(geo, undefined, id.startsWith("musc-") ? 0.0003 : 0.003);
}
