"use client";
import * as React from "react";
import * as THREE from "three";
import type { BayZone } from "./schema";

function makeMetalDataTexture(baseHex: number, stripeHex: number): THREE.DataTexture {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  const a = new THREE.Color(baseHex);
  const b = new THREE.Color(stripeHex);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const c = y % 4 === 0 ? b : a;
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

const ZONE_CAMERA: Record<BayZone, { pos: [number, number, number]; look: [number, number, number] }> = {
  "top-bay": { pos: [5.4, 4.8, 3.6], look: [0, 0.8, 0.2] },
  "cowl-rear": { pos: [4.2, 4.3, -4.6], look: [0, 1.1, -1.6] },
  "underbody-front": { pos: [4.8, -4.2, 3.2], look: [0, -0.9, 0.7] },
  "underbody-trans": { pos: [-5.2, -3.9, -4.8], look: [0, -1.0, -3.2] },
  "cabin-idrive": { pos: [2.6, 3.4, -7.2], look: [0, 1.2, -5.2] },
};

export interface CarBay3DCanvasProps {
  bayZone: BayZone;
  highlightPartId: string;
  stepLabel: string;
}

export function CarBay3DCanvas({ bayZone, highlightPartId, stepLabel }: CarBay3DCanvasProps) {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const [err, setErr] = React.useState("");
  const targetRef = React.useRef({
    bayZone,
    highlightPartId,
    yawOffset: 0,
    pitchOffset: 0,
  });
  targetRef.current.bayZone = bayZone;
  targetRef.current.highlightPartId = highlightPartId;

  React.useEffect(() => {
    // Reset user orbit offset slightly when switching zones so the step auto-frames cleanly
    targetRef.current.yawOffset = 0;
    targetRef.current.pitchOffset = 0;
  }, [bayZone, highlightPartId]);

  React.useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "WebGL unavailable");
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(el.clientWidth || 640, el.clientHeight || 400);
    el.innerHTML = "";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#070b14");

    const camera = new THREE.PerspectiveCamera(40, Math.max(1, el.clientWidth) / Math.max(1, el.clientHeight), 0.1, 100);
    camera.position.set(5.4, 4.8, 3.6);

    const amb = new THREE.AmbientLight(0xdbeafe, 0.95);
    const topLight = new THREE.DirectionalLight(0xffffff, 1.6);
    topLight.position.set(5, 10, 5);
    const liftLight = new THREE.DirectionalLight(0x38bdf8, 1.2);
    liftLight.position.set(-4, -9, -3);
    scene.add(amb, topLight, liftLight);

    const floorGrid = new THREE.GridHelper(18, 22, 0x1e293b, 0x0f172a);
    floorGrid.position.y = -3.4;
    scene.add(floorGrid);

    const metalTex = makeMetalDataTexture(0x64748b, 0x94a3b8);
    const carbonTex = makeMetalDataTexture(0x1e293b, 0x334155);

    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    const parts = new Map<string, { meshes: THREE.Mesh[]; baseColors: THREE.Color[] }>();

    const registerPart = (id: string, geo: THREE.BufferGeometry, color: number, pos: [number, number, number], opts?: { tex?: THREE.Texture; rot?: [number, number, number]; metalness?: number; roughness?: number }) => {
      geos.push(geo);
      const mat = new THREE.MeshStandardMaterial({
        color,
        map: opts?.tex ?? null,
        metalness: opts?.metalness ?? 0.55,
        roughness: opts?.roughness ?? 0.4,
      });
      mats.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...pos);
      if (opts?.rot) mesh.rotation.set(...opts.rot);
      scene.add(mesh);
      const entry = parts.get(id) ?? { meshes: [], baseColors: [] };
      entry.meshes.push(mesh);
      entry.baseColors.push(new THREE.Color(color));
      parts.set(id, entry);
      return mesh;
    };

    // === Longitudinal B58B30O1 Inline-6 Block (Front = +Z, Firewall/Trans = -Z) ===
    registerPart("b58-block", new THREE.BoxGeometry(1.75, 1.5, 4.1), 0x64748b, [0, 0.25, 0.5], { tex: metalTex });
    registerPart("b58-valve-cover", new THREE.BoxGeometry(1.45, 0.55, 3.85), 0x1e293b, [0, 1.25, 0.5], { tex: carbonTex, metalness: 0.25 });

    // Front oil filler cap
    registerPart("oil-filler-cap", new THREE.CylinderGeometry(0.28, 0.28, 0.24, 18), 0x334155, [0.22, 1.64, 1.95]);

    // 6 Individual Inline-6 Ignition Coils & Deep Spark Plug Wells (Cyl 1 front -> Cyl 6 tucked under cowl!)
    for (let c = 0; c < 6; c++) {
      const z = 1.85 - c * 0.62;
      registerPart("ignition-coils", new THREE.BoxGeometry(0.32, 0.28, 0.34), 0x0f172a, [-0.12, 1.62, z]);
      registerPart("spark-plug-wells", new THREE.CylinderGeometry(0.11, 0.11, 0.55, 12), 0x94a3b8, [-0.12, 1.32, z]);
    }

    // Rear-left (driver side) B58 Vertical Cartridge Oil Filter Housing (27 mm hex)
    registerPart("b58-oil-filter", new THREE.CylinderGeometry(0.34, 0.36, 0.72, 18), 0x0f172a, [1.08, 0.92, -1.05]);
    registerPart("b58-oil-filter", new THREE.CylinderGeometry(0.2, 0.2, 0.16, 6), 0x475569, [1.08, 1.35, -1.05]);

    // Diagonal Aluminum Strut Tower V-Braces & Windshield Cowl Overhang (blocks Cyl 5-6!)
    registerPart("cowl-brace", new THREE.BoxGeometry(4.4, 0.32, 1.35), 0x1e293b, [0, 2.02, -1.95], { metalness: 0.2 });
    registerPart("cowl-brace", new THREE.BoxGeometry(0.18, 0.12, 2.55), 0x94a3b8, [1.1, 1.92, -0.75], { rot: [0, -0.35, 0], metalness: 0.85 });
    registerPart("cowl-brace", new THREE.BoxGeometry(0.18, 0.12, 2.55), 0x94a3b8, [-1.1, 1.92, -0.75], { rot: [0, 0.35, 0], metalness: 0.85 });

    // TwinScroll Turbocharger & Intake Chargepipe (visual context)
    registerPart("b58-turbo", new THREE.CylinderGeometry(0.42, 0.42, 0.95, 18), 0x78350f, [-1.18, 0.45, 0.3], { rot: [Math.PI / 2, 0, 0], metalness: 0.7 });

    // Engine Oil Sump Pan + 17 mm Drain Plug + Undertray Flap
    registerPart("b58-sump", new THREE.BoxGeometry(1.65, 0.65, 3.6), 0x334155, [0, -0.75, 0.5], { metalness: 0.6 });
    registerPart("oil-drain-plug", new THREE.CylinderGeometry(0.18, 0.18, 0.22, 6), 0xf59e0b, [0.42, -1.14, 0.85], { metalness: 0.85 });
    registerPart("undertray-hatch", new THREE.BoxGeometry(2.5, 0.08, 2.4), 0x0f172a, [0, -1.42, 0.65], { metalness: 0.1 });

    // === ZF 8HP51 Longitudinal 8-Speed Transmission (behind firewall bellhousing) ===
    registerPart("zf-case", new THREE.CylinderGeometry(0.95, 0.78, 3.1, 16), 0x64748b, [0, -0.1, -3.1], { rot: [Math.PI / 2, 0, 0], tex: metalTex, metalness: 0.7 });
    // Integrated Composite ZF 8HP51 Oil Pan + 13 T40 bolt bosses
    registerPart("zf-pan", new THREE.BoxGeometry(1.55, 0.48, 2.35), 0x111827, [0, -0.98, -3.15], { metalness: 0.15 });
    // 10 mm Hex Plastic Drain Plug bottom of ZF pan
    registerPart("zf-drain-plug", new THREE.CylinderGeometry(0.16, 0.16, 0.18, 6), 0x38bdf8, [0, -1.26, -2.75]);
    // 8 mm Hex Side Fill Plug on rear-right (crack FIRST!)
    registerPart("zf-fill-plug", new THREE.CylinderGeometry(0.16, 0.16, 0.24, 6), 0x10b981, [-0.88, -0.58, -3.72], { rot: [0, 0, Math.PI / 2], metalness: 0.85 });

    // In-cabin iDrive 8 / OBD visual module behind transmission tunnel
    registerPart("idrive-console", new THREE.BoxGeometry(2.4, 0.9, 0.25), 0x0f172a, [0, 1.3, -5.3], { metalness: 0.3 });

    // Animated pulsing focus ring that hovers around the active step's part
    const beaconGeo = new THREE.TorusGeometry(0.62, 0.055, 10, 28);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    geos.push(beaconGeo);
    mats.push(beaconMat);
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    scene.add(beacon);

    // Drag to gently orbit around the auto-framed bay zone
    let dragging = false, lx = 0, ly = 0;
    const onDown = (e: PointerEvent) => { dragging = true; lx = e.clientX; ly = e.clientY; renderer.domElement.setPointerCapture(e.pointerId); };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      targetRef.current.yawOffset -= (e.clientX - lx) * 0.008;
      targetRef.current.pitchOffset = Math.max(-1.4, Math.min(1.4, targetRef.current.pitchOffset + (e.clientY - ly) * 0.008));
      lx = e.clientX; ly = e.clientY;
    };
    const onUp = () => { dragging = false; };
    const cancelDrag = () => { dragging = false; };
    renderer.domElement.style.touchAction = "none";
    renderer.domElement.addEventListener("lostpointercapture", cancelDrag);
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointermove", onMove);
    renderer.domElement.addEventListener("pointerup", onUp);

    const ro = new ResizeObserver(() => {
      const w = Math.max(200, el.clientWidth), h = Math.max(200, el.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(el);

    const curLook = new THREE.Vector3(0, 0.8, 0.2);
    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();
    const highlightTint = new THREE.Color("#38bdf8");
    const black = new THREE.Color(0x000000);
    let rafId = 0;

    const animate = (nowMs: number) => {
      rafId = requestAnimationFrame(animate);
      const t = nowMs * 0.004;
      const cfg = ZONE_CAMERA[targetRef.current.bayZone];
      desiredLook.set(...cfg.look);

      // Apply user drag orbit offset relative to zone camera vector
      const rel = new THREE.Vector3(cfg.pos[0] - cfg.look[0], cfg.pos[1] - cfg.look[1], cfg.pos[2] - cfg.look[2]);
      rel.applyAxisAngle(new THREE.Vector3(0, 1, 0), targetRef.current.yawOffset);
      rel.y += targetRef.current.pitchOffset * 1.6;
      desiredPos.copy(desiredLook).add(rel);

      camera.position.lerp(desiredPos, 0.09);
      curLook.lerp(desiredLook, 0.1);
      camera.lookAt(curLook);

      const activeId = targetRef.current.highlightPartId;
      let beaconTarget: THREE.Vector3 | null = null;
      parts.forEach((entry, id) => {
        const isHit = id === activeId;
        entry.meshes.forEach((m, idx) => {
          // Expose the selected fastener after removing its cover in the walkthrough.
          m.visible = !(id === "undertray-hatch" && activeId === "oil-drain-plug")
            && !(activeId === "spark-plug-wells" && ["ignition-coils", "cowl-brace", "b58-valve-cover"].includes(id));
          const mat = m.material as THREE.MeshStandardMaterial;
          if (isHit) {
            mat.emissive.copy(highlightTint);
            mat.emissiveIntensity = 0.45 + 0.35 * Math.sin(t * 2);
            if (!beaconTarget) beaconTarget = m.position;
          } else {
            mat.color.copy(entry.baseColors[idx]!);
            mat.emissive.copy(black);
            mat.emissiveIntensity = 0;
          }
        });
      });

      if (beaconTarget) {
        beacon.visible = true;
        beacon.position.lerp(beaconTarget, 0.2);
        beacon.rotation.x = t * 0.7;
        beacon.rotation.y = t * 0.9;
        const s = 1 + 0.12 * Math.sin(t * 2.4);
        beacon.scale.set(s, s, s);
      } else {
        beacon.visible = false;
      }

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener("lostpointercapture", cancelDrag);
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointermove", onMove);
      renderer.domElement.removeEventListener("pointerup", onUp);
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      metalTex.dispose();
      carbonTex.dispose();
      renderer.dispose();
    };
  }, []);

  if (err) {
    return (
      <div className="flex h-[360px] items-center justify-center rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs text-amber-300">
        3D bay view fallback ({err}). All measurements and torques remain live on the right.
      </div>
    );
  }

  return (
    <div className="relative h-[370px] overflow-hidden rounded-xl border border-slate-800 bg-[#070b14]">
      <div ref={hostRef} data-car-bay-canvas="" className="size-full cursor-grab active:cursor-grabbing" />
      <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-sky-400/35 bg-slate-950/90 px-2.5 py-1.5 text-[11px] text-slate-200 backdrop-blur">
        <div className="font-semibold text-sky-300">3D Visual Target · {bayZone.toUpperCase()}</div>
        <div className="text-[10px] text-slate-300">{stepLabel}</div>
      </div>
      <div className="pointer-events-none absolute bottom-2.5 right-3 rounded bg-slate-950/80 px-2 py-1 text-[10px] text-slate-400">
        Drag to inspect around active bolt/zone
      </div>
    </div>
  );
}
