"use client";
import * as React from "react";
import * as THREE from "three";
import {
  batteryReleasePose,
  heatRgb,
  layerExplodedZ,
  linkWatts,
  nodeForLayer,
  PART_SCALE,
  SCREW_MAPS,
  screwPose,
  SKIN_COLS,
  SKIN_ROWS,
  SKIN_SCALE,
  skinField,
  type HardwareLayer,
  type PhoneSpec,
  type ScrewGroup,
  type ThermalNode,
  type ThermalTemps,
  type ViewMode,
} from "./specs";

/**
 * Procedural pixel DataTexture for PCB traces / AMOLED subpixel grid / copper weave.
 * Uses DataTexture (never HTMLCanvasElement) so shared modules remain headless-safe.
 */
function makeGridDataTexture(hexA: number, hexB: number, size = 32): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const cA = new THREE.Color(hexA);
  const cB = new THREE.Color(hexB);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const edge = x % 8 === 0 || y % 8 === 0 || (x === y && x % 4 === 0);
      const c = edge ? cB : cA;
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(c.r * 255);
      data[idx + 1] = Math.round(c.g * 255);
      data[idx + 2] = Math.round(c.b * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function thermalColor(tempC: number): THREE.Color {
  const t = Math.max(0, Math.min(1, (tempC - 35) / 45));
  if (t < 0.35) return new THREE.Color("#1d4ed8").lerp(new THREE.Color("#06b6d4"), t / 0.35);
  if (t < 0.7) return new THREE.Color("#06b6d4").lerp(new THREE.Color("#f59e0b"), (t - 0.35) / 0.35);
  return new THREE.Color("#f59e0b").lerp(new THREE.Color("#ef4444"), (t - 0.7) / 0.3);
}

export interface PhoneTeardownCanvasProps {
  phone: PhoneSpec;
  explode: number; // 0..1
  viewMode: ViewMode;
  selectedLayerId: string;
  onSelectLayer: (id: string) => void;
  cameraPreset: { yaw: number; pitch: number; dist: number; rev: number };
  /** Teardown steps finished so far, or null when the screw mat is not on show. */
  completedSteps: number | null;
  batteryReleased: boolean;
  /** Live temperatures, used by the heat path view. */
  temps: ThermalTemps;
}

/** Screws are drawn larger than life so they can be seen; the panel says so. */
const SCREW_DRAW = 2.2;
/** Seconds for one screw to unscrew and reach the mat, and for the battery to come free. */
const SCREW_SECONDS = 1.1;
const SCREW_STAGGER = 0.14;
const BATTERY_SECONDS = 4.5;
const MAT_X = 4.5;
const MAT_Z = -1;
const FLOW_DOTS = 12;

export function PhoneTeardownCanvas({
  phone,
  explode,
  viewMode,
  selectedLayerId,
  onSelectLayer,
  cameraPreset,
  completedSteps,
  batteryReleased,
  temps,
}: PhoneTeardownCanvasProps) {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const [webglError, setWebglError] = React.useState("");

  const stateRef = React.useRef({
    completedSteps,
    batteryReleased,
    temps,
    explode,
    viewMode,
    selectedLayerId,
    yaw: cameraPreset.yaw,
    pitch: cameraPreset.pitch,
    dist: cameraPreset.dist,
    targetYaw: cameraPreset.yaw,
    targetPitch: cameraPreset.pitch,
    targetDist: cameraPreset.dist,
  });

  stateRef.current.explode = explode;
  stateRef.current.viewMode = viewMode;
  stateRef.current.selectedLayerId = selectedLayerId;
  stateRef.current.completedSteps = completedSteps;
  stateRef.current.batteryReleased = batteryReleased;
  stateRef.current.temps = temps;

  React.useEffect(() => {
    stateRef.current.targetYaw = cameraPreset.yaw;
    stateRef.current.targetPitch = cameraPreset.pitch;
    stateRef.current.targetDist = cameraPreset.dist;
  }, [cameraPreset]);

  React.useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch (e) {
      setWebglError(e instanceof Error ? e.message : "WebGL unavailable");
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(el.clientWidth || 640, el.clientHeight || 480);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    el.innerHTML = "";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#070b14");

    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(1, el.clientWidth) / Math.max(1, el.clientHeight),
      0.1,
      80,
    );

    const amb = new THREE.AmbientLight(0xdbeafe, 0.9);
    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(6, 9, 8);
    const rim = new THREE.DirectionalLight(0x38bdf8, 1.1);
    rim.position.set(-7, -4, -6);
    // Follows the camera while screws or the battery come out, so the back of the phone is not in shadow.
    const bench = new THREE.DirectionalLight(0xffffff, 0);
    scene.add(amb, key, rim, bench);

    const grid = new THREE.GridHelper(18, 24, 0x1e293b, 0x0f172a);
    grid.position.y = -4.8;
    scene.add(grid);

    // Millimeters -> Three.js units (1 unit = 20 mm so phone height ~7.9 units)
    const S = 1 / 20;
    const root = new THREE.Group();
    scene.add(root);

    const pcbTex = makeGridDataTexture(0x0f3d2e, 0x10b981, 32);
    const oledTex = makeGridDataTexture(0x0b1224, 0x1e3a5f, 32);
    const copperTex = makeGridDataTexture(0xb45309, 0xf59e0b, 32);

    const disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[]; textures: THREE.Texture[] } = {
      geometries: [],
      materials: [],
      textures: [pcbTex, oledTex, copperTex],
    };

    const layerEntries: {
      layer: HardwareLayer;
      group: THREE.Group;
      mainMat: THREE.MeshStandardMaterial;
      outlineMat: THREE.LineBasicMaterial;
      pickMeshes: THREE.Mesh[];
      /** Smoothed Z before any removal offset, and how much of the layer is still in the phone (1..0). */
      z: number;
      presence: number;
      extraMats: THREE.Material[];
    }[] = [];

    for (const layer of phone.layers) {
      const group = new THREE.Group();
      const [w, h, d] = layer.dimsMm;
      const geo = new THREE.BoxGeometry(w * S, h * S, Math.max(0.035, d * S));
      disposables.geometries.push(geo);

      const useTex =
        layer.category === "silicon" || layer.category === "io"
          ? pcbTex
          : layer.category === "display"
            ? oledTex
            : layer.category === "thermal"
              ? copperTex
              : null;

      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(layer.color),
        map: useTex,
        metalness: layer.category === "chassis" || layer.category === "thermal" ? 0.65 : 0.25,
        roughness: layer.category === "display" || layer.category === "shell" ? 0.22 : 0.45,
        transparent: layer.category === "shell",
        opacity: layer.category === "shell" ? 0.88 : 1,
      });
      disposables.materials.push(mat);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData.layerId = layer.id;
      group.add(mesh);

      const edgesGeo = new THREE.EdgesGeometry(geo);
      const outlineMat = new THREE.LineBasicMaterial({ color: new THREE.Color(layer.accentColor), transparent: true, opacity: 0.45 });
      disposables.geometries.push(edgesGeo);
      disposables.materials.push(outlineMat);
      group.add(new THREE.LineSegments(edgesGeo, outlineMat));

      const pickMeshes: THREE.Mesh[] = [mesh];

      // Add unmistakable physical sub-details for optics, wireless coils, SoC die, and USB-C port
      if (layer.category === "optics") {
        const lensCount = phone.id === "galaxy-s24-plus" ? 3 : 2;
        for (let k = 0; k < lensCount; k++) {
          const lensGeo = new THREE.CylinderGeometry(0.32, 0.35, 0.28, 24);
          const lensMat = new THREE.MeshStandardMaterial({ color: 0x090d16, metalness: 0.85, roughness: 0.15 });
          const ringGeo = new THREE.TorusGeometry(0.32, 0.04, 10, 24);
          const ringMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(layer.accentColor), metalness: 0.9, roughness: 0.2 });
          disposables.geometries.push(lensGeo, ringGeo);
          disposables.materials.push(lensMat, ringMat);
          const lens = new THREE.Mesh(lensGeo, lensMat);
          lens.rotation.x = Math.PI / 2;
          const spacing = lensCount === 3 ? 0.78 : 0.86;
          const yOff = (lensCount === 3 ? 1 - k : 0.5 - k) * spacing;
          lens.position.set(0, yOff, -0.14);
          lens.userData.layerId = layer.id;
          const ring = new THREE.Mesh(ringGeo, ringMat);
          ring.position.set(0, yOff, -0.26);
          ring.userData.layerId = layer.id;
          group.add(lens, ring);
          pickMeshes.push(lens, ring);
        }
      } else if (layer.category === "wireless") {
        const coilGeo = new THREE.TorusGeometry(1.15, 0.12, 10, 36);
        const coilMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.78, roughness: 0.28 });
        disposables.geometries.push(coilGeo);
        disposables.materials.push(coilMat);
        const coil = new THREE.Mesh(coilGeo, coilMat);
        coil.position.z = -0.05;
        coil.userData.layerId = layer.id;
        group.add(coil);
        pickMeshes.push(coil);
      } else if (layer.category === "silicon") {
        const socGeo = new THREE.BoxGeometry(0.68, 0.68, 0.14);
        const socMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x10b981, emissiveIntensity: 0.22, metalness: 0.7, roughness: 0.25 });
        disposables.geometries.push(socGeo);
        disposables.materials.push(socMat);
        const soc = new THREE.Mesh(socGeo, socMat);
        soc.position.set(0.15, 0.1, 0.08);
        soc.userData.layerId = layer.id;
        group.add(soc);
        pickMeshes.push(soc);
      } else if (layer.category === "io") {
        const portGeo = new THREE.BoxGeometry(0.46, 0.34, 0.18);
        const portMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.2 });
        disposables.geometries.push(portGeo);
        disposables.materials.push(portMat);
        const port = new THREE.Mesh(portGeo, portMat);
        port.position.set(0, -0.35, 0);
        port.userData.layerId = layer.id;
        group.add(port);
        pickMeshes.push(port);
      }

      group.position.set(layer.offsetMm[0] * S, layer.offsetMm[1] * S, layer.restZMm * S);
      root.add(group);
      const extraMats = pickMeshes.slice(1).map((m) => m.material as THREE.Material);
      layerEntries.push({ layer, group, mainMat: mat, outlineMat, pickMeshes, z: layer.restZMm * S, presence: 1, extraMats });
    }
    const entryById = new Map(layerEntries.map((e) => [e.layer.id, e]));

    const own = <G extends THREE.BufferGeometry, M extends THREE.Material>(geo: G, mat: M): [G, M] => {
      disposables.geometries.push(geo);
      disposables.materials.push(mat);
      return [geo, mat];
    };
    const addBox = (parent: THREE.Object3D, size: [number, number, number], color: number, extra: THREE.MeshStandardMaterialParameters = {}) => {
      const [g, m] = own(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...extra }));
      const mesh = new THREE.Mesh(g, m);
      parent.add(mesh);
      return mesh;
    };

    // ---- Screws and the magnetic mat beside the phone -------------------------------------------
    const map = SCREW_MAPS[phone.id];
    const matGroup = new THREE.Group();
    matGroup.visible = false;
    root.add(matGroup);
    const rowGap = 0.92;
    const matH = map.groups.length * rowGap + 0.4;
    addBox(matGroup, [3, matH, 0.08], 0x111c30, { roughness: 0.9 }).position.set(MAT_X, 0, MAT_Z + 0.3);
    const rowY = (gi: number) => ((map.groups.length - 1) / 2 - gi) * rowGap;

    const headGeo = new THREE.CylinderGeometry(0.8 * SCREW_DRAW * S, 0.8 * SCREW_DRAW * S, 0.5 * SCREW_DRAW * S, 10);
    headGeo.rotateX(Math.PI / 2);
    const slotGeo = new THREE.BoxGeometry(1.1 * SCREW_DRAW * S, 0.25 * SCREW_DRAW * S, 0.02);
    const [, slotMat] = own(slotGeo, new THREE.MeshStandardMaterial({ color: 0x0b1120 }));
    const [, shaftMat] = own(headGeo, new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7, roughness: 0.35 }));

    const screwSets: { group: ScrewGroup; stepIndex: number; progress: number; meshes: THREE.Group[]; span: number }[] = [];
    map.groups.forEach((group, gi) => {
      addBox(matGroup, [0.1, rowGap * 0.72, 0.1], new THREE.Color(group.color).getHex()).position.set(MAT_X + 1.38, rowY(gi), MAT_Z + 0.26);
      const len = (group.lengthMm ?? 2) * SCREW_DRAW * S;
      const shaftGeo = new THREE.CylinderGeometry(0.4 * SCREW_DRAW * S, 0.3 * SCREW_DRAW * S, len, 8);
      shaftGeo.rotateX(-Math.PI / 2);
      shaftGeo.translate(0, 0, len / 2);
      const [, headMat] = own(shaftGeo, new THREE.MeshStandardMaterial({ color: group.color, metalness: 0.4, roughness: 0.35 }));
      const meshes = group.holesMm.map(() => {
        const g = new THREE.Group(); // head faces local -Z, tip points +Z
        const slot = new THREE.Mesh(slotGeo, slotMat);
        slot.position.z = -0.27 * SCREW_DRAW * S;
        g.add(new THREE.Mesh(headGeo, headMat), new THREE.Mesh(shaftGeo, shaftMat), slot);
        g.visible = false;
        root.add(g);
        return g;
      });
      const stepIndex = map.steps.findIndex((s) => s.screwGroupId === group.id);
      screwSets.push({ group, stepIndex, progress: 0, meshes, span: SCREW_SECONDS + SCREW_STAGGER * (meshes.length - 1) });
    });

    // ---- Battery release: blue pull tab (S24+) or 9 V clips (iPhone 17) --------------------------
    const batteryEntry = entryById.get(map.battery.layerId)!;
    const [bw, bh, bd] = batteryEntry.layer.dimsMm.map((v) => v * S) as [number, number, number];
    const batteryStep = map.steps.findIndex((s) => s.releasesBattery);
    let batteryProgress = 0;
    const glueStuck = new THREE.Color(0xf472b6);
    const glueFree = new THREE.Color(0x475569);
    const glue = addBox(root, [bw * 0.86, bh * 0.86, 0.02], 0xf472b6, { transparent: true });
    const glueMat = glue.material as THREE.MeshStandardMaterial;
    const tabPivot = new THREE.Group();
    const clips = new THREE.Group();
    root.add(clips);
    let wires: { line: THREE.Line; from: THREE.Vector3; to: () => THREE.Vector3 }[] = [];
    if (map.battery.method === "pull-tab") {
      tabPivot.position.set(-bw / 2, 0, -bd / 2 - 0.02);
      addBox(tabPivot, [1.15, 0.8, 0.025], 0x2563eb, { emissive: 0x1d4ed8, emissiveIntensity: 0.35 }).position.x = 0.575;
      batteryEntry.group.add(tabPivot);
    } else {
      addBox(batteryEntry.group, [0.34, 0.14, 0.03], 0xe2e8f0, { metalness: 0.85, roughness: 0.25 }).position.set(-0.5, -bh / 2 + 0.1, -bd / 2 - 0.02);
      const pack = new THREE.Vector3(-3.1, -2.6, -0.9);
      addBox(clips, [0.55, 0.95, 0.35], 0x1f2937).position.copy(pack);
      addBox(clips, [0.55, 0.28, 0.36], 0xd97706).position.set(pack.x, pack.y + 0.34, pack.z);
      const port = entryById.get("ip17-taptic")!;
      const wire = (color: number, dx: number, to: () => THREE.Vector3) => {
        const tip = addBox(clips, [0.13, 0.26, 0.16], color);
        const [g, m] = own(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color }));
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(9), 3));
        const line = new THREE.Line(g, m);
        line.frustumCulled = false;
        line.userData.tip = tip;
        clips.add(line);
        return { line, from: new THREE.Vector3(pack.x + dx, pack.y + 0.5, pack.z), to };
      };
      wires = [
        wire(0xef4444, 0.13, () => new THREE.Vector3(batteryEntry.layer.offsetMm[0] * S - 0.5, batteryEntry.layer.offsetMm[1] * S - bh / 2 + 0.1, batteryEntry.z - bd / 2 - 0.12)),
        // Lower right with the back facing you is the left side seen from the front.
        wire(0x64748b, -0.13, () => new THREE.Vector3(-27 * S, -68 * S, port.z - (port.layer.dimsMm[2] * S) / 2 - 0.12)),
      ];
    }

    // ---- Heat path: skin map on the back glass, and dots that drift the way the heat goes ---------
    const skinData = new Uint8Array(SKIN_COLS * SKIN_ROWS * 4).fill(255);
    const skinTex = new THREE.DataTexture(skinData, SKIN_COLS, SKIN_ROWS, THREE.RGBAFormat);
    skinTex.colorSpace = THREE.SRGBColorSpace;
    skinTex.magFilter = THREE.NearestFilter;
    skinTex.minFilter = THREE.NearestFilter;
    disposables.textures.push(skinTex);
    const shellEntry = layerEntries.find((e) => e.layer.category === "shell")!;
    const chip = layerEntries.find((e) => e.layer.category === "silicon")!.layer;
    const [skinGeo, skinMat] = own(
      new THREE.PlaneGeometry(shellEntry.layer.dimsMm[0] * S, shellEntry.layer.dimsMm[1] * S),
      new THREE.MeshBasicMaterial({ map: skinTex, toneMapped: false }),
    );
    const skin = new THREE.Mesh(skinGeo, skinMat);
    skin.rotation.y = Math.PI; // faces out of the back; columns are mirrored below to match
    skin.position.z = -(shellEntry.layer.dimsMm[2] * S) / 2 - 0.03;
    skin.visible = false;
    skin.userData.layerId = shellEntry.layer.id;
    shellEntry.group.add(skin);
    shellEntry.pickMeshes.push(skin);
    let paintedTemps: ThermalTemps | null = null;
    const paintSkin = (t: ThermalTemps) => {
      if (paintedTemps === t) return;
      paintedTemps = t;
      const { cells } = skinField(phone.id, t, [shellEntry.layer.dimsMm[0], shellEntry.layer.dimsMm[1]], chip.offsetMm);
      for (let r = 0; r < SKIN_ROWS; r++) {
        for (let c = 0; c < SKIN_COLS; c++) {
          skinData.set(heatRgb(cells[r * SKIN_COLS + (SKIN_COLS - 1 - c)]!, SKIN_SCALE), (r * SKIN_COLS + c) * 4);
        }
      }
      skinTex.needsUpdate = true;
    };

    const nodeEntry = (n: ThermalNode) => layerEntries.find((e) => nodeForLayer(e.layer) === n && e.layer.category !== "wireless")!;
    const flowRoot = new THREE.Group();
    flowRoot.visible = false;
    root.add(flowRoot);
    const [dotGeo, dotMat] = own(new THREE.BoxGeometry(0.13, 0.13, 0.13), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, depthTest: false, transparent: true }));
    const flows = (
      [["soc", "spreader"], ["spreader", "frame"], ["spreader", "front"], ["frame", "back"], ["battery", "back"], ["port", "frame"], ["camera", "frame"]] as [ThermalNode, ThermalNode][]
    ).map(([from, to], fi) => {
      const mesh = new THREE.InstancedMesh(dotGeo, dotMat, FLOW_DOTS);
      mesh.frustumCulled = false;
      mesh.renderOrder = 10;
      flowRoot.add(mesh);
      return { from, to, a: nodeEntry(from), b: nodeEntry(to), mesh, phase: fi * 0.13 };
    });
    const dotMatrix = new THREE.Matrix4();
    const heatColor = new THREE.Color();
    const setHeat = (c: THREE.Color, tempC: number) => {
      const [r, g, b] = heatRgb(tempC, PART_SCALE);
      return c.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
    };
    let lookX = 0;
    let lastT = performance.now();

    // Pointer orbit + click raycast picking
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let dragging = false;
    let moved = false;
    let lastX = 0;
    let lastY = 0;

    let startX = 0, startY = 0;
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || !e.isPrimary) return;
      startX = e.clientX;
      startY = e.clientY;
      dragging = true;
      moved = false;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging || !e.isPrimary) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > 3) moved = true;
      lastX = e.clientX;
      lastY = e.clientY;
      stateRef.current.targetYaw -= dx * 0.008;
      stateRef.current.targetPitch = Math.max(-1.1, Math.min(1.1, stateRef.current.targetPitch + dy * 0.008));
    };
    const onUp = (e: PointerEvent) => {
      if (!dragging || !e.isPrimary) return;
      dragging = false;
      if (!moved) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const allPick = layerEntries.filter((x) => x.group.visible).flatMap((x) => x.pickMeshes.filter((m) => m.visible));
        const hits = raycaster.intersectObjects(allPick, false);
        const hitId = hits[0]?.object?.userData?.layerId as string | undefined;
        if (hitId) onSelectLayer(hitId);
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      stateRef.current.targetDist = Math.max(6.5, Math.min(22, stateRef.current.targetDist + e.deltaY * 0.01));
    };

    const cancelDrag = () => { dragging = false; };
    renderer.domElement.style.touchAction = "none";
    renderer.domElement.addEventListener("lostpointercapture", cancelDrag);
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointermove", onMove);
    renderer.domElement.addEventListener("pointerup", onUp);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });

    const ro = new ResizeObserver(() => {
      const w = Math.max(200, el.clientWidth);
      const h = Math.max(200, el.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(el);

    let rafId = 0;
    const baseColorCache = new Map(phone.layers.map((l) => [l.id, new THREE.Color(l.color)]));
    const accentColorCache = new Map(phone.layers.map((l) => [l.id, new THREE.Color(l.accentColor)]));

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const st = stateRef.current;
      st.yaw += (st.targetYaw - st.yaw) * 0.12;
      st.pitch += (st.targetPitch - st.pitch) * 0.12;
      st.dist += (st.targetDist - st.dist) * 0.12;

      camera.position.set(
        Math.sin(st.yaw) * Math.cos(st.pitch) * st.dist,
        Math.sin(st.pitch) * st.dist,
        Math.cos(st.yaw) * Math.cos(st.pitch) * st.dist,
      );
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      const screwsOn = st.completedSteps !== null;
      const done = st.completedSteps ?? 0;
      lookX += ((screwsOn ? 1.7 : 0) - lookX) * 0.12;
      camera.position.x += lookX;
      camera.lookAt(lookX, 0, 0);
      bench.position.set(camera.position.x + 3, camera.position.y + 4, camera.position.z);

      const batteryOut = st.batteryReleased || (screwsOn && done > batteryStep);
      batteryProgress = Math.max(0, Math.min(1, batteryProgress + ((batteryOut ? 1 : -2) * dt) / BATTERY_SECONDS));
      const pose = batteryReleasePose(batteryProgress);
      bench.intensity += ((screwsOn || batteryOut ? 2.4 : 0) - bench.intensity) * 0.12;

      // A layer leaves once its step is done and that step's screws are clear of it.
      const removed = new Set<string>();
      if (batteryOut) for (const e of layerEntries) if (e.layer.category === "shell" || e.layer.category === "wireless") removed.add(e.layer.id);
      if (screwsOn) {
        // Set the freed cell aside once work moves on, so it does not block the next screws.
        if (done > batteryStep + 1 && batteryProgress === 1) removed.add(batteryEntry.layer.id);
        map.steps.slice(0, done).forEach((step, i) => {
          const set = screwSets.find((s) => s.stepIndex === i);
          if (!set || set.progress > set.span * 0.6) for (const id of step.removesLayerIds) removed.add(id);
        });
      }

      for (const entry of layerEntries) {
        const targetZ = layerExplodedZ(entry.layer, st.explode) * S;
        entry.z += (targetZ - entry.z) * 0.16;
        entry.presence += ((removed.has(entry.layer.id) ? 0 : 1) - entry.presence) * 0.1;
        if (entry.presence > 0.995) entry.presence = 1;
        entry.group.position.z = entry.z - (1 - entry.presence) * 4;
        entry.group.visible = entry.presence > 0.04;

        const isSelected = entry.layer.id === st.selectedLayerId;
        if (st.viewMode === "thermal") {
          entry.mainMat.color.copy(thermalColor(entry.layer.peakTempC));
          entry.mainMat.emissive.copy(thermalColor(entry.layer.peakTempC));
          entry.mainMat.emissiveIntensity = isSelected ? 0.55 : entry.layer.peakTempC >= 60 ? 0.35 : 0.12;
          entry.mainMat.opacity = isSelected ? 1 : 0.9;
        } else if (st.viewMode === "heatpath") {
          setHeat(heatColor, st.temps[nodeForLayer(entry.layer)]);
          entry.mainMat.color.copy(heatColor);
          entry.mainMat.emissive.copy(heatColor);
          entry.mainMat.emissiveIntensity = isSelected ? 0.6 : 0.35;
          entry.mainMat.opacity = isSelected ? 1 : 0.86;
        } else if (st.viewMode === "power") {
          const isRail = entry.layer.powerHighlight;
          entry.mainMat.color.set(isRail ? "#facc15" : "#1e293b");
          entry.mainMat.emissive.set(isRail ? "#eab308" : "#000000");
          entry.mainMat.emissiveIntensity = isRail ? (isSelected ? 0.6 : 0.35) : 0;
          entry.mainMat.opacity = isRail || isSelected ? 0.98 : 0.35;
        } else {
          entry.mainMat.color.copy(baseColorCache.get(entry.layer.id)!);
          entry.mainMat.emissive.copy(accentColorCache.get(entry.layer.id)!);
          entry.mainMat.emissiveIntensity = isSelected ? 0.32 : 0.02;
          entry.mainMat.opacity = entry.layer.category === "shell" ? (isSelected ? 0.95 : 0.82) : 1;
        }
        entry.mainMat.opacity *= entry.presence;
        for (const m of entry.extraMats) {
          const fading = entry.presence < 1;
          m.opacity = entry.presence;
          if (m.transparent !== fading) {
            m.transparent = fading;
            m.needsUpdate = true;
          }
        }
        const transparent = entry.mainMat.opacity < 1;
        if (entry.mainMat.transparent !== transparent) {
          entry.mainMat.transparent = transparent;
          entry.mainMat.needsUpdate = true;
        }
        entry.outlineMat.opacity = (isSelected ? 1 : 0.32) * entry.presence;
      }

      batteryEntry.group.position.z -= pose.lift * 1.7;
      batteryEntry.group.rotation.y = pose.lift * 0.18;
      tabPivot.rotation.y = pose.tab * Math.PI * 0.5;
      glue.visible = batteryProgress > 0;
      glue.position.set(batteryEntry.layer.offsetMm[0] * S, batteryEntry.layer.offsetMm[1] * S, batteryEntry.z + bd / 2 + 0.012);
      glueMat.color.copy(glueFree).lerp(glueStuck, pose.bond);
      glueMat.opacity = 0.25 + pose.bond * 0.7;
      clips.visible = wires.length > 0 && batteryProgress > 0 && pose.lift < 0.15;
      for (const w of clips.visible ? wires : []) {
        const end = w.from.clone().lerp(w.to(), pose.tab);
        (w.line.userData.tip as THREE.Mesh).position.copy(end);
        const pos = w.line.geometry.getAttribute("position") as THREE.BufferAttribute;
        pos.setXYZ(0, w.from.x, w.from.y, w.from.z);
        pos.setXYZ(1, (w.from.x + end.x) / 2, Math.min(w.from.y, end.y) - 0.25, Math.min(w.from.z, end.z) - 0.35);
        pos.setXYZ(2, end.x, end.y, end.z);
        pos.needsUpdate = true;
      }

      matGroup.visible = screwsOn;
      screwSets.forEach((set, gi) => {
        const out = screwsOn && done > set.stepIndex;
        set.progress = Math.max(0, Math.min(set.span, set.progress + (out ? dt : -2 * dt)));
        const host = entryById.get(set.group.layerId)!;
        const n = set.meshes.length;
        set.meshes.forEach((mesh, k) => {
          mesh.visible = screwsOn;
          if (!screwsOn) return;
          const p = screwPose((set.progress - k * SCREW_STAGGER) / SCREW_SECONDS);
          const [hx, hy] = set.group.holesMm[k]!;
          const bottom = set.group.axis === "bottom";
          const clear = p.lift * (0.35 + ((set.group.lengthMm ?? 2) * SCREW_DRAW + 1) * S);
          const x = hx * S;
          const y = hy * S - (bottom ? clear : 0);
          const z = bottom ? host.z : host.z - (host.layer.dimsMm[2] * S) / 2 - 0.03 - clear;
          const arc = Math.sin(p.travel * Math.PI) * 1.2;
          mesh.position.set(
            x + (MAT_X - 0.15 + (k - (n - 1) / 2) * 0.34 - x) * p.travel,
            y + (rowY(gi) - y) * p.travel,
            z + (MAT_Z - z) * p.travel - arc,
          );
          mesh.rotation.set(bottom ? (-Math.PI / 2) * (1 - p.travel) : 0, 0, p.spinRad);
        });
      });

      const heatOn = st.viewMode === "heatpath";
      skin.visible = heatOn;
      flowRoot.visible = heatOn && !screwsOn && !batteryOut;
      if (heatOn) paintSkin(st.temps);
      if (flowRoot.visible) {
        for (const f of flows) {
          const w = linkWatts(phone.id, st.temps, f.from, f.to);
          const speed = Math.min(0.9, Math.abs(w) * 0.35);
          f.phase = (((f.phase + Math.sign(w) * speed * dt) % 1) + 1) % 1;
          const shown = Math.abs(w) < 0.03 ? 0 : Math.max(2, Math.min(FLOW_DOTS, Math.round(Math.abs(w) * 5)));
          f.mesh.count = shown;
          const ax = f.a.layer.offsetMm[0] * S;
          const ay = f.a.layer.offsetMm[1] * S;
          // Aim at the nearest point of the bigger part instead of its centre, so paths stay apart.
          const bx = THREE.MathUtils.clamp(ax * 1.6, (f.b.layer.offsetMm[0] - f.b.layer.dimsMm[0] / 2) * S, (f.b.layer.offsetMm[0] + f.b.layer.dimsMm[0] / 2) * S);
          const by = THREE.MathUtils.clamp(ay, (f.b.layer.offsetMm[1] - f.b.layer.dimsMm[1] / 2) * S, (f.b.layer.offsetMm[1] + f.b.layer.dimsMm[1] / 2) * S);
          for (let i = 0; i < shown; i++) {
            const u = (f.phase + i / shown) % 1;
            dotMatrix.makeTranslation(ax + (bx - ax) * u, ay + (by - ay) * u, f.a.z + (f.b.z - f.a.z) * u);
            f.mesh.setMatrixAt(i, dotMatrix);
          }
          f.mesh.instanceMatrix.needsUpdate = true;
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener("lostpointercapture", cancelDrag);
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointermove", onMove);
      renderer.domElement.removeEventListener("pointerup", onUp);
      renderer.domElement.removeEventListener("wheel", onWheel);
      for (const g of disposables.geometries) g.dispose();
      for (const m of disposables.materials) m.dispose();
      for (const t of disposables.textures) t.dispose();
      for (const f of flows) f.mesh.dispose();
      renderer.dispose();
    };
  }, [phone, onSelectLayer]);

  if (webglError) {
    return (
      <div className="flex h-full items-center justify-center rounded-xl border border-slate-800 bg-slate-950 p-6 text-xs text-amber-300">
        3D viewport fallback ({webglError}). Select any layer on the right to inspect full hardware specs.
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      data-phone-teardown-canvas=""
      className="h-full min-h-[420px] w-full cursor-grab overflow-hidden rounded-xl border border-slate-800 bg-[#070b14] active:cursor-grabbing"
    />
  );
}
