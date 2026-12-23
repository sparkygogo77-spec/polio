"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { GripHorizontal, Play, RotateCcw, SkipForward, X } from "lucide-react";
import { PerspectiveCamera, Vector3 } from "three";
import { Button, Segmented, Slider } from "@/core/ui";
import type { PlayKit } from "./kit";
import {
  KillCam, deathPose, killCamFields, killCamSettings,
  type Actor, type Death, type DeathPose, type KillCamSettings, type KillCamView, type Point,
} from "./killCam";

const victim: Actor = { id: "player", x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
const zones = { Head: 1.66, Chest: 1.28, Legs: .57 };
type Zone = keyof typeof zones;
type ActiveView = Exclude<KillCamView, { phase: "live" }>;

// A short offline recording. The shooter steps out of cover, corrects aim
// and fires twice. Both camera views use the same recorded world coordinates.
function scenario(zone: Zone, time = 6): Death {
  const t = time - 6;
  const x = 1.4 + Math.sin(t * 1.1) * .9 + Math.min(0, t) * .48;
  const z = -5.8 + Math.min(0, t) * .4;
  const aim = Math.min(1, Math.abs(t)) * .08 * Math.sin(2 * t);
  const killer = { ...victim, id: "rival", name: "Rook", x, z,
    yaw: Math.atan2(x, z) + aim,
    pitch: Math.atan2(zones[zone] - 1.62, Math.hypot(x,z)) + aim * .4 + Math.max(0,t) * .26 };
  return { time: 6, killer, victim, zone, weapon: "M1911" };
}

function preview(zone: Zone, settings: KillCamSettings) {
  const cam = new KillCam();
  for (let tick = 0; tick <= 157; tick++) {
    const time = tick / 25, { killer, weapon } = scenario(zone, time);
    cam.record(time, [victim, killer], tick === 128 || tick === 150
      ? [{ actor: killer.id, time, kind: "fire", weapon }] : []);
  }
  return { cam, first: cam.die(scenario(zone), settings) };
}

const vec = (p: Point) => new Vector3(p.x, p.y, p.z);
// Project small rigid boxes onto the lab's SVG. No second WebGL context, RAF
// loop or cloned world is needed while the main sandbox is running.
function Stage({ view, zone, flash, hit }: { view: ActiveView; zone: Zone; flash: boolean; hit: boolean }) {
  const replay = view.phase === "killcam";
  const camera = new PerspectiveCamera(replay ? 41 : 60, 16/9, .05, 40);
  camera.position.copy(view.camera.position);
  camera.lookAt(vec(view.camera.target));
  camera.updateMatrixWorld();
  const project = (p: Vector3) => {
    const q = p.clone().project(camera);
    return [320 * (1 + q.x), 180 * (1 - q.y)].join(",");
  };
  const polygons: { points: string; depth: number; fill: string }[] = [];
  function block(a: Point, b: Point, width: number, depth: number, color: string, yaw = 0) {
    const p = vec(a), q = vec(b), axis = q.clone().sub(p).normalize();
    const normal = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const across = axis.clone().cross(normal);
    if (across.lengthSq() < .01) across.set(Math.cos(yaw), 0, -Math.sin(yaw));
    across.normalize().multiplyScalar(width / 2);
    const front = across.clone().cross(axis).normalize().multiplyScalar(depth / 2);
    const corners = [p, q].flatMap(center => [[1,1],[-1,1],[-1,-1],[1,-1]].map(([x,z]) =>
      center.clone().addScaledVector(across,x!).addScaledVector(front,z!)));
    for (const face of [[0,1,2,3],[7,6,5,4],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]]) {
      const pts = face.map(i => corners[i]!);
      const n = pts[1]!.clone().sub(pts[0]!).cross(pts[2]!.clone().sub(pts[0]!)).normalize();
      if (n.dot(camera.position.clone().sub(pts[0]!)) <= 0) continue;
      const shade = Math.round(76 + 18*n.y - 13*n.x);
      polygons.push({ points: pts.map(project).join(" "), depth: pts[0]!.clone().lerp(pts[2]!, .5).distanceTo(camera.position),
        fill: "color-mix(in oklch, var(--" + color + ") " + Math.min(100,shade) + "%, var(--bg))" });
    }
  }
  function figure(body: DeathPose, color: string) {
    const { hip, chest, skull, yaw } = body;
    block(hip, chest, .39, .28, color, yaw);
    const crown = vec(skull).sub(vec(chest)).normalize().multiplyScalar(.14);
    block(vec(skull).sub(crown), vec(skull).add(crown), .28, .28, "fg", yaw);
    for (const l of [body.left,body.right]) {
      block(l.thigh, l.kneecap, .17, .19, "fg-muted", yaw);
      block(l.kneecap, l.ankle, .155, .18, "fg-faint", yaw);
      block(l.shoulder, l.joint, .14, .15, color, yaw);
      block(l.joint, l.hand, .13, .14, "fg-muted", yaw);
    }
  }
  const death = scenario(zone);
  const body = view.body ?? deathPose(death, 0);
  figure(body, "accent");
  if (!replay) {
    const rival = deathPose({ ...death, victim: death.killer, killer: victim }, 0);
    figure(rival, "down");
    block(rival.chest, vec(rival.chest).add(new Vector3(-.13,.02,.63)), .14, .13, "fg", 1.57);
  }
  const sign = replay ? 1 : -1, start = replay ? -4 : 1;
  const lines = [];
  for (let i = -12; i <= 12; i++) {
    const z = start + sign * (i + 12);
    lines.push("M" + project(new Vector3(i,0,start)) + "L" + project(new Vector3(i,0,start+24*sign)),
      "M" + project(new Vector3(-14,0,z)) + "L" + project(new Vector3(14,0,z)));
  }
  for (const side of [-1,1]) for (const z of [-2, 2, 6]) {
    const x = side * 3.4;
    block({ x, y: 0, z }, { x, y: 1.1, z }, 1.6, 1.6, "border-strong");
  }
  return (
    <svg viewBox="0 0 640 360" className="w-full bg-bg" role="img"
      aria-label={replay ? "Killer perspective" : "Third-person view toward shooter"}>
      <path d={lines.join("")} stroke="var(--border)" strokeWidth="1.4" fill="none" />
      <polygon fill="var(--accent-soft)" points={Array.from({ length: 32 }, (_,i) =>
        project(new Vector3(body.hip.x + .58*Math.sin(i*Math.PI/16), 0,
          body.hip.z + (.4 + .56*Math.abs(Math.sin(body.tilt)))*Math.cos(i*Math.PI/16)))).join(" ")} />
      {polygons.sort((a,b) => b.depth-a.depth).map((p,i) =>
        <polygon key={i} points={p.points} fill={p.fill} stroke="var(--bg)" strokeWidth=".65" />)}
      {replay && <>
        <g transform={flash ? "translate(0 -9)" : undefined} stroke="var(--fg-faint)" strokeWidth="2">
          <path d="M387 280L435 246L470 253L595 360H420Z" fill="var(--elevated)" />
          <path d="M387 280L406 247L435 246L495 322L437 326Z" fill="var(--border-strong)" />
          <path d="M437 326L495 322V360H437Z" fill="var(--panel)" />
          {flash && <path d="M405 245L359 204L394 216L403 191L418 236Z" className="fill-accent" />}
        </g>
        <path d="M304 180h10m12 0h10m-16-16v10m0 12v10" stroke="var(--fg)" strokeWidth="2" />
        {hit && <path d="M303 163l11 11m12 12l11 11m0-34l-11 11m-12 12l-11 11" stroke="var(--down)" strokeWidth="4" />}
      </>}
    </svg>
  );
}

export function KillCamHud({ view, onSkip }: { view: KillCamView; onSkip: () => void }) {
  if (view.phase === "live") return null;
  const { hud } = view;
  return <div className="grid gap-2">
    <div className="h-0.5 overflow-hidden bg-border">
      <div className="h-full bg-accent" style={{ width: view.progress * 100 + "%" }} />
    </div>
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1">
        <div className="font-semibold" aria-live="polite">
          {view.phase === "death_3p" ? "Death view" : "Kill Cam"}
          <span className="ml-2 text-plain font-normal text-fg-muted tabular-nums">
            {view.phase === "death_3p" ? view.body.state : view.speed.toFixed(2) + "×"}
          </span>
        </div>
        <div className="truncate text-plain text-fg-muted">
          <span className="streamer-hidden">{hud.killer}</span> · {hud.weapon} · {hud.distance.toFixed(1)} m · {hud.zone}
        </div>
      </div>
      <Button size="xs" onClick={onSkip}><SkipForward /> Skip</Button>
    </div>
  </div>;
}

export function KillCamPanel({ kit, onClose, onSettingsChange }: {
  kit?: PlayKit | null; onClose?: () => void; onSettingsChange?: (settings: KillCamSettings) => void;
}) {
  const [settings, setSettings] = useState(() => killCamSettings());
  const [zone, setZone] = useState<Zone>("Chest");
  const [pos, setPos] = useState({ left: 16, top: 72 });
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [view, setView] = useState<KillCamView>({ phase: "live" });
  const request = useRef(0);
  const fireAt = useRef(-Infinity), hitAt = useRef(-Infinity);
  const live = view.phase === "live";
  const [sandbox, setSandbox] = useState<KillCamView>({ phase: "live" });
  const playing = sandbox.phase !== "live";
  useEffect(() => {
    if (!playing || !kit) return;
    let raf = 0;
    function follow() {
      const next = kit!.liveKillView;
      setSandbox(next);
      if (next.phase !== "live") raf = requestAnimationFrame(follow);
    }
    raf = requestAnimationFrame(follow);
    return () => { cancelAnimationFrame(raf); kit.skipLiveKillCam(); };
  }, [kit, playing]);
  useEffect(() => () => cancelAnimationFrame(request.current), []);
  function simulate() {
    const { cam, first } = preview(zone, settings);
    setView(first);
    fireAt.current = hitAt.current = -Infinity;
    let previous = performance.now();
    function tick(now: number) {
      const next = cam.step((now - previous) / 1000);
      previous = now;
      if (next.phase === "killcam") for (const e of next.events) {
        if (e.kind === "fire") fireAt.current = e.time;
        if (e.kind === "hit") hitAt.current = e.time;
      }
      setView(next);
      if (next.phase !== "live") request.current = requestAnimationFrame(tick);
    }
    request.current = requestAnimationFrame(tick);
  }
  function tune(next: KillCamSettings) {
    setSettings(next);
    onSettingsChange?.(next);
  }
  const idle = live ? new KillCam().die(scenario(zone), settings) : view;
  if (typeof document === "undefined") return null;
  return createPortal(
    <aside aria-label="Kill Cam lab" style={pos}
      className="fixed z-[160] grid max-h-[calc(100dvh-5rem)] w-[min(24rem,calc(100vw-2rem))] gap-3 overflow-auto rounded-lg border border-border bg-panel p-3 text-large text-fg shadow-xl">
      <header className="flex items-center gap-1">
        <div className="flex flex-1 cursor-grab touch-none items-center gap-2 select-none active:cursor-grabbing"
          onPointerDown={e => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX - pos.left, y: e.clientY - pos.top };
          }}
          onLostPointerCapture={() => { drag.current = null; }}
          onPointerMove={e => {
            if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const box = e.currentTarget.closest("aside")!.getBoundingClientRect();
            setPos({ left: Math.max(0, Math.min(innerWidth - box.width, e.clientX - drag.current.x)),
              top: Math.max(0, Math.min(innerHeight - box.height, e.clientY - drag.current.y)) });
          }}>
          <GripHorizontal size={16} /><strong>Kill Cam lab</strong>
        </div>
        <Button size="iconXs" variant="ghost" disabled={!live} aria-label="Reset tuning"
          onClick={() => tune(killCamSettings())}><RotateCcw /></Button>
        {onClose && <Button size="iconXs" variant="ghost" aria-label="Close lab" onClick={onClose}><X /></Button>}
      </header>
      <div className="overflow-hidden rounded-md border border-border">
        {idle.phase !== "live" && <Stage view={idle} zone={zone}
          flash={view.phase === "killcam" && view.frame.time - fireAt.current < .08}
          hit={view.phase === "killcam" && view.frame.time - hitAt.current < .19} />}
      </div>
      {live ? <Button variant="primary" onClick={simulate}><Play />Simulate Death + Kill Cam</Button>
        : <KillCamHud view={view} onSkip={() => {
          cancelAnimationFrame(request.current);
          setView({ phase: "live" });
        }} />}
      {kit && (playing
        ? <KillCamHud view={sandbox} onSkip={() => { kit.skipLiveKillCam(); setSandbox({ phase: "live" }); }} />
        : <Button onClick={() => {
          if (kit.triggerLiveKillCam({ zone }, settings)) setSandbox(kit.liveKillView);
        }}><Play />Live 3D Kill Cam</Button>)}
      <div className="flex items-center justify-between">
        <span className="text-fg-muted">Hit zone</span>
        <Segmented size="xs" aria-label="Hit zone" value={zone} onChange={v => setZone(v as Zone)}
          options={Object.keys(zones).map(value => ({ value, label: value, disabled: !live }))} />
      </div>
      <div className="grid gap-2 border-t border-border pt-2">
        {(Object.keys(killCamFields) as (keyof KillCamSettings)[]).map(key => {
          const f = killCamFields[key];
          return <div key={key} className="grid grid-cols-[6rem_1fr_3rem] items-center gap-2 text-plain">
            <span className="text-fg-muted">{f.label}</span>
            <Slider aria-label={f.label} disabled={!live} min={f.min} max={f.max} step={f.step} value={[settings[key]]}
              onValueChange={v => tune({ ...settings, [key]: v[0]! })} />
            <span className="text-right tabular-nums">{settings[key]}{f.unit}</span>
          </div>;
        })}
      </div>
    </aside>,
    document.body,
  );
}
