"use client";
import * as React from "react";
import * as THREE from "three";
import { layerExplodedZ, type HardwareLayer, type PhoneSpec, type ViewMode } from "./specs";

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
}

export function PhoneTeardownCanvas({
  phone,
  explode,
  viewMode,
  selectedLayerId,
  onSelectLayer,
  cameraPreset,
}: PhoneTeardownCanvasProps) {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const [webglError, setWebglError] = React.useState("");

  const stateRef = React.useRef({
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
    scene.add(amb, key, rim);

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
      layerEntries.push({ layer, group, mainMat: mat, outlineMat, pickMeshes });
    }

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
        const allPick = layerEntries.flatMap((x) => x.pickMeshes);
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
      camera.lookAt(0, 0, 0);

      for (const entry of layerEntries) {
        const targetZ = layerExplodedZ(entry.layer, st.explode) * S;
        entry.group.position.z += (targetZ - entry.group.position.z) * 0.16;

        const isSelected = entry.layer.id === st.selectedLayerId;
        if (st.viewMode === "thermal") {
          entry.mainMat.color.copy(thermalColor(entry.layer.peakTempC));
          entry.mainMat.emissive.copy(thermalColor(entry.layer.peakTempC));
          entry.mainMat.emissiveIntensity = isSelected ? 0.55 : entry.layer.peakTempC >= 60 ? 0.35 : 0.12;
          entry.mainMat.opacity = isSelected ? 1 : 0.9;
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
        const transparent = entry.mainMat.opacity < 1;
        if (entry.mainMat.transparent !== transparent) {
          entry.mainMat.transparent = transparent;
          entry.mainMat.needsUpdate = true;
        }
        entry.outlineMat.opacity = isSelected ? 1 : 0.32;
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
