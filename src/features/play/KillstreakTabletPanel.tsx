"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import {
  Bomb, Camera, Car, Crosshair, Download, Flame, GripHorizontal,
  Plus, Radar, RotateCcw, Tablet, X, Zap,
} from "lucide-react";
import { PerspectiveCamera, Vector3 } from "three";
import { Button, Segmented, Slider } from "@/core/ui";
import type { PlayKit } from "./kit";
import {
  createKillstreakTabletState,
  tapTabletButton,
  closeOrCancelTablet,
  stepKillstreakTablet,
  triggerBlast,
  applyDestructionPreset,
  setLaserTarget,
  tabletInput,
  placeCameraNearPlayer,
  zoomCamera,
  removeCamera,
  cycleCamera,
  pingTargetsFromDrone,
  exportKillstreakModJson,
  defaultTargets,
  type DestructionPreset,
  type FeedMode,
  type KillstreakTabletState,
  type StrikeGuidance,
  type Vec3,
} from "./killstreakTablet";

const FEEDS: { value: FeedMode; label: string }[] = [
  { value: "missile", label: "Missile" },
  { value: "drone", label: "Drone" },
  { value: "rcxd", label: "RC-XD" },
  { value: "camera", label: "Cameras" },
];

const PRESETS: { value: DestructionPreset; label: string }[] = [
  { value: "map_safe", label: "Map-Safe" },
  { value: "tactical", label: "Tactical" },
  { value: "real_game_guided", label: "Real-Game Max" },
];

const BUILDINGS: { x: number; z: number; w: number; h: number; d: number }[] = [
  { x: -11, z: -4, w: 6, h: 5.2, d: 7 },
  { x: 11, z: -3, w: 6.5, h: 5.8, d: 7.5 },
  { x: 0, z: -15, w: 8, h: 4.0, d: 4.5 },
  { x: -6, z: 7, w: 4.2, h: 2.6, d: 3.5 },
  { x: 7, z: 7, w: 4.5, h: 2.8, d: 3.8 },
];

function TabletViewport({ state, onAim }: { state: KillstreakTabletState; onAim: (x: number, z: number) => void }) {
  const { tabletOpen, activeFeed, missile, drone, rcxd, cameras, activeCameraIndex, targets, blast } = state;
  const thermal = tabletOpen && activeFeed === "drone" && drone.thermal;
  const isMissileView = tabletOpen && activeFeed === "missile" && missile.active;
  const isDroneView = tabletOpen && activeFeed === "drone" && drone.deployed;
  const isRcxdView = tabletOpen && activeFeed === "rcxd" && rcxd.deployed;
  const isCamView = tabletOpen && activeFeed === "camera" && Boolean(cameras[activeCameraIndex]);

  const fov = isDroneView ? 58 / drone.zoom : isCamView ? 56 / (cameras[activeCameraIndex]?.zoom ?? 1) : isMissileView ? 54 : 58;
  const camera = new PerspectiveCamera(fov, 16 / 9, 0.2, 160);

  if (isMissileView) {
    camera.position.set(missile.x, missile.y, missile.z);
    camera.lookAt(missile.x + missile.vx * 0.35, 0, missile.z + missile.vz * 0.35 - 1.5);
  } else if (isDroneView) {
    camera.position.set(drone.x, drone.y, drone.z);
    camera.lookAt(drone.x - Math.sin(drone.yaw) * 8, 0, drone.z - Math.cos(drone.yaw) * 8);
  } else if (isRcxdView) {
    camera.position.set(rcxd.x, rcxd.y + 0.55, rcxd.z);
    camera.lookAt(rcxd.x - Math.sin(rcxd.yaw) * 10, rcxd.y + 0.3, rcxd.z - Math.cos(rcxd.yaw) * 10);
  } else if (isCamView) {
    const cam = cameras[activeCameraIndex]!;
    camera.position.set(cam.x, cam.y, cam.z);
    camera.lookAt(
      cam.x - Math.sin(cam.yaw) * Math.cos(cam.pitch) * 10,
      cam.y + Math.sin(cam.pitch) * 10,
      cam.z - Math.cos(cam.yaw) * Math.cos(cam.pitch) * 10,
    );
  } else {
    // Elevated spectator / player overview (perfect for watching the massive Guided Missile blast!)
    const shake = blast && blast.age < 0.55 ? (1 - blast.age / 0.55) * 0.65 * blast.visualScale : 0;
    camera.position.set(
      Math.sin(state.time * 42) * shake,
      15 + Math.cos(state.time * 37) * shake * 0.6,
      23,
    );
    camera.lookAt(blast ? blast.impact.x * 0.4 : 0, 1.8, blast ? blast.impact.z * 0.4 : -2);
  }
  camera.updateMatrixWorld();

  const proj = (x: number, y: number, z: number): [number, number, boolean] => {
    const v = new Vector3(x, y, z).project(camera);
    const px = 320 * (1 + v.x);
    const py = 180 * (1 - v.y);
    return [px, py, v.z >= -1 && v.z <= 1.02];
  };

  const aiming = !tabletOpen && state.destruction.guidance === "laser_pinpoint";
  const [laserX, laserY] = proj(state.laserTarget.x, 0, state.laserTarget.z);
  function designate(e: React.MouseEvent<SVGSVGElement>) {
    const matrix = e.currentTarget.getScreenCTM();
    if (!matrix) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    const ray = new Vector3(p.x / 320 - 1, 1 - p.y / 180, 0).unproject(camera).sub(camera.position);
    if (ray.y >= 0) return;
    const ground = camera.position.clone().addScaledVector(ray, -camera.position.y / ray.y);
    onAim(ground.x, ground.z);
  }

  // Ground grid
  const gridPaths: string[] = [];
  for (let i = -20; i <= 20; i += 4) {
    const [x1, y1, ok1] = proj(i, 0, -20);
    const [x2, y2, ok2] = proj(i, 0, 20);
    if (ok1 || ok2) gridPaths.push(`M${x1.toFixed(1)},${y1.toFixed(1)}L${x2.toFixed(1)},${y2.toFixed(1)}`);
    const [x3, y3, ok3] = proj(-20, 0, i);
    const [x4, y4, ok4] = proj(20, 0, i);
    if (ok3 || ok4) gridPaths.push(`M${x3.toFixed(1)},${y3.toFixed(1)}L${x4.toFixed(1)},${y4.toFixed(1)}`);
  }

  // Blast rings & fireball geometry
  const blastProgress = blast ? Math.min(1, blast.age / blast.duration) : 0;
  const ringPts = (center: Vec3, radius: number) => {
    const pts: string[] = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const [px, py] = proj(center.x + Math.cos(a) * radius, 0.08, center.z + Math.sin(a) * radius);
      pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }
    return pts.join(" ");
  };

  const bgClass = thermal ? "bg-zinc-950" : isMissileView ? "bg-slate-950" : "bg-bg";

  return (
    <div className="relative overflow-hidden rounded-lg border border-border">
      <svg onClick={aiming ? designate : undefined} style={{ cursor: aiming ? "crosshair" : undefined }} viewBox="0 0 640 360" className={`block w-full ${bgClass}`} role="img" aria-label="Killstreak Tablet live camera feed">
        {/* Ground grid */}
        <path d={gridPaths.join("")} stroke={thermal ? "#1f3a3a" : "var(--border)"} strokeWidth="1.2" fill="none" />

        {/* Buildings */}
        {BUILDINGS.map((b, idx) => {
          const [cx, cy, ok] = proj(b.x, b.h * 0.5, b.z);
          if (!ok) return null;
          const [rx, ry] = proj(b.x + b.w * 0.5, 0, b.z);
          const [tx, ty] = proj(b.x, b.h, b.z);
          const halfW = Math.max(10, Math.abs(rx - cx));
          const height = Math.max(12, Math.abs(cy - ty) * 2);
          const damaged = blast && blast.craterRadius > 0 && Math.hypot(b.x - blast.impact.x, b.z - blast.impact.z) < blast.craterRadius + 4;
          return (
            <g key={idx}>
              <rect
                x={cx - halfW}
                y={ty}
                width={halfW * 2}
                height={height}
                fill={damaged ? "#3a231c" : thermal ? "#13222a" : "var(--elevated)"}
                stroke={damaged ? "#f97316" : thermal ? "#2dd4bf" : "var(--border-strong)"}
                strokeWidth="1.4"
              />
            </g>
          );
        })}

        {/* Scorch / Crater ring on ground */}
        {blast && (
          <>
            <polygon
              points={ringPts(blast.impact, blast.killRadius)}
              fill="rgba(249,115,22,0.12)"
              stroke="#fb923c"
              strokeWidth="1.5"
              strokeDasharray="6 4"
            />
            {blast.craterRadius > 0 && (
              <polygon
                points={ringPts(blast.impact, blast.craterRadius)}
                fill="rgba(28,18,14,0.86)"
                stroke="#f97316"
                strokeWidth="2"
              />
            )}
          </>
        )}

        {/* Enemy targets */}
        {targets.map((t) => {
          const [px, py, ok] = proj(t.x, t.alive ? 1.1 : 0.2, t.z);
          if (!ok) return null;
          if (!t.alive) {
            return (
              <g key={t.id} opacity={0.55}>
                <path d={`M${px - 5},${py - 5}L${px + 5},${py + 5}M${px + 5},${py - 5}L${px - 5},${py + 5}`} stroke="#ef4444" strokeWidth="2" />
              </g>
            );
          }
          const hot = thermal || isMissileView || t.tagged;
          return (
            <g key={t.id}>
              <rect x={px - 5} y={py - 10} width="10" height="16" fill={hot ? "#fef08a" : "#ef4444"} stroke="#111" strokeWidth="1" />
              {(isMissileView || isDroneView || t.tagged) && (
                <polygon
                  points={`${px},${py - 18} ${px + 11},${py - 4} ${px},${py + 10} ${px - 11},${py - 4}`}
                  fill="none"
                  stroke={t.tagged ? "#22d3ee" : "#ef4444"}
                  strokeWidth="1.6"
                />
              )}
              <text x={px} y={py - 21} textAnchor="middle" fontSize="9" fill={hot ? "#fde047" : "var(--fg)"}>
                {t.name}
              </text>
            </g>
          );
        })}

        {/* Placed cameras & player body markers */}
        {!isCamView && cameras.map((c) => {
          const [px, py, ok] = proj(c.x, c.y, c.z);
          if (!ok) return null;
          return <circle key={c.id} cx={px} cy={py} r="4" fill="#38bdf8" stroke="#082f49" strokeWidth="1.2" />;
        })}
        {(() => {
          const [px, py, ok] = proj(state.pose.position.x, 1.2, state.pose.position.z);
          if (!ok) return null;
          return (
            <g>
              <circle cx={px} cy={py} r="6" fill="#22c55e" stroke="#052e16" strokeWidth="1.5" />
              <text x={px} y={py - 9} textAnchor="middle" fontSize="9" fill="#4ade80">
                {state.pose.holdingTablet ? "YOU (TABLET)" : "YOU"}
              </text>
            </g>
          );
        })()}

        {/* MASSIVE GUIDED MISSILE / RC-XD BLAST SHOWCASE */}
        {blast && (() => {
          const [bx, by] = proj(blast.impact.x, 0.8 + blastProgress * 7.5 * blast.visualScale, blast.impact.z);
          const [gx, gy] = proj(blast.impact.x, 0.2, blast.impact.z);
          const flashAlpha = Math.max(0, 1 - blast.age / 0.22);
          const shockR = Math.min(260, (18 + blast.age * 210) * blast.visualScale);
          const fireR = Math.max(8, (blast.age < 0.65 ? 24 + blast.age * 115 : 98 - (blast.age - 0.65) * 32) * blast.visualScale);
          const smokeAlpha = Math.max(0, 0.85 - blastProgress * 0.72);
          return (
            <g>
              {/* Expanding supersonic shockwave ring */}
              <ellipse
                cx={gx}
                cy={gy}
                rx={shockR}
                ry={shockR * 0.42}
                fill="none"
                stroke="#fde68a"
                strokeWidth={Math.max(1, 5 * (1 - blastProgress))}
                opacity={Math.max(0, 1 - blastProgress * 1.15)}
              />
              {/* Rising mushroom plume */}
              <circle cx={bx} cy={by - fireR * 0.45} r={fireR * 1.1} fill="#3f332c" opacity={smokeAlpha} />
              <circle cx={bx - fireR * 0.55} cy={by - fireR * 0.25} r={fireR * 0.75} fill="#574338" opacity={smokeAlpha} />
              <circle cx={bx + fireR * 0.55} cy={by - fireR * 0.25} r={fireR * 0.75} fill="#574338" opacity={smokeAlpha} />
              {/* Fireball core */}
              {blast.age < 1.35 && (
                <>
                  <circle cx={bx} cy={by} r={fireR * 0.82} fill="#f97316" opacity={Math.max(0, 1 - blast.age / 1.35)} />
                  <circle cx={bx} cy={by + 4} r={fireR * 0.52} fill="#facc15" opacity={Math.max(0, 1 - blast.age / 1.0)} />
                  <circle cx={gx} cy={gy} r={fireR * 0.36} fill="#fffbeb" opacity={Math.max(0, 1 - blast.age / 0.55)} />
                </>
              )}
              {/* Flying voxel debris chunks */}
              {blast.debris.map((d) => {
                const [dx, dy, ok] = proj(d.x, d.y, d.z);
                if (!ok) return null;
                const sz = Math.max(3, d.size * 11);
                return <rect key={d.id} x={dx - sz / 2} y={dy - sz / 2} width={sz} height={sz} fill={d.color} opacity={Math.max(0, 1 - blastProgress * 0.9)} />;
              })}
              {/* Initial blinding detonation flash */}
              {flashAlpha > 0 && <rect x="0" y="0" width="640" height="360" fill="#fff7ed" opacity={flashAlpha * 0.78} />}
              {/* Multi-kill banner */}
              <g>
                <rect x="175" y="18" width="290" height="44" rx="6" fill="rgba(15,15,20,0.85)" stroke="#f97316" strokeWidth="1.5" />
                <text x="320" y="38" textAnchor="middle" fontSize="14" fontWeight="700" fill="#fde047">
                  {blast.streakLabel}
                </text>
                <text x="320" y="54" textAnchor="middle" fontSize="10" fill="#e2e8f0">
                  {blast.killed.length} Killed · {blast.wounded.length} Wounded · {blast.destroyedBlocks} Blocks Broken
                </text>
              </g>
            </g>
          );
        })()}

        {aiming && (
          <g transform={`translate(${laserX} ${laserY})`} stroke="var(--down)" strokeWidth="2" fill="none">
            <circle r="9" />
            <path d="M-14 0h28M0 -14v28" />
          </g>
        )}

        {/* Active Camera Feed HUD Reticles */}
        {tabletOpen && (
          <g>
            <rect x="10" y="10" width="620" height="340" rx="8" fill="none" stroke={isMissileView ? "#f97316" : "#38bdf8"} strokeWidth="2" strokeDasharray="16 8" opacity="0.65" />
            <path d="M292 180h18m20 0h18M320 152v18m0 20v18" stroke={isMissileView ? "#fb923c" : "#38bdf8"} strokeWidth="1.8" />
            <text x="22" y="30" fontSize="11" fontWeight="700" fill={isMissileView ? "#fdba74" : "#7dd3fc"}>
              {isMissileView
                ? `${missile.laserTarget ? "LASER LOCK" : "GUIDED MISSILE"} · ALT ${missile.y.toFixed(0)}m · ${missile.boosted ? "BOOST DIVE" : "GUIDING"}`
                : isDroneView
                  ? `RECON DRONE · ${drone.zoom}× · BAT ${drone.battery.toFixed(0)}% · ${drone.thermal ? "THERMAL" : "OPTICAL"}`
                  : isRcxdView
                    ? `RC-XD LIVE · FUEL ${rcxd.fuel.toFixed(0)}% · ${rcxd.boosting ? "BOOST" : "DRIVE"}`
                    : `TAC CAM · ${cameras[activeCameraIndex]?.label ?? "CAM"}`}
            </text>
            <text x="618" y="30" textAnchor="end" fontSize="10" fill="#4ade80">
              HANDS: TABLET · LOOKING DOWN · MOVE OK
            </text>
            {/* Chunky Minecraft hands gripping the bottom bezel of the tactical tablet */}
            <rect x="18" y="324" width="76" height="36" rx="4" fill="#c79b75" stroke="#3f2d1f" strokeWidth="2" />
            <rect x="546" y="324" width="76" height="36" rx="4" fill="#c79b75" stroke="#3f2d1f" strokeWidth="2" />
            <rect x="94" y="336" width="452" height="24" rx="3" fill="#18181b" stroke="#52525b" strokeWidth="1.5" />
            <text x="320" y="352" textAnchor="middle" fontSize="10" fill="#a1a1aa">
              {isMissileView ? "CLOSE / CANCEL LOSES MISSILE SCORESTREAK" : "ONE-BUTTON TACTICAL TABLET · CLOSE ANYTIME TO LOOK UP"}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

// The lab unmounts on X or when another lab opens. Keep the session until explicit restock.
let savedTablet = createKillstreakTabletState();

export function KillstreakTabletPanel({ kit, onClose }: { kit?: PlayKit | null; onClose?: () => void }) {
  const [state, setState] = React.useState(() => savedTablet);
  const [pos, setPos] = React.useState({ left: 20, top: 68 });
  const drag = React.useRef<{ x: number; y: number } | null>(null);
  const keys = React.useRef(new Set<string>());
  const pointers = React.useRef(new Map<number, string[]>());
  const [walking, setWalking] = React.useState(false);
  const latest = React.useRef(state);
  React.useLayoutEffect(() => { latest.current = state; }, [state]);
  const map = React.useRef<ReturnType<PlayKit["tabletMap"]>>(undefined);
  const lastImpact = React.useRef(state.blast?.impact);
  React.useLayoutEffect(() => () => {
    kit?.setTabletState(false);
    map.current = undefined;
  }, [kit]);
  React.useLayoutEffect(() => {
    if (state.tabletOpen) map.current = kit?.tabletMap(latest.current.pose.position);
    kit?.setTabletState(state.tabletOpen, state.pose.lookPitchRad);
  }, [kit, state.tabletOpen, state.pose.lookPitchRad]);
  // The debris integrator replaces the blast every tick but keeps its impact point.
  // Consume only committed impacts, including manual and fuel-expiry RC-XD blasts.
  React.useLayoutEffect(() => {
    const blast = state.blast;
    if (!blast || lastImpact.current === blast.impact) return;
    lastImpact.current = blast.impact;
    const project = map.current ?? kit?.tabletMap(state.pose.position);
    if (project) kit?.triggerLiveBlast(project(blast.impact), blast);
    map.current = undefined;
  }, [kit, state.blast, state.pose.position]);
  React.useLayoutEffect(() => () => {
    savedTablet = closeOrCancelTablet(latest.current);
  }, []);

  const running = walking || state.tabletOpen || !!state.blast || state.missile.active ||
    state.drone.deployed || state.rcxd.deployed;
  React.useEffect(() => {
    if (!running) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const input = tabletInput(keys.current, pointers.current);
      setState((prev) => stepKillstreakTablet(prev, dt, input));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running]);

  React.useLayoutEffect(() => {
    pointers.current.clear();
  }, [state.tabletOpen, state.activeFeed]);

  React.useEffect(() => {
    const held = keys.current;
    const touches = pointers.current;
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && (e.target.isContentEditable ||
          e.target.matches("textarea,select,input:not([type=range]):not([type=button])"))) return;
      const k = e.key.toLowerCase();
      const arrow = k.startsWith("arrow");
      const current = latest.current;
      if (current.tabletOpen && (arrow || k === " ")) {
        // Capture before Radix sliders or the focused tablet button handle these keys.
        e.preventDefault();
        e.stopPropagation();
      }
      if (arrow) setWalking(true);
      if (arrow || current.tabletOpen) held.add(k);
      if (e.repeat || !current.tabletOpen || e.metaKey || e.ctrlKey || e.altKey) return;
      if (current.activeFeed === "camera") {
        if (k === "z") setState(zoomCamera);
        if (k === "delete") setState(removeCamera);
        if (k === "p") setState(placeCameraNearPlayer);
        if (k === "q" || k === "e") setState((s) => cycleCamera(s, k === "q" ? -1 : 1));
      }
      if (current.activeFeed === "rcxd" && k === "f") setState(detonateRcxd);
    };
    const up = (e: KeyboardEvent) => {
      held.delete(e.key.toLowerCase());
      setWalking([...held].some((k) => k.startsWith("arrow")));
    };
    const clear = () => {
      held.clear();
      touches.clear();
      setWalking(false);
    };
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up, true);
      window.removeEventListener("blur", clear);
    };
  }, []);

  function holdControl(...buttons: string[]) {
    const release = (e: React.PointerEvent) => { pointers.current.delete(e.pointerId); };
    return {
      className: "touch-none",
      disabled: !state.tabletOpen,
      onPointerDown: (e: React.PointerEvent) => {
        if (e.button === 0) pointers.current.set(e.pointerId, buttons);
      },
      onPointerUp: release,
      onPointerLeave: release,
      onPointerCancel: release,
      onLostPointerCapture: release,
    };
  }

  function detonateRcxd(s: KillstreakTabletState) {
    return triggerBlast(s, "rcxd", { x: s.rcxd.x, y: 0, z: s.rcxd.z }).state;
  }

  function demoBiggestBlast() {
    setState((prev) => {
      const fresh = { ...prev, targets: defaultTargets() };
      return triggerBlast(fresh, "missile", { x: 0, y: 0, z: -1.2 }).state;
    });
  }

  function downloadJson() {
    const spec = exportKillstreakModJson(state);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(spec, null, 2)], { type: "application/json" }));
    link.download = "killstreak-tablet-rules.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  if (typeof document === "undefined") return null;
  const missileInFlight = state.tabletOpen && state.activeFeed === "missile" && state.missile.active;

  return createPortal(
    <aside
      aria-label="Killstreak Tablet lab"
      style={pos}
      className="fixed z-[160] grid max-h-[calc(100dvh-5rem)] w-[min(27rem,calc(100vw-2rem))] gap-2.5 overflow-auto rounded-xl border border-border bg-panel p-3 text-plain text-fg shadow-2xl"
    >
      <header className="flex items-center gap-1.5">
        <div
          className="flex flex-1 cursor-grab touch-none items-center gap-2 select-none active:cursor-grabbing"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX - pos.left, y: e.clientY - pos.top };
          }}
          onLostPointerCapture={() => { drag.current = null; }}
          onPointerMove={(e) => {
            if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const box = e.currentTarget.closest("aside")!.getBoundingClientRect();
            setPos({
              left: Math.max(0, Math.min(innerWidth - box.width, e.clientX - drag.current.x)),
              top: Math.max(0, Math.min(innerHeight - box.height, e.clientY - drag.current.y)),
            });
          }}
        >
          <GripHorizontal size={15} />
          <strong className="text-large">Killstreak Tablet &amp; Strikes</strong>
        </div>
        <Button
          size="iconXs"
          variant="ghost"
          aria-label="Reset targets and restock"
          title="Restock charges & respawn squad"
          onClick={() => setState({ ...createKillstreakTabletState(), destruction: state.destruction, laserTarget: state.laserTarget })}
        >
          <RotateCcw />
        </Button>
        {onClose && <Button size="iconXs" variant="ghost" aria-label="Close Killstreak Tablet lab" onClick={onClose}><X /></Button>}
      </header>

      {/* Live POV / Blast Viewport */}
      <TabletViewport state={state} onAim={(x, z) => setState((s) => setLaserTarget(s, x, z))} />
      {!state.tabletOpen && state.destruction.guidance === "laser_pinpoint" && (
        <span>Tap the map before launch · Laser target X {state.laserTarget.x.toFixed(1)}, Z {state.laserTarget.z.toFixed(1)}</span>
      )}

      {/* Status notice + One Unified Tablet Button */}
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          size="sm"
          variant={missileInFlight ? "default" : "primary"}
          className="flex-1"
          onClick={() => setState((s) => (s.tabletOpen ? closeOrCancelTablet(s) : tapTabletButton(s)))}
        >
          <Tablet size={14} />
          {state.tabletOpen
            ? missileInFlight
              ? "Cancel Missile (LOSES STREAK)"
              : "Close Tablet (Look Up)"
            : `Open Tablet · ${FEEDS.find((f) => f.value === state.activeFeed)?.label}`}
        </Button>
        <Button size="sm" variant="subtle" disabled={missileInFlight} onClick={demoBiggestBlast} title="Trigger full cinematic Guided Missile impact right now">
          <Flame size={14} /> Blast Demo
        </Button>
      </div>

      {/* Feed Switcher (all tapped via the same Tablet) */}
      <div className="flex items-center justify-between gap-2">
        <Segmented
          size="xs"
          aria-label="Tablet feed"
          value={state.activeFeed}
          onChange={(v) => setState((s) => tapTabletButton(s, v as FeedMode))}
          options={FEEDS.map((f) => ({
            value: f.value,
            label:
              f.value === "missile" ? `Missile (${state.charges.missile})`
              : f.value === "drone" ? `Drone (${state.drone.deployed ? "ON" : state.charges.drone})`
              : f.value === "rcxd" ? `RC-XD (${state.rcxd.deployed ? "ON" : state.charges.rcxd})`
              : `Cams (${state.cameras.length})`,
          }))}
        />
      </div>

      {/* Active Feed Quick Controls */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border bg-elevated/40 p-2">
        {state.activeFeed === "missile" && (
          <>
            {!state.missile.laserTarget && state.missile.active && (
              <>
                <Button size="xs" {...holdControl("a")}>Steer L</Button>
                <Button size="xs" {...holdControl("d")}>Steer R</Button>
                <Button size="xs" {...holdControl("w")}>Pitch Fwd</Button>
                <Button size="xs" {...holdControl("s")}>Pitch Back</Button>
              </>
            )}
            <Button size="xs" variant="primary" {...holdControl("shift")}>
              <Zap size={12} /> Boost Dive
            </Button>
          </>
        )}
        {state.activeFeed === "drone" && (
          <>
            <Button size="xs" {...holdControl(" ")}>Climb</Button>
            <Button size="xs" {...holdControl("c")}>Descend</Button>
            <Button size="xs" {...holdControl("q")}>Turn L</Button>
            <Button size="xs" {...holdControl("e")}>Turn R</Button>
            <Button size="xs" onClick={() => setState((s) => pingTargetsFromDrone(s))}><Radar size={12} /> Ping Targets</Button>
            <Button size="xs" onClick={() => setState((s) => ({ ...s, drone: { ...s.drone, thermal: !s.drone.thermal } }))}>
              Thermal: {state.drone.thermal ? "ON" : "OFF"}
            </Button>
            <Button
              size="xs"
              onClick={() => setState((s) => ({ ...s, drone: { ...s.drone, zoom: s.drone.zoom === 1 ? 2 : s.drone.zoom === 2 ? 4 : 1 } }))}
            >
              Zoom {state.drone.zoom}×
            </Button>
          </>
        )}
        {state.activeFeed === "rcxd" && (
          <>
            <Button size="xs" {...holdControl("a")}>Steer L</Button>
            <Button size="xs" {...holdControl("d")}>Steer R</Button>
            <Button size="xs" {...holdControl("w")}>Drive</Button>
            <Button size="xs" {...holdControl("w", "shift")}><Car size={12} /> Drive + Boost</Button>
            <Button size="xs" {...holdControl(" ")}>Hop</Button>
            <Button
              size="xs"
              variant="primary"
              disabled={!state.rcxd.deployed}
              onClick={() => setState(detonateRcxd)}
            >
              <Bomb size={12} /> Detonate RC-XD
            </Button>
          </>
        )}
        {state.activeFeed === "camera" && (
          <>
            <Button size="xs" onClick={() => setState((s) => cycleCamera(s, -1))}>Prev Cam</Button>
            <Button size="xs" onClick={() => setState((s) => cycleCamera(s, 1))}><Camera size={12} /> Next Cam</Button>
            <Button size="xs" {...holdControl("a")}>Pan L</Button>
            <Button size="xs" {...holdControl("d")}>Pan R</Button>
            <Button size="xs" disabled={!state.cameras.length} onClick={() => setState(zoomCamera)}>
              Zoom {state.cameras[state.activeCameraIndex]?.zoom ?? 1}×
            </Button>
            <Button size="xs" disabled={!state.cameras.length} onClick={() => setState(removeCamera)}>Remove Camera</Button>
          </>
        )}
        {(state.activeFeed === "camera" || !state.cameras.length) && (
          <Button size="xs" variant="subtle" onClick={() => setState(placeCameraNearPlayer)}>
            <Plus size={12} /> Place Cam
          </Button>
        )}
        {state.tabletOpen && <span className="w-full text-small text-fg-muted">
          Arrows move player · {state.activeFeed === "drone" ? "WASD fly · Space climb · C/Ctrl descend · Q/E turn"
            : state.activeFeed === "camera" ? "WASD pan/tilt · Q/E cycle · Z zoom · P place · Del remove"
            : state.activeFeed === "rcxd" ? "WASD drive · Shift boost · Space hop · F detonate"
            : state.missile.laserTarget ? "Laser locked · Shift boost" : "WASD steer · Shift boost"}
        </span>}
      </div>

      {/* Customizable Destruction & Strike Guidance */}
      <div className="grid gap-2 border-t border-border pt-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-fg-muted">{state.destruction.preset === "custom" ? "Custom" : "Destruction Preset"}</span>
          <Segmented
            size="xs"
            aria-label="Destruction preset"
            value={state.destruction.preset}
            onChange={(v) => setState((s) => applyDestructionPreset(s, v as DestructionPreset))}
            options={PRESETS}
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-fg-muted">{missileInFlight ? "Next Strike" : "Strike Guidance"}</span>
          <Segmented
            size="xs"
            aria-label="Strike guidance"
            value={state.destruction.guidance}
            onChange={(v) => setState((s) => ({ ...s, destruction: { ...s.destruction, guidance: v as StrikeGuidance } }))}
            options={[
              { value: "guided", label: "Guided Missile" },
              { value: "laser_pinpoint", label: "Laser Pinpoint" },
            ]}
          />
        </div>
        <div className="grid grid-cols-[7.5rem_1fr_3rem] items-center gap-2">
          <span className="text-fg-muted">Block Destruction</span>
          <Slider
            aria-label="Block Destruction"
            min={0}
            max={100}
            step={1}
            value={[Math.round(state.destruction.blockDestruction * 100)]}
            onValueChange={([v]) => setState((s) => ({
              ...s,
              destruction: { ...s.destruction, preset: "custom", blockDestruction: (v ?? 0) / 100 },
            }))}
          />
          <span className="text-right tabular-nums">{Math.round(state.destruction.blockDestruction * 100)}%</span>
        </div>
        <div className="grid grid-cols-[7.5rem_1fr_3rem] items-center gap-2">
          <span className="text-fg-muted">Lethal Kill Radius</span>
          <Slider
            aria-label="Lethal Kill Radius"
            min={6}
            max={24}
            step={1}
            value={[state.destruction.killRadius]}
            onValueChange={([v]) => setState((s) => ({
              ...s,
              destruction: { ...s.destruction, preset: "custom", killRadius: v ?? 11 },
            }))}
          />
          <span className="text-right tabular-nums">{state.destruction.killRadius}m</span>
        </div>
        <div className="grid grid-cols-[7.5rem_1fr_3rem] items-center gap-2">
          <span className="text-fg-muted">Blast Visual Scale</span>
          <Slider
            aria-label="Blast Visual Scale"
            min={0.6}
            max={2.0}
            step={0.05}
            value={[state.destruction.visualScale]}
            onValueChange={([v]) => setState((s) => ({
              ...s,
              destruction: { ...s.destruction, preset: "custom", visualScale: v ?? 1.2 },
            }))}
          />
          <span className="text-right tabular-nums">{state.destruction.visualScale.toFixed(2)}×</span>
        </div>
      </div>

      {/* Footer status & Mod JSON Export */}
      <footer className="flex items-center justify-between gap-2 border-t border-border pt-2">
        <span className="min-w-0 flex-1 truncate text-fg-muted" title={state.lastNotice}>
          <Crosshair size={11} className="mr-1 inline" />{state.lastNotice}
        </span>
        <Button size="xs" variant="subtle" onClick={downloadJson}>
          <Download size={12} /> Mod JSON
        </Button>
      </footer>
    </aside>,
    document.body,
  );
}
