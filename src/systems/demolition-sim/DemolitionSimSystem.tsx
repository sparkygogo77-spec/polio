"use client";
import * as React from "react";
import * as THREE from "three";
import { Bomb, Flame, Gauge, RotateCcw, ShieldAlert } from "lucide-react";
import type { SystemMountProps } from "../types";
import {
  createBuildingWorld,
  recomputeStructuralLoads,
  stepDemolition,
  type DemoPresetId,
  type DemoWorld,
} from "./physics";

function makeConcreteDataTexture(): THREE.DataTexture {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = ((x * 37 + y * 91) ^ (x * y)) & 15;
      const v = 135 + n * 2;
      const idx = (y * size + x) * 4;
      data[idx] = v;
      data[idx + 1] = v + 3;
      data[idx + 2] = v + 8;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

function stressColor(ratio: number, armed: boolean): number {
  if (armed && ratio < 0.85) return 0xfacc15;
  if (ratio >= 0.88) return 0xef4444;
  if (ratio >= 0.65) return 0xf97316;
  return 0x94a3b8;
}

export function DemolitionSimSystem(_props: SystemMountProps) {
  const [preset, setPreset] = React.useState<DemoPresetId>("center-implosion");
  const [timeScale, setTimeScale] = React.useState(0.75);
  const [concreteStrength, setConcreteStrength] = React.useState(1.0);
  const [detonated, setDetonated] = React.useState(false);
  const [hud, setHud] = React.useState({
    elapsedMs: 0,
    intactCols: 48,
    totalCols: 48,
    armedCols: 18,
    peakStressPct: 60,
    kineticEnergyMj: 0,
    containmentPct: 100,
  });
  const [webglErr, setWebglErr] = React.useState("");
  const hostRef = React.useRef<HTMLDivElement>(null);

  const worldRef = React.useRef<DemoWorld>(createBuildingWorld("center-implosion", 1.0));
  const speedRef = React.useRef(timeScale);
  speedRef.current = timeScale;

  const rebuild = React.useCallback((nextPreset: DemoPresetId, strength: number) => {
    worldRef.current = createBuildingWorld(nextPreset, strength);
    setDetonated(false);
  }, []);

  React.useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch (e) {
      setWebglErr(e instanceof Error ? e.message : "WebGL unavailable");
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(el.clientWidth || 720, el.clientHeight || 460);
    el.innerHTML = "";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#070b14");
    const camera = new THREE.PerspectiveCamera(42, Math.max(1, el.clientWidth) / Math.max(1, el.clientHeight), 0.2, 160);

    const amb = new THREE.AmbientLight(0xdbeafe, 0.85);
    const sun = new THREE.DirectionalLight(0xfff7ed, 1.7);
    sun.position.set(16, 28, 18);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.8);
    rim.position.set(-18, 12, -14);
    scene.add(amb, sun, rim);

    const concreteTex = makeConcreteDataTexture();
    const groundGeo = new THREE.PlaneGeometry(80, 80);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.95 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    const grid = new THREE.GridHelper(64, 32, 0x334155, 0x1e293b);
    grid.position.y = 0.02;
    scene.add(grid);

    // Safe blast perimeter outline on ground
    const perimGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(20.6, 0.1, 12.6));
    const perimMat = new THREE.LineBasicMaterial({ color: 0x10b981 });
    const perim = new THREE.LineSegments(perimGeo, perimMat);
    perim.position.y = 0.06;
    scene.add(perim);

    // Pools for slabs, columns, and flying debris
    const slabGeo = new THREE.BoxGeometry(1, 1, 1);
    const colGeo = new THREE.BoxGeometry(0.65, 1, 0.65);
    const debrisGeo = new THREE.BoxGeometry(1, 1, 1);
    const slabMats: THREE.MeshStandardMaterial[] = [];
    const colMats: THREE.MeshStandardMaterial[] = [];
    const debrisMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });

    const slabMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.MeshStandardMaterial({ color: 0x334155, map: concreteTex, roughness: 0.78 });
      slabMats.push(m);
      const mesh = new THREE.Mesh(slabGeo, m);
      scene.add(mesh);
      slabMeshes.push(mesh);
    }

    const colMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < 48; i++) {
      const m = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.6 });
      colMats.push(m);
      const mesh = new THREE.Mesh(colGeo, m);
      mesh.userData.colIndex = i;
      scene.add(mesh);
      colMeshes.push(mesh);
    }

    const debrisMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < 180; i++) {
      const mesh = new THREE.Mesh(debrisGeo, debrisMat);
      mesh.visible = false;
      scene.add(mesh);
      debrisMeshes.push(mesh);
    }

    let yaw = 0.58, pitch = 0.28, dist = 36;
    let dragging = false, moved = false, lx = 0, ly = 0;
    const raycaster = new THREE.Raycaster();
    const ptr = new THREE.Vector2();

    let startX = 0, startY = 0;
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || !e.isPrimary) return;
      startX = e.clientX;
      startY = e.clientY;
      dragging = true; moved = false; lx = e.clientX; ly = e.clientY; renderer.domElement.setPointerCapture(e.pointerId); };
    const onMove = (e: PointerEvent) => {
      if (!dragging || !e.isPrimary) return;
      const dx = e.clientX - lx, dy = e.clientY - ly;
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > 3) moved = true;
      yaw -= dx * 0.008;
      pitch = Math.max(0.06, Math.min(1.15, pitch + dy * 0.008));
      lx = e.clientX; ly = e.clientY;
    };
    const onUp = (e: PointerEvent) => {
      if (!dragging || !e.isPrimary) return;
      dragging = false;
      // Click a column before detonation to arm/disarm a custom charge!
      if (!moved && !worldRef.current.detonated) {
        const rect = renderer.domElement.getBoundingClientRect();
        ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        ptr.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ptr, camera);
        const hits = raycaster.intersectObjects([...colMeshes, ...slabMeshes], false);
        const idx = hits[0]?.object?.userData?.colIndex as number | undefined;
        if (typeof idx === "number" && worldRef.current.columns[idx]) {
          const col = worldRef.current.columns[idx]!;
          col.chargeDelayMs = col.chargeDelayMs === null ? col.floor * 180 : null;
        }
      }
    };
    const onWheel = (e: WheelEvent) => { e.preventDefault(); dist = Math.max(16, Math.min(62, dist + e.deltaY * 0.02)); };

    const cancelDrag = () => { dragging = false; };
    renderer.domElement.style.touchAction = "none";
    renderer.domElement.addEventListener("lostpointercapture", cancelDrag);
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointermove", onMove);
    renderer.domElement.addEventListener("pointerup", onUp);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });

    const ro = new ResizeObserver(() => {
      const w = Math.max(200, el.clientWidth), h = Math.max(200, el.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(el);

    let rafId = 0;
    let lastMs = performance.now();
    let hudFrame = 0;

    const animate = (nowMs: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.033, (nowMs - lastMs) / 1000) * speedRef.current;
      lastMs = nowMs;

      const w = worldRef.current;
      const steps = Math.ceil(dt / 0.033);
      for (let i = 0; i < steps; i++) stepDemolition(w, dt / steps);

      camera.position.set(
        Math.sin(yaw) * Math.cos(pitch) * dist,
        8 + Math.sin(pitch) * dist,
        Math.cos(yaw) * Math.cos(pitch) * dist,
      );
      camera.lookAt(0, 9.5, 0);

      // Sync slabs
      w.slabs.forEach((s, i) => {
        const mesh = slabMeshes[i]!;
        mesh.scale.set(s.width, s.thickness, s.depth);
        mesh.position.set(s.x, s.y, s.z);
        mesh.rotation.set(s.rotX, 0, s.rotZ);
      });

      // Sync columns with live structural stress color & armed charge glow
      w.columns.forEach((c, i) => {
        const mesh = colMeshes[i]!;
        mesh.visible = c.intact;
        if (!c.intact) return;
        const upperSlab = w.slabs[c.floor]!;
        const lowerY = c.floor > 0 ? w.slabs[c.floor - 1]!.y : 0;
        const h = Math.max(0.2, upperSlab.y - lowerY);
        mesh.scale.set(1, h, 1);
        mesh.position.set(c.x + upperSlab.x * 0.4, lowerY + h * 0.5, c.z + upperSlab.z * 0.4);
        const mat = colMats[i]!;
        const armed = c.chargeDelayMs !== null;
        mat.color.setHex(stressColor(c.stressRatio, armed));
        mat.emissive.setHex(armed ? 0xf59e0b : c.stressRatio >= 0.85 ? 0xef4444 : 0x000000);
        mat.emissiveIntensity = armed ? 0.45 : c.stressRatio >= 0.85 ? 0.5 : 0;
      });

      // Sync concrete debris
      debrisMeshes.forEach((m, i) => {
        const d = w.debris[i];
        if (!d) {
          m.visible = false;
          return;
        }
        m.visible = true;
        m.position.set(d.x, d.y, d.z);
        m.scale.setScalar(d.size);
        m.rotation.set(d.age * 3, d.age * 2, 0);
      });

      hudFrame++;
      if (hudFrame % 6 === 0) {
        setHud({
          elapsedMs: Math.round(w.elapsedMs),
          intactCols: w.columns.filter((c) => c.intact).length,
          totalCols: w.columns.length,
          armedCols: w.columns.filter((c) => c.chargeDelayMs !== null).length,
          peakStressPct: Math.round(w.peakStressRatio * 100),
          kineticEnergyMj: w.kineticEnergyMj,
          containmentPct: w.footprintContainmentPct,
        });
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
      renderer.domElement.removeEventListener("wheel", onWheel);
      groundGeo.dispose(); groundMat.dispose();
      perimGeo.dispose(); perimMat.dispose();
      slabGeo.dispose(); colGeo.dispose(); debrisGeo.dispose(); debrisMat.dispose();
      slabMats.forEach((m) => m.dispose());
      colMats.forEach((m) => m.dispose());
      concreteTex.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div data-demolition-sim="" className="mx-auto flex max-w-7xl flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/90 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "center-implosion", label: "Center-First Implosion" },
              { id: "directional-topple", label: "Directional East Topple" },
              { id: "sequential-pancake", label: "Sequential Floor Pancake" },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setPreset(p.id);
                rebuild(p.id, concreteStrength);
              }}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                preset === p.id
                  ? "border-orange-400 bg-orange-500/20 text-orange-100"
                  : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            data-demo-detonate=""
            disabled={detonated}
            onClick={() => {
              worldRef.current.detonated = true;
              setDetonated(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-4 py-1.5 font-bold text-slate-950 hover:bg-orange-400 disabled:opacity-40"
          >
            <Bomb className="size-4" />
            DETONATE CHARGES ({hud.armedCols})
          </button>
          <button
            type="button"
            onClick={() => rebuild(preset, concreteStrength)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-medium text-slate-200 hover:bg-slate-800"
          >
            <RotateCcw className="size-3.5" />
            Reset Structure
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="relative h-[470px] overflow-hidden rounded-xl border border-slate-800 bg-[#070b14] lg:col-span-8">
          {webglErr ? (
            <div className="flex h-full items-center justify-center p-6 text-xs text-amber-300">3D fallback: {webglErr}</div>
          ) : (
            <div ref={hostRef} className="size-full cursor-grab active:cursor-grabbing" />
          )}
          <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-orange-400/35 bg-slate-950/85 px-2.5 py-1.5 text-[11px] text-slate-200">
            <div className="font-bold text-orange-300">6-Story Reinforced Concrete Frame (840 metric tons)</div>
            <div className="text-[10px] text-slate-400">
              Yellow = Armed Charge · Orange/Red = Buckling Stress · Click any column before detonation to arm/disarm!
            </div>
          </div>
          <div className="pointer-events-none absolute bottom-3 left-3 rounded bg-slate-950/85 px-2.5 py-1 font-mono text-xs text-emerald-300">
            T + {(hud.elapsedMs / 1000).toFixed(2)} s · Green box = safe blast footprint
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/90 p-4 text-xs lg:col-span-4">
          <div className="flex items-center gap-1.5 font-bold text-white">
            <Gauge className="size-4 text-orange-400" />
            Live Structural Physics Telemetry
          </div>

          <div className="grid grid-cols-2 gap-2 font-mono">
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
              <div className="text-[10px] text-slate-400">Standing Columns</div>
              <div className="text-base font-bold text-white">{hud.intactCols} / {hud.totalCols}</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
              <div className="text-[10px] text-slate-400">Peak Column DCR</div>
              <div className={`text-base font-bold ${hud.peakStressPct >= 85 ? "text-rose-400" : "text-amber-300"}`}>
                {hud.peakStressPct}%
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
              <div className="text-[10px] text-slate-400">Impact Kinetic Energy</div>
              <div className="text-base font-bold text-orange-300">{hud.kineticEnergyMj.toFixed(2)} MJ</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
              <div className="text-[10px] text-slate-400">Footprint Contained</div>
              <div className={`text-base font-bold ${hud.containmentPct >= 80 ? "text-emerald-300" : "text-rose-300"}`}>
                {hud.containmentPct}%
              </div>
            </div>
          </div>

          <label className="space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-300">Playback Speed (Slow-Mo)</span>
              <span className="font-mono text-orange-300">{timeScale.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={0.15}
              max={1.25}
              step={0.05}
              value={timeScale}
              onChange={(e) => setTimeScale(Number(e.target.value))}
              className="w-full accent-orange-400"
            />
          </label>

          <label className="space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-300">Concrete Compressive Strength</span>
              <span className="font-mono text-orange-300">{Math.round(concreteStrength * 35)} MPa</span>
            </div>
            <input
              type="range"
              min={0.6}
              max={1.6}
              step={0.05}
              value={concreteStrength}
              onChange={(e) => {
                const v = Number(e.target.value);
                setConcreteStrength(v);
                worldRef.current.concreteStrength = v;
                recomputeStructuralLoads(worldRef.current);
              }}
              className="w-full accent-orange-400"
            />
          </label>

          <div className="mt-auto space-y-2 rounded-lg border border-slate-800 bg-slate-950/80 p-3 text-[11px] text-slate-300">
            <div className="flex items-center gap-1.5 font-bold text-orange-200">
              <Flame className="size-3.5" />
              Real Demolition Engineering Mechanics
            </div>
            <p className="text-slate-400">
              Watch how blasting the inner columns 260 ms early shifts compressive gravity load + eccentric bending moment onto the perimeter, pulling walls inward rather than outward into neighboring streets.
            </p>
            <div className="flex items-center gap-1.5 text-[10px] text-amber-300">
              <ShieldAlert className="size-3.5 shrink-0" />
              Try Directional East Topple to see real overturning torque around the West column hinge!
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
