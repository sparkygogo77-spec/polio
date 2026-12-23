/**
 * 🧬 HELIX: the three.js scene. Two strands wound round each other, one rung per
 * source (index 0 at the top), dim drifting "screens" behind. The canvas is
 * clear, so the Builder's own backdrop shows through.
 */
import * as THREE from "three";
import { lateSize } from "@/core/lib/lateSize";

const GAP = 0.62; // height between rungs
const RADIUS = 1.5;
const TWIST = 0.55; // radians per rung
const RUNG_COLOURS = [0x38d9ff, 0x7c6bff, 0xff5fb0, 0xffb02e, 0x3ee58a];

export type HelixScene = {
  setRungs(ids: string[]): void;
  select(id: string | null): void;
  setScreens(on: boolean): void;
  dispose(): void;
};
export type HelixEvents = {
  hover(id: string | null, x: number, y: number): void;
  /** A press that did not drag: the rung under it (or null) and where it was. */
  pick(id: string | null, x: number, width: number): void;
};

export function createHelix(host: HTMLElement, on: HelixEvents): HelixScene {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const el = renderer.domElement;
  el.style.cssText = "position:absolute;inset:0;width:100%;height:100%;touch-action:none";
  host.appendChild(el);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  const helix = new THREE.Group();
  const screens = new THREE.Group();
  scene.add(helix, screens, new THREE.AmbientLight(0xffffff, 1.4));
  const sun = new THREE.DirectionalLight(0xffffff, 1.8);
  sun.position.set(3, 4, 6);
  scene.add(sun);

  const screenGeo = new THREE.PlaneGeometry(3.2, 1.9);
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(screenGeo, new THREE.MeshBasicMaterial({ color: RUNG_COLOURS[i % 5], transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false }));
    m.position.set((i % 2 ? 1 : -1) * (2.5 + (i % 3) * 1.6), (i - 3) * 1.5, -5 - (i % 3) * 2);
    m.rotation.y = (i % 2 ? -1 : 1) * 0.45;
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(screenGeo), new THREE.LineBasicMaterial({ color: RUNG_COLOURS[i % 5], transparent: true, opacity: 0.22 })));
    m.userData.home = m.position.clone();
    screens.add(m);
  }

  let rungs: { id: string; mesh: THREE.Mesh; hit: THREE.Mesh; angle: number; y: number }[] = [];
  let selected: string | null = null;
  let hovered: string | null = null;
  let yaw = 0.4, goalYaw = 0.4, height = 0, goalHeight = 0, zoom = 1;

  const clear = () => {
    helix.traverse((o) => {
      if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
    });
    helix.clear();
    rungs = [];
  };

  function setRungs(ids: string[]) {
    clear();
    const top = ((ids.length - 1) * GAP) / 2;
    const point = (i: number, phase: number) => new THREE.Vector3(Math.cos(i * TWIST + phase) * RADIUS, top - i * GAP, Math.sin(i * TWIST + phase) * RADIUS);
    for (const [phase, colour] of [[0, 0x38d9ff], [Math.PI, 0xff5fb0]] as const) {
      const pts: THREE.Vector3[] = [];
      for (let i = -1; i <= ids.length; i += 0.25) pts.push(point(i, phase));
      helix.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 3, 0.07, 10), new THREE.MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: 0.45 })));
    }
    rungs = ids.map((id, i) => {
      const a = point(i, 0), b = point(i, Math.PI), mid = a.clone().add(b).multiplyScalar(0.5);
      const colour = RUNG_COLOURS[i % 5]!;
      const bar = (r: number, mat: THREE.Material) => {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 10), mat);
        m.position.copy(mid);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
        m.userData.id = id;
        helix.add(m);
        return m;
      };
      const mesh = bar(0.075, new THREE.MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: 0.25 }));
      /* A fatter unseen bar, so a thin rung is easy to press. */
      const hit = bar(0.24, new THREE.MeshBasicMaterial({ visible: false }));
      return { id, mesh, hit, angle: i * TWIST, y: mid.y };
    });
    /* Start with the top of the list in view. */
    height = goalHeight = Math.max(0, top - 2.6);
    select(selected);
  }

  function paint() {
    for (const r of rungs) {
      const m = r.mesh.material as THREE.MeshStandardMaterial;
      const lit = r.id === selected, near = r.id === hovered;
      m.emissiveIntensity = lit ? 1.3 : near ? 0.8 : selected ? 0.1 : 0.25;
      r.mesh.scale.set(lit ? 2.1 : near ? 1.5 : 1, 1, lit ? 2.1 : near ? 1.5 : 1);
    }
  }

  function select(id: string | null) {
    selected = id;
    const r = rungs.find((x) => x.id === id);
    if (r) {
      /* Turn the rung side-on to the camera (shortest way round) and bring it to the middle. */
      const want = r.angle;
      goalYaw = want + Math.round((yaw - want) / Math.PI) * Math.PI;
      goalHeight = r.y;
    }
    paint();
  }

  const ray = new THREE.Raycaster();
  const under = (e: PointerEvent) => {
    const box = el.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), camera);
    const found = ray.intersectObjects(rungs.map((r) => r.hit), false)[0];
    return { id: (found?.object.userData.id as string | undefined) ?? null, x: e.clientX - box.left, y: e.clientY - box.top };
  };
  const hover = (id: string | null, x: number, y: number) => {
    if (id !== hovered) { hovered = id; paint(); el.style.cursor = id ? "pointer" : "grab"; }
    on.hover(id, x, y);
  };

  let drag: { x: number; y: number; moved: number } | null = null;
  el.onpointerdown = (e) => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; el.setPointerCapture(e.pointerId); };
  el.onpointermove = (e) => {
    if (!drag) { const u = under(e); hover(u.id, u.x, u.y); return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag = { x: e.clientX, y: e.clientY, moved: drag.moved + Math.abs(dx) + Math.abs(dy) };
    goalYaw = yaw = yaw + dx * 0.01;
    const reach = (rungs.length * GAP) / 2;
    goalHeight = height = THREE.MathUtils.clamp(height + dy * 0.012 * zoom, -reach, reach);
    hover(null, 0, 0);
  };
  el.onpointerup = (e) => {
    const still = drag && drag.moved < 6;
    drag = null;
    if (!still) return;
    const u = under(e);
    on.pick(u.id, u.x, el.clientWidth);
  };
  el.onpointercancel = () => { drag = null; };
  el.onpointerleave = () => hover(null, 0, 0);
  el.addEventListener("wheel", (e) => { e.preventDefault(); zoom = THREE.MathUtils.clamp(zoom * Math.exp(e.deltaY * 0.001), 0.4, 2.5); }, { passive: false });

  const late = lateSize(() => {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  });
  const size = new ResizeObserver(late.mark);
  size.observe(host);

  let frame = 0;
  const tick = (ms: number) => {
    frame = requestAnimationFrame(tick);
    yaw += (goalYaw - yaw) * 0.12;
    height += (goalHeight - height) * 0.12;
    helix.rotation.y = yaw;
    late.settle();
    /* A narrow half needs the camera further back to keep the helix whole. */
    const distance = 10 * zoom * Math.max(1, 0.8 / camera.aspect);
    camera.position.set(0, height, distance);
    camera.lookAt(0, height, 0);
    screens.position.y = height;
    screens.children.forEach((s, i) => {
      const home = s.userData.home as THREE.Vector3;
      s.position.set(home.x + Math.sin(ms / 9000 + i) * 0.5, home.y + Math.cos(ms / 11000 + i * 2) * 0.35, home.z);
    });
    renderer.render(scene, camera);
  };
  const run = () => {
    cancelAnimationFrame(frame);
    if (!document.hidden) frame = requestAnimationFrame(tick);
  };
  document.addEventListener("visibilitychange", run);
  run();

  return {
    setRungs,
    select,
    setScreens(show) { screens.visible = show; },
    dispose() {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", run);
      size.disconnect();
      clear();
      screens.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
      });
      renderer.dispose();
      renderer.forceContextLoss();
      el.remove();
    },
  };
}
