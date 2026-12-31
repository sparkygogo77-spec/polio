/** The 3D picture of a SaberWorld. It only draws: every number comes from saberPhysics.ts. */
import * as THREE from "three";
import {
  CRYSTALS, HILT_LENGTH, PLINTH_TOP, bladesOf, heatColour, tipSpeed, type CrystalId, type MaterialId, type Piece, type SaberEvent, type SaberWorld, type V3,
} from "./saberPhysics";

export type HiltParts = { emitter: "flared" | "slotted" | "shroud"; switch: "button" | "box" | "ring"; grip: "ribbed" | "wrapped" | "plain"; pommel: "cap" | "ring" | "spike" };
export const HILT_CHOICES: { [K in keyof HiltParts]: readonly HiltParts[K][] } = {
  emitter: ["flared", "slotted", "shroud"], switch: ["button", "box", "ring"], grip: ["ribbed", "wrapped", "plain"], pommel: ["cap", "ring", "spike"],
};
export type SaberLook = { crystal: CrystalId; hilt: HiltParts };
export type SaberScene = { draw: (w: SaberWorld, look: SaberLook, events: SaberEvent[], dt: number) => void; orbit: (dx: number, dy: number) => void; zoom: (d: number) => void; dispose: () => void };

/** A small blocky texture: `paint` gives the brightness and tint of each of its 16×16 squares. */
function blocky(paint: (x: number, y: number, n: number) => [number, number, number], repeat = 1): THREE.DataTexture {
  const S = 16, data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const n = (((x * 73 + y * 151) ^ (x * y * 7)) & 15) / 15;
    data.set([...paint(x, y, n).map((v) => Math.max(0, Math.min(255, Math.round(v)))), 255], (y * S + x) * 4);
  }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
const SKINS: Record<MaterialId, { paint: Parameters<typeof blocky>[0]; metal: number; rough: number }> = {
  wood: { paint: (x, y, n) => { const g = (x % 5 === 0 ? -34 : 0) + n * 26 - 10; return [146 + g, 98 + g, 56 + g * 0.7]; }, metal: 0, rough: 0.9 },
  stone: { paint: (_x, _y, n) => [104 + n * 46, 108 + n * 46, 116 + n * 46], metal: 0, rough: 0.95 },
  steel: { paint: (x, y, n) => { const g = (y % 8 === 0 || x % 8 === 0 ? -40 : 0) + n * 14; return [126 + g, 142 + g, 164 + g]; }, metal: 0.75, rough: 0.38 },
  alloy: { paint: (x, y, n) => { const g = ((x + y) % 6 === 0 ? 34 : 0) + n * 18; return [150 + g, 136 + g, 98 + g]; }, metal: 0.9, rough: 0.25 },
};
const GLOW = {
  vertexShader: "varying vec3 vN; varying vec3 vE; void main(){ vec4 p = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vE = normalize(-p.xyz); gl_Position = projectionMatrix * p; }",
  fragmentShader: "uniform vec3 tint; uniform float gain; uniform float edge; varying vec3 vN; varying vec3 vE; void main(){ float f = pow(max(dot(normalize(vN), normalize(vE)), 0.0), edge); gl_FragColor = vec4(tint * f * gain, 1.0); }",
};
const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const v3 = (p: V3) => new THREE.Vector3(p[0], p[1], p[2]);
const SPARKS = 500, TRAIL = 16;

/** Throws when the browser gives no WebGL; the lab then draws the flat view. */
export function createSaberScene(host: HTMLElement, onLost: () => void): SaberScene {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.style.display = "block";
  host.appendChild(renderer.domElement);
  const lost = (e: Event) => { e.preventDefault(); onLost(); };
  renderer.domElement.addEventListener("webglcontextlost", lost);

  const bin: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(x: T): T => { bin.push(x); return x; };
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#070a12");
  scene.fog = new THREE.Fog("#070a12", 10, 22);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 60);
  scene.add(new THREE.HemisphereLight(0xa9bde4, 0x2a2430, 1.15));
  const key = new THREE.DirectionalLight(0xfff1dd, 1.5); key.position.set(3, 6, 4);
  const rim = new THREE.DirectionalLight(0xb9c8e8, 0.55); rim.position.set(-4, 3, -6);
  scene.add(key, rim);

  const floorTex = keep(blocky((x, y, n) => { const g = x === 0 || y === 0 ? 14 : 34 + n * 8; return [g, g * 1.12, g * 1.4]; }, 14));
  const floor = new THREE.Mesh(keep(new THREE.PlaneGeometry(28, 28)), keep(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.78, metalness: 0.1 })));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const skins = Object.fromEntries((Object.keys(SKINS) as MaterialId[]).map((id) => [id, keep(new THREE.MeshStandardMaterial({ map: keep(blocky(SKINS[id].paint)), metalness: SKINS[id].metal, roughness: SKINS[id].rough }))])) as Record<MaterialId, THREE.MeshStandardMaterial>;
  const hot = keep(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  const metal = keep(new THREE.MeshStandardMaterial({ color: 0xb9c2cf, metalness: 0.85, roughness: 0.32 }));
  const dark = keep(new THREE.MeshStandardMaterial({ color: 0x1b1f29, metalness: 0.3, roughness: 0.7 }));
  const brass = keep(new THREE.MeshStandardMaterial({ color: 0xc8963e, metalness: 0.85, roughness: 0.35 }));
  const box = keep(new THREE.BoxGeometry(1, 1, 1)), rod = keep(new THREE.CylinderGeometry(1, 1, 1, 8)), hoop = keep(new THREE.TorusGeometry(1, 0.28, 6, 12)), cone = keep(new THREE.ConeGeometry(1, 1, 8));
  const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, at: V3, size: V3) => {
    const x = new THREE.Mesh(g, m); x.position.set(...at); x.scale.set(...size); to.add(x); return x;
  };

  const plinths = new THREE.Group();
  for (const a of [-0.75, 0, 0.75]) {
    const x = Math.sin(a) * 0.76, z = -Math.cos(a) * 0.76;
    put(plinths, box, dark, [x, PLINTH_TOP / 2 - 0.02, z], [0.26, PLINTH_TOP - 0.04, 0.26]);
    put(plinths, box, metal, [x, PLINTH_TOP - 0.02, z], [0.34, 0.04, 0.34]);
  }
  scene.add(plinths);

  /* ── sabers ── */
  const profile = keep(new THREE.LatheGeometry([[1, 0], [1, 0.965], [0.72, 0.988], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 14));
  const core = keep(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
  const makeBlade = (tint: THREE.Color) => {
    const g = new THREE.Group();
    const inner = new THREE.Mesh(profile, core); inner.scale.set(0.012, 1, 0.012); g.add(inner);
    for (const [r, gain, edge] of [[0.024, 1.5, 1.2], [0.05, 0.6, 2.2], [0.12, 0.26, 3]] as const) {
      const m = new THREE.Mesh(profile, keep(new THREE.ShaderMaterial({ ...GLOW, uniforms: { tint: { value: tint }, gain: { value: gain }, edge: { value: edge } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));
      m.scale.set(r, 1.01, r); g.add(m);
    }
    scene.add(g);
    return g;
  };
  const tint = new THREE.Color(), rivalTint = new THREE.Color(CRYSTALS.red.hex);
  const blades = [makeBlade(tint), makeBlade(tint)], quillons = [makeBlade(tint), makeBlade(tint)], rivalBlade = makeBlade(rivalTint);
  const aimBlade = (g: THREE.Group, from: THREE.Vector3, to: THREE.Vector3) => {
    const d = to.clone().sub(from), l = d.length();
    g.visible = l > 0.01; if (!g.visible) return;
    g.position.copy(from); g.quaternion.setFromUnitVectors(Y, d.divideScalar(l)); g.scale.set(1, l, 1);
  };
  const lights = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffffff, 0, 5, 1.7); scene.add(l); return l; });
  const rivalLight = new THREE.PointLight(rivalTint, 0, 4, 1.7); scene.add(rivalLight);

  const buildHilt = (p: HiltParts, both: boolean) => {
    const g = new THREE.Group(), H = HILT_LENGTH;
    put(g, rod, metal, [0, 0, 0], [0.019, H * 1.8, 0.019]);
    if (p.grip === "ribbed") for (let i = 0; i < 6; i++) put(g, rod, dark, [0, -0.095 + i * 0.022, 0], [0.024, 0.011, 0.024]);
    else if (p.grip === "wrapped") for (let i = 0; i < 5; i++) put(g, box, dark, [0, -0.085 + i * 0.026, 0], [0.043, 0.02, 0.043]).rotation.y = i * 0.35;
    else put(g, rod, dark, [0, -0.04, 0], [0.022, 0.12, 0.022]);
    if (p.switch === "button") put(g, box, brass, [0, 0.055, 0.021], [0.014, 0.02, 0.014]);
    else if (p.switch === "box") { put(g, box, metal, [0, 0.05, 0.02], [0.026, 0.045, 0.022]); put(g, box, brass, [0, 0.055, 0.033], [0.012, 0.012, 0.006]); }
    else put(g, hoop, brass, [0, 0.055, 0], [0.022, 0.022, 0.022]).rotation.x = Math.PI / 2;
    const emitter = (s: 1 | -1) => {
      if (p.emitter === "flared") { put(g, rod, metal, [0, s * (H - 0.02), 0], [0.029, 0.026, 0.029]); put(g, rod, brass, [0, s * (H - 0.04), 0], [0.024, 0.012, 0.024]); }
      else if (p.emitter === "slotted") for (let i = 0; i < 4; i++) put(g, box, metal, [Math.cos(i * 1.5708) * 0.021, s * (H - 0.022), Math.sin(i * 1.5708) * 0.021], [0.013, 0.052, 0.013]);
      else { put(g, rod, metal, [0, s * (H - 0.03), 0], [0.026, 0.04, 0.026]); put(g, box, metal, [0, s * (H - 0.006), -0.018], [0.03, 0.036, 0.012]); }
    };
    emitter(1);
    if (both) emitter(-1);
    else if (p.pommel === "cap") put(g, rod, brass, [0, -H + 0.004, 0], [0.025, 0.02, 0.025]);
    else if (p.pommel === "ring") put(g, hoop, brass, [0, -H - 0.012, 0], [0.018, 0.018, 0.018]);
    else put(g, cone, metal, [0, -H - 0.012, 0], [0.021, 0.05, 0.021]).rotation.x = Math.PI;
    return g;
  };
  let hilt = new THREE.Group(), hiltKey = "";
  scene.add(hilt);
  const leather = keep(new THREE.MeshStandardMaterial({ color: 0x6b4a33, roughness: 0.85 }));
  const glove = put(scene, box, leather, [0, 0, 0], [0.062, 0.078, 0.062]);

  /* ── the sparring partner and the blaster ball ── */
  const rival = new THREE.Group();
  put(rival, box, metal, [0, 1.18, -0.28], [0.42, 0.58, 0.24]); put(rival, box, dark, [0, 1.62, -0.28], [0.25, 0.25, 0.25]);
  put(rival, box, brass, [0, 1.64, -0.15], [0.17, 0.045, 0.02]);
  for (const s of [-1, 1]) { put(rival, box, dark, [s * 0.12, 0.44, -0.28], [0.15, 0.88, 0.17]); put(rival, box, metal, [s * 0.18, 1.25, -0.12], [0.11, 0.12, 0.36]).rotation.y = -s * 0.45; }
  const rivalHilt = buildHilt({ emitter: "slotted", switch: "box", grip: "ribbed", pommel: "spike" }, false);
  scene.add(rival, rivalHilt);
  const ball = new THREE.Group();
  put(ball, box, metal, [0, 0, 0], [0.32, 0.32, 0.32]); put(ball, box, dark, [0, 0, 0], [0.36, 0.1, 0.36]); put(ball, box, brass, [0, 0, 0.17], [0.09, 0.09, 0.04]);
  scene.add(ball);
  const boltMats = [keep(new THREE.MeshBasicMaterial({ color: 0xff5a48, toneMapped: false })), keep(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }))];
  const bolts = Array.from({ length: 24 }, () => put(scene, box, boltMats[0]!, [0, 0, 0], [0.03, 0.03, 0.38]));

  /* ── solids, their glowing cut faces, and burn marks ── */
  const solids = new Map<number, { group: THREE.Group; body: THREE.BufferGeometry; cap: THREE.BufferGeometry | null; faces: number[]; warm: boolean }>();
  const addSolid = (p: Piece) => {
    const group = new THREE.Group(), pos: number[] = [], uv: number[] = [], capPos: number[] = [], faces: number[] = [];
    p.faces.forEach((f, fi) => {
      const n = v3(f.pts[1]!).sub(v3(f.pts[0]!)).cross(v3(f.pts[2]!).sub(v3(f.pts[0]!)));
      const ax = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)], [a, b] = ax[1]! > Math.max(ax[0]!, ax[2]!) ? [0, 2] : ax[0]! > ax[2]! ? [2, 1] : [0, 1];
      for (let i = 1; i + 1 < f.pts.length; i++) for (const q of [f.pts[0]!, f.pts[i]!, f.pts[i + 1]!]) {
        if (f.cut) { capPos.push(...q); faces.push(fi); } else { pos.push(...q); uv.push(q[a!]! * 4, q[b!]! * 4); }
      }
    });
    const body = new THREE.BufferGeometry();
    body.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); body.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); body.computeVertexNormals();
    group.add(new THREE.Mesh(body, skins[p.material]));
    let cap: THREE.BufferGeometry | null = null;
    if (capPos.length) {
      cap = new THREE.BufferGeometry();
      cap.setAttribute("position", new THREE.Float32BufferAttribute(capPos, 3)); cap.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(capPos.length), 3));
      group.add(new THREE.Mesh(cap, hot));
    }
    scene.add(group);
    const s = { group, body, cap, faces, warm: true };
    solids.set(p.id, s);
    return s;
  };
  const dropSolid = (id: number) => { const s = solids.get(id)!; scene.remove(s.group); s.body.dispose(); s.cap?.dispose(); solids.delete(id); };
  const marks = keep(new THREE.InstancedMesh(keep(new THREE.CircleGeometry(1, 7)), keep(new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })), 420));
  marks.frustumCulled = false;
  scene.add(marks);

  /* ── sparks and the afterglow ── */
  const sparkPos = new Float32Array(SPARKS * 3).fill(-99), sparkCol = new Float32Array(SPARKS * 3), sparkVel = new Float32Array(SPARKS * 3), sparkLife = new Float32Array(SPARKS);
  const sparkGeo = keep(new THREE.BufferGeometry());
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3)); sparkGeo.setAttribute("color", new THREE.BufferAttribute(sparkCol, 3));
  const sparks = new THREE.Points(sparkGeo, keep(new THREE.PointsMaterial({ size: 0.028, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));
  sparks.frustumCulled = false;
  scene.add(sparks);
  let nextSpark = 0;
  const spray = (at: V3, count: number, speed: number, c: V3) => {
    for (let k = 0; k < count; k++) {
      const i = nextSpark; nextSpark = (nextSpark + 1) % SPARKS;
      const a = Math.random() * Math.PI * 2, y = Math.random() * 1.7 - 0.5, s = speed * (0.3 + Math.random() * 0.9);
      sparkPos.set(at, i * 3); sparkVel.set([Math.cos(a) * s, y * s, Math.sin(a) * s], i * 3); sparkCol.set(c, i * 3); sparkLife[i] = 0.25 + Math.random() * 0.55;
    }
  };
  const trails = [0, 1].map(() => {
    const pos = new Float32Array((TRAIL - 1) * 18), col = new Float32Array((TRAIL - 1) * 18), g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, keep(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));
    m.frustumCulled = false; scene.add(m);
    return { pos, col, g, m, past: [] as { a: V3; b: V3; k: number }[] };
  });

  let yaw = 0.42, pitch = 0.25, dist = 2.7, shake = 0;
  const size = () => {
    const w = Math.max(80, host.clientWidth), h = Math.max(80, host.clientHeight);
    camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h);
  };
  const watch = new ResizeObserver(size);
  watch.observe(host); size();

  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), pt = new THREE.Vector3(), sc = new THREE.Vector3(), nn = new THREE.Vector3(), colour = new THREE.Color();
  return {
    orbit(dx, dy) { yaw -= dx * 0.006; pitch = Math.max(-0.1, Math.min(1.3, pitch + dy * 0.006)); },
    zoom(d) { dist = Math.max(1.3, Math.min(8, dist * Math.exp(d * 0.001))); },
    draw(w, look, events, dt) {
      tint.set(CRYSTALS[look.crystal].hex);
      const s = w.saber, dir = v3(s.dir), at = v3(s.hilt), speed = tipSpeed(w), flicker = 1 + Math.sin(w.t * 61) * 0.03 + Math.sin(w.t * 23) * 0.03;

      const k = JSON.stringify(look.hilt) + w.kind;
      if (k !== hiltKey) { hiltKey = k; scene.remove(hilt); hilt = buildHilt(look.hilt, w.kind === "double"); scene.add(hilt); if (w.kind === "crossguard") put(hilt, box, metal, [0, HILT_LENGTH - 0.02, 0], [0.13, 0.026, 0.03]); }
      hilt.position.copy(at); hilt.quaternion.setFromUnitVectors(Y, dir);
      glove.visible = !w.flight; glove.position.copy(at).addScaledVector(dir, -0.035); glove.quaternion.copy(hilt.quaternion);

      const lit = bladesOf(w);
      blades.forEach((g, i) => { const b = lit[i]; g.visible = !!b; if (b) aimBlade(g, v3(b[0]), v3(b[1])); });
      quillons.forEach((g, i) => {
        g.visible = w.kind === "crossguard" && !!lit[0]; if (!g.visible) return;
        const out = new THREE.Vector3(i ? 1 : -1, 0, 0).applyQuaternion(hilt.quaternion), from = at.clone().addScaledVector(dir, HILT_LENGTH - 0.02).addScaledVector(out, 0.065);
        aimBlade(g, from, from.clone().addScaledVector(out, 0.15 * s.ignition));
      });
      lights.forEach((l, i) => { l.color.copy(tint); l.intensity = lit[0] ? 2.1 * s.ignition * flicker : 0; const b = lit[i === 2 && lit[1] ? 1 : 0]; if (b) l.position.lerpVectors(v3(b[0]), v3(b[1]), 0.15 + i * 0.35); });

      trails.forEach((t, i) => {
        const b = lit[i];
        t.past.unshift(b ? { a: b[0], b: b[1], k: Math.min(1, Math.max(0, speed - 2.5) / 12) } : { a: s.hilt, b: s.hilt, k: 0 });
        t.past.length = Math.min(t.past.length, TRAIL);
        t.m.visible = t.past.some((p) => p.k > 0);
        for (let j = 0; j < TRAIL - 1; j++) {
          const p = t.past[j], q = t.past[j + 1], o = j * 18;
          if (!p || !q) { t.pos.fill(0, o, o + 18); continue; }
          t.pos.set([...p.a, ...p.b, ...q.b, ...p.a, ...q.b, ...q.a], o);
          const f = p.k * (1 - j / (TRAIL - 1)) ** 2, r = q.k * (1 - (j + 1) / (TRAIL - 1)) ** 2;
          [0.15 * f, f, r, 0.15 * f, r, 0.15 * r].forEach((x, v) => t.col.set([tint.r * x, tint.g * x, tint.b * x], o + v * 3));
        }
        t.g.attributes.position!.needsUpdate = true; t.g.attributes.color!.needsUpdate = true;
      });

      const duel = w.drill === "duel";
      rival.visible = rivalHilt.visible = duel; rivalLight.intensity = duel ? 1.6 : 0;
      if (duel) {
        rival.position.set(w.rival.hilt[0], 0, w.rival.hilt[2]);
        rivalHilt.position.copy(v3(w.rival.hilt)); rivalHilt.quaternion.setFromUnitVectors(Y, v3(w.rival.dir));
        const b = bladesOf(w, w.rival)[0]; if (b) { aimBlade(rivalBlade, v3(b[0]), v3(b[1])); rivalLight.position.lerpVectors(v3(b[0]), v3(b[1]), 0.5); }
      } else rivalBlade.visible = false;
      plinths.visible = w.drill === "cut";
      ball.visible = w.drill === "deflect"; ball.position.copy(v3(w.remote.pos)); ball.rotation.set(0, w.remote.stunned > 0 ? w.t * 9 : 0, w.remote.stunned > 0 ? 0.5 : 0);
      boltMats[1]!.color.copy(tint);
      bolts.forEach((m, i) => { const b = w.bolts[i]; m.visible = !!b; if (!b) return; m.material = boltMats[b.returned ? 1 : 0]!; m.position.copy(v3(b.pos)); m.quaternion.setFromUnitVectors(Z, v3(b.vel).normalize()); });

      const alive = new Set(w.pieces.map((p) => p.id));
      for (const id of [...solids.keys()]) if (!alive.has(id)) dropSolid(id);
      for (const p of w.pieces) {
        const o = solids.get(p.id) ?? addSolid(p);
        o.group.position.set(...p.pos); o.group.quaternion.set(...p.q);
        if (!o.cap || !o.warm) continue;
        const c = o.cap.attributes.color as THREE.BufferAttribute;
        o.faces.forEach((f, i) => { const h = p.faces[f]!.heat, g = heatColour(h); c.setXYZ(i, g[0], g[1], g[2]); });
        c.needsUpdate = true; o.warm = p.faces.some((f) => f.heat > 0);
      }
      marks.count = 0;
      for (const b of w.burns) {
        const o = solids.get(b.piece); if (!o) continue;
        nn.set(...b.normal); q4.setFromUnitVectors(Z, nn);
        m4.compose(pt.set(...b.at).addScaledVector(nn, 0.0015), q4, sc.setScalar(b.size));
        o.group.updateMatrix(); m4.premultiply(o.group.matrix);
        const g = heatColour(b.heat); marks.setMatrixAt(marks.count, m4); marks.setColorAt(marks.count++, colour.setRGB(g[0], g[1], g[2]));
      }
      marks.instanceMatrix.needsUpdate = true; if (marks.instanceColor) marks.instanceColor.needsUpdate = true;

      for (const e of events) {
        if (e.type === "burn") spray(e.at, Math.ceil(3 * e.power), 1.6, [1, 0.55, 0.15]);
        else if (e.type === "slice") spray(e.at, 26, 2.2, [1, 0.6, 0.2]);
        else if (e.type === "clash") { spray(e.at, Math.round(40 * e.power), 3.4, [1, 0.95, 0.8]); shake = Math.min(0.03, 0.016 * e.power); }
        else if (e.type === "deflect" || e.type === "perfect") spray(e.at, e.type === "perfect" ? 34 : 16, 2.6, [tint.r + 0.3, tint.g + 0.3, tint.b + 0.3]);
        else if (e.type === "remoteHit") spray(e.at, 50, 3, [1, 0.6, 0.25]);
        else if (e.type === "hurt") shake = 0.02;
      }
      for (let i = 0; i < SPARKS; i++) {
        if (sparkLife[i]! <= 0) continue;
        sparkLife[i]! -= dt;
        if (sparkLife[i]! <= 0) { sparkPos[i * 3 + 1] = -99; continue; }
        sparkVel[i * 3 + 1]! -= 7 * dt;
        for (let a = 0; a < 3; a++) { sparkPos[i * 3 + a]! += sparkVel[i * 3 + a]! * dt; sparkCol[i * 3 + a]! *= 1 - dt * 2.2; }
        if (sparkPos[i * 3 + 1]! < 0.01) { sparkPos[i * 3 + 1] = 0.01; sparkVel[i * 3 + 1]! *= -0.4; }
      }
      sparkGeo.attributes.position!.needsUpdate = true; sparkGeo.attributes.color!.needsUpdate = true;

      shake *= Math.max(0, 1 - dt * 9);
      const eye = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch) * dist, 1.2 + Math.sin(pitch) * dist, -0.7 + Math.cos(yaw) * Math.cos(pitch) * dist);
      camera.position.copy(eye).add(pt.set(Math.random() - 0.5, Math.random() - 0.5, 0).multiplyScalar(shake * 2)); camera.position.y = Math.max(0.15, camera.position.y);
      camera.lookAt(0, 1.2, -0.7);
      renderer.render(scene, camera);
    },
    dispose() {
      watch.disconnect();
      renderer.domElement.removeEventListener("webglcontextlost", lost);
      for (const id of [...solids.keys()]) dropSolid(id);
      bin.forEach((x) => x.dispose());
      renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    },
  };
}
