"use client";
import * as React from "react";
import * as THREE from "three";
import type { BayZone } from "./schema";
import { bayLayoutFor, type BayPiece } from "./bayLayouts";
import { CAMERA_FOV_DEG, easePose, isPieceVisible, orbitPosition, resolveStepFocus, type OrbitPose, type StepFocus } from "./cameraPresets";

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

const ZONE_NAMES: Record<BayZone, string> = {
  "top-bay": "Under the hood",
  "cowl-rear": "Back of the engine bay",
  "underbody-front": "Under the car, front",
  "underbody-trans": "Under the car, transmission",
  "cabin-idrive": "Inside the car",
  "cabin-controls": "Inside the car",
};

/** The camera distances are tuned for this shape; narrower boxes step back so rings stay in frame. */
const TUNED_ASPECT = 1.6;

function buildGeometry(piece: BayPiece): THREE.BufferGeometry {
  const [a = 1, b = 1, c = 1, d = 12] = piece.size;
  return piece.shape === "box" ? new THREE.BoxGeometry(a, b, c) : new THREE.CylinderGeometry(a, b, c, d);
}

export interface CarBay3DCanvasProps {
  vehicleId: string;
  procedureId: string;
  stepNumber: number;
  bayZone: BayZone;
  highlightPartId: string;
  stepLabel: string;
}

export function CarBay3DCanvas({ vehicleId, procedureId, stepNumber, bayZone, highlightPartId, stepLabel }: CarBay3DCanvasProps) {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const labelsRef = React.useRef<HTMLDivElement>(null);
  const [err, setErr] = React.useState("");
  const focus = React.useMemo(
    () => resolveStepFocus(vehicleId, procedureId, stepNumber, highlightPartId),
    [vehicleId, procedureId, stepNumber, highlightPartId],
  );
  const live = React.useRef<{ focus: StepFocus | null; partId: string; yaw: number; pitch: number }>({
    focus,
    partId: highlightPartId,
    yaw: 0,
    pitch: 0,
  });

  // A new step drops any drag offset, so its part is always framed first.
  React.useEffect(() => {
    live.current = { focus, partId: highlightPartId, yaw: 0, pitch: 0 };
  }, [focus, highlightPartId]);

  React.useEffect(() => {
    const el = hostRef.current;
    const labelHost = labelsRef.current;
    if (!el || !labelHost) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "WebGL unavailable");
      return;
    }
    const canvas = renderer.domElement;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    el.replaceChildren(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#0b1220");
    const camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, 1, 0.1, 100);

    const topLight = new THREE.DirectionalLight(0xffffff, 1.8);
    topLight.position.set(5, 10, 5);
    const liftLight = new THREE.DirectionalLight(0x9bd8f8, 1.6);
    liftLight.position.set(-4, -9, -3);
    scene.add(new THREE.AmbientLight(0xdbeafe, 2.6), topLight, liftLight);

    const floorGrid = new THREE.GridHelper(18, 22, 0x1e293b, 0x0f172a);
    floorGrid.position.y = -3.4;
    scene.add(floorGrid);

    const textures = { metal: makeMetalDataTexture(0xa8b3c4, 0xe2e8f0), carbon: makeMetalDataTexture(0x8b97a8, 0xcbd5e1) };
    const pieces = bayLayoutFor(vehicleId).map((piece) => {
      const material = new THREE.MeshStandardMaterial({
        color: piece.color,
        map: piece.finish ? textures[piece.finish] : null,
        metalness: (piece.metalness ?? 0.55) * 0.5,
        roughness: 0.5,
      });
      const mesh = new THREE.Mesh(buildGeometry(piece), material);
      mesh.position.set(...piece.pos);
      if (piece.rot) mesh.rotation.set(...piece.rot);
      scene.add(mesh);
      return { piece, mesh, material };
    });

    // One ring and one label per callout. Rings draw over everything so a housing never cuts them.
    const ringGeo = new THREE.TorusGeometry(1, 0.07, 8, 40);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, depthTest: false, transparent: true });
    const callouts: { ring: THREE.Mesh; label: HTMLSpanElement }[] = [];
    const calloutAt = (i: number) => {
      const found = callouts[i];
      if (found) return found;
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.renderOrder = 10;
      scene.add(ring);
      const label = document.createElement("span");
      label.className =
        "absolute left-0 top-0 whitespace-nowrap rounded bg-slate-950/90 px-1.5 py-0.5 text-[11px] font-semibold text-sky-200";
      labelHost.appendChild(label);
      const made = { ring, label };
      callouts.push(made);
      return made;
    };

    let width = 640;
    let height = 370;
    const resize = () => {
      width = Math.max(200, el.clientWidth);
      height = Math.max(200, el.clientHeight);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    let dragging = false, lx = 0, ly = 0;
    const onDown = (e: PointerEvent) => { dragging = true; lx = e.clientX; ly = e.clientY; canvas.setPointerCapture(e.pointerId); };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      live.current.yaw -= (e.clientX - lx) * 0.45;
      live.current.pitch = Math.max(-60, Math.min(60, live.current.pitch + (e.clientY - ly) * 0.35));
      lx = e.clientX; ly = e.clientY;
    };
    const endDrag = () => { dragging = false; };
    canvas.style.touchAction = "none";
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("lostpointercapture", endDrag);

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const highlightTint = new THREE.Color("#38bdf8");
    const projected = new THREE.Vector3();
    let pose: OrbitPose = { look: [0, 0.4, -1], azimuth: 45, elevation: 25, distance: 11 };
    let shown: StepFocus | null | undefined;
    let last = 0;
    let rafId = 0;

    const animate = (nowMs: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = last ? (nowMs - last) / 1000 : 0;
      last = nowMs;
      const { focus: f, partId, yaw, pitch } = live.current;
      const pulse = calm.matches ? 0 : Math.sin(nowMs * 0.006);

      if (f) {
        const goal: OrbitPose = {
          look: [f.look[0], f.look[1], f.look[2]],
          azimuth: f.preset.azimuth + yaw,
          elevation: Math.max(-85, Math.min(85, f.preset.elevation + pitch)),
          distance: f.preset.distance * Math.max(1, TUNED_ASPECT / camera.aspect),
        };
        pose = calm.matches ? goal : easePose(pose, goal, dt);
      }
      camera.position.set(...orbitPosition(pose));
      camera.lookAt(...pose.look);
      camera.updateMatrixWorld();

      if (shown !== f) {
        shown = f;
        for (const { piece, mesh, material } of pieces) {
          mesh.visible = isPieceVisible(piece, partId, f?.preset ?? null);
          material.emissive.set(0x000000);
        }
        const wanted = f?.callouts ?? [];
        wanted.forEach((c, i) => {
          const { ring, label } = calloutAt(i);
          ring.position.set(...c.at);
          label.textContent = c.label;
        });
        callouts.forEach(({ ring, label }, i) => {
          ring.visible = i < wanted.length;
          label.hidden = i >= wanted.length;
        });
      }

      for (const { piece, material } of pieces) {
        if (piece.id !== partId) continue;
        material.emissive.copy(highlightTint);
        material.emissiveIntensity = 0.3 + 0.15 * pulse;
      }
      if (f) {
        const pxPerUnit = height / (2 * Math.tan((CAMERA_FOV_DEG * Math.PI) / 360));
        f.callouts.forEach((c, i) => {
          const { ring, label } = callouts[i]!;
          ring.scale.setScalar(f.preset.ringRadius * (1 + 0.06 * pulse));
          ring.quaternion.copy(camera.quaternion);
          projected.set(...c.at);
          const ringPx = (f.preset.ringRadius * pxPerUnit) / Math.max(0.1, camera.position.distanceTo(projected));
          projected.project(camera);
          const x = (projected.x * 0.5 + 0.5) * width;
          const y = (-projected.y * 0.5 + 0.5) * height + ringPx + 4;
          label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateX(-50%)`;
        });
      }
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", endDrag);
      canvas.removeEventListener("lostpointercapture", endDrag);
      pieces.forEach(({ mesh, material }) => { mesh.geometry.dispose(); material.dispose(); });
      ringGeo.dispose();
      ringMat.dispose();
      floorGrid.geometry.dispose();
      floorGrid.material.dispose();
      textures.metal.dispose();
      textures.carbon.dispose();
      renderer.dispose();
      canvas.remove();
      labelHost.replaceChildren();
    };
  }, [vehicleId]);

  if (err) {
    return (
      <div className="flex h-[360px] items-center justify-center rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs text-amber-300">
        The 3D view could not start ({err}). Every step and measurement still works.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="text-xs text-slate-300">
        <span className="font-semibold text-sky-300">{ZONE_NAMES[bayZone]}</span> · {stepLabel}
      </div>
      <div className="relative h-[370px] overflow-hidden rounded-xl border border-slate-800 bg-[#0b1220]">
        <div ref={hostRef} data-car-bay-canvas={vehicleId} data-bay-part={highlightPartId} className="size-full cursor-grab active:cursor-grabbing" />
        <div ref={labelsRef} data-bay-callouts="" aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden" />
      </div>
      <div className="text-[11px] text-slate-400">Drag to look around. Simplified shapes: positions are a guide, not to scale.</div>
    </div>
  );
}
