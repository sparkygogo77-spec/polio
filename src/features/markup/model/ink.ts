/**
 * 🎯 MARK3D: strokes drawn on the model's surface, in the scene, so they turn with it. A fat line (constant
 * pixels wide) through the anchors, lifted a hair off the surface along its normals so it never sinks in; a faint
 * copy drawn through the model shows where a stroke is behind it. An arrow ends in a small cone.
 */
import * as THREE from "three";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";

const size = new THREE.Vector2();

function fatLine(points: THREE.Vector3[], color: string, width: number, behind: boolean): Line2 {
  const g = new LineGeometry();
  g.setPositions(points.flatMap((p) => [p.x, p.y, p.z]));
  const m = new LineMaterial({ color: new THREE.Color(color).getHex(), linewidth: width, worldUnits: false, transparent: true, opacity: behind ? 0.22 : 1, depthTest: !behind, depthWrite: false });
  const line = new Line2(g, m);
  line.computeLineDistances();
  line.renderOrder = behind ? 1 : 2;
  /* The line's width is in screen pixels: it needs the canvas's size at every draw. */
  line.onBeforeRender = (r) => { r.getSize(size); m.resolution.copy(size); };
  return line;
}

/** One stroke's objects: `points` already lifted off the surface, in model space. */
export function inkObject(points: THREE.Vector3[], o: { width?:number; color: string; arrow: boolean; closed: boolean; head: number; onTop?: boolean }): THREE.Group {
  const g = new THREE.Group();
  g.name = "__mark3d-stroke";
  const pts = o.closed && points.length > 2 ? [...points, points[0]!] : points.length === 1 ? [points[0]!, points[0]!.clone().addScalar(1e-5)] : points;
  g.add(fatLine(pts, o.color, (o.width??5)/2, true));
  /* 💡 LIGHTLOOP: an "as drawn" mark lies on a flat pane at the model's depth; drawn over the model, never cut by it, so it reads as drawn. */
  const front = fatLine(pts, o.color, o.width??5, false); // 🔦 LABFIX: a bolder line (J: "i cant draw as easily")
  if (o.onTop) { (front.material as LineMaterial).depthTest = false; front.renderOrder = 3; }
  g.add(front);
  if (o.arrow && pts.length > 1) {
    const tip = pts[pts.length - 1]!;
    const from = [...pts].reverse().find((p) => p.distanceTo(tip) > o.head) ?? pts[0]!;
    const dir = tip.clone().sub(from).normalize();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(o.head * 0.45, o.head, 14), new THREE.MeshBasicMaterial({ color: o.color, transparent: true }));
    cone.position.copy(tip).addScaledVector(dir, -o.head / 2);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    cone.renderOrder = 2;
    g.add(cone);
  }
  return g;
}

/** Dims (or brings back) a stroke's objects, for a correction's own picture. */
export function setInkOpacity(g: THREE.Object3D, k: number) {
  /* 🖍 MARKNOTES: a picked thing's skin dims by its own strength. */
  const skin = g.userData.skin as THREE.ShaderMaterial | undefined;
  if (skin) { skin.uniforms.k!.value = k; return; }
  g.traverse((o) => {
    const m = (o as THREE.Mesh).material as (THREE.Material & { userData: { base?: number } }) | undefined;
    if (!m || Array.isArray(m)) return;
    if (m.userData.base === undefined) m.userData.base = m.opacity;
    m.opacity = m.userData.base * k;
  });
}

export function disposeInk(g: THREE.Object3D) {
  (g.userData.off as (() => void) | undefined)?.();
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose?.();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose?.();
  });
}
