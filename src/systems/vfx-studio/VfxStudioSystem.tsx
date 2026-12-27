"use client";
import * as React from "react";
import { Code2, Flame, Layers, Play, Pause, Sparkles, Zap } from "lucide-react";
import type { SystemMountProps } from "../types";
import {
  acesToneMap,
  DEFAULT_VFX_PARAMS,
  nextRand,
  limitEffects,
  spawnBurst,
  stepVfxWorld,
  VFX_PASSES,
  VFX_PRESETS,
  type VfxParams,
  type VfxParticle,
  type VfxPresetId,
  type VfxShockwave,
} from "./pipeline";

export function VfxStudioSystem(_props: SystemMountProps) {
  const [params, setParams] = React.useState<VfxParams>(DEFAULT_VFX_PARAMS);
  const [running, setRunning] = React.useState(true);
  const [particleCount, setParticleCount] = React.useState(0);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  const simRef = React.useRef<{
    params: VfxParams;
    running: boolean;
    particles: VfxParticle[];
    waves: VfxShockwave[];
    seed: { v: number };
    emitCarry: number;
    time: number;
  }>({
    params: DEFAULT_VFX_PARAMS,
    running: true,
    particles: [],
    waves: [],
    seed: { v: 1337 },
    emitCarry: 0,
    time: 0,
  });

  simRef.current.params = params;
  simRef.current.running = running;

  const triggerBlast = React.useCallback((nx = 0.5, ny = 0.5) => {
    const c = canvasRef.current;
    const w = c?.width || 800;
    const h = c?.height || 460;
    const cx = nx * w;
    const cy = ny * h;
    simRef.current.particles.push(...spawnBurst(cx, cy, 55, simRef.current.seed, 1.15));
    simRef.current.waves.push({ x: cx, y: cy, radius: 10, maxRadius: Math.min(w, h) * 0.62, strength: 1 });
    limitEffects(simRef.current.particles, simRef.current.waves);
  }, []);

  React.useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastMs = performance.now();
    let countTick = 0;

    // Seed initial blast so the studio comes alive immediately
    if (!simRef.current.particles.length) triggerBlast(0.5, 0.5);

    const draw = (nowMs: number) => {
      rafId = requestAnimationFrame(draw);
      const dt = Math.min(0.05, (nowMs - lastMs) / 1000);
      lastMs = nowMs;

      const s = simRef.current;
      const p = s.params;
      const preset = VFX_PRESETS[p.preset];
      const W = c.width;
      const H = c.height;
      const cx = W * 0.5;
      const cy = p.preset === "ember-haze" ? H * 0.72 : H * 0.5;

      if (s.running) {
        s.time += dt * p.timeScale;
        s.emitCarry += p.particleRate * dt * p.timeScale;
        const toSpawn = Math.min(18, Math.floor(s.emitCarry));
        s.emitCarry -= toSpawn;
        if (toSpawn > 0) {
          s.particles.push(...spawnBurst(cx + (nextRand(s.seed) - 0.5) * 28, cy + (nextRand(s.seed) - 0.5) * 28, toSpawn, s.seed, p.preset === "ember-haze" ? 0.5 : 0.75));
        }
        limitEffects(s.particles, s.waves);
        const stepped = stepVfxWorld(s.particles, s.waves, dt, p, s.time);
        s.particles = stepped.particles;
        s.waves = stepped.waves;
      }

      countTick++;
      if (countTick % 12 === 0) setParticleCount(s.particles.length);

      // Clear background
      ctx.globalCompositeOperation = "source-over";
      ctx.filter = "none";
      ctx.fillStyle = p.pass === "base" ? "#050507" : "#070b14";
      ctx.fillRect(0, 0, W, H);

      // Draw distorted reference grid in Distortion / Composite passes so UV refraction is unmistakably visible!
      if (p.pass === "distortion" || p.pass === "composite" || p.pass === "bloom") {
        ctx.strokeStyle = p.pass === "distortion" ? "rgba(56, 189, 248, 0.42)" : "rgba(148, 163, 184, 0.14)";
        ctx.lineWidth = 1;
        const step = 32;
        const warpPoint = (gx: number, gy: number): [number, number] => {
          let ox = 0;
          let oy = 0;
          for (const w of s.waves) {
            const dx = gx - w.x;
            const dy = gy - w.y;
            const d = Math.hypot(dx, dy) || 1;
            const ring = Math.exp(-(((d - w.radius) / 26) ** 2)) * w.strength * p.warpStrength * 34;
            ox += (dx / d) * ring;
            oy += (dy / d) * ring;
          }
          if (p.preset === "ember-haze" || p.pass === "distortion") {
            const distC = Math.hypot(gx - cx, gy - cy);
            const heat = Math.exp(-((distC / 140) ** 2)) * p.warpStrength * 12;
            ox += Math.sin(gy * 0.06 - s.time * 8) * heat;
          }
          return [gx + ox, gy + oy];
        };

        for (let x = 0; x <= W; x += step) {
          ctx.beginPath();
          for (let y = 0; y <= H; y += 16) {
            const [wx, wy] = warpPoint(x, y);
            if (y === 0) ctx.moveTo(wx, wy);
            else ctx.lineTo(wx, wy);
          }
          ctx.stroke();
        }
        for (let y = 0; y <= H; y += step) {
          ctx.beginPath();
          for (let x = 0; x <= W; x += 16) {
            const [wx, wy] = warpPoint(x, y);
            if (x === 0) ctx.moveTo(wx, wy);
            else ctx.lineTo(wx, wy);
          }
          ctx.stroke();
        }
      }

      const [cHot, cMid, cCool] = preset.palette;
      const drawCoreAndParticles = (mode: "mask" | "hdr" | "bloom-only", xShift = 0, tint?: string) => {
        ctx.save();
        ctx.translate(xShift, 0);
        const coreR = 56 + 10 * Math.sin(s.time * 4.5);

        if (mode === "mask") {
          const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, coreR);
          grad.addColorStop(0, "rgba(255,255,255,1)");
          grad.addColorStop(0.5, "rgba(180,180,180,0.45)");
          grad.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.globalCompositeOperation = "lighter";
          const intensity = acesToneMap(p.emission * (mode === "bloom-only" ? 0.85 : 1));
          const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, coreR * (mode === "bloom-only" ? 1.55 : 1.15));
          grad.addColorStop(0, tint ?? cHot);
          grad.addColorStop(0.35, tint ?? cMid);
          grad.addColorStop(0.75, tint ?? cCool);
          grad.addColorStop(1, "rgba(0,0,0,0)");
          ctx.globalAlpha = Math.min(1, intensity);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cx, cy, coreR * (mode === "bloom-only" ? 1.55 : 1.15), 0, Math.PI * 2);
          ctx.fill();
        }

        // Particles
        for (const pt of s.particles) {
          const r = pt.size * (0.4 + pt.heat * 0.9);
          ctx.globalAlpha = pt.heat * (mode === "bloom-only" ? 0.55 : 0.92);
          ctx.fillStyle =
            mode === "mask"
              ? "#ffffff"
              : tint
                ? tint
                : pt.heat > 0.65
                  ? cHot
                  : pt.heat > 0.3
                    ? cMid
                    : cCool;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Shockwaves
        for (const w of s.waves) {
          ctx.globalAlpha = w.strength * (mode === "mask" ? 0.95 : 0.85);
          ctx.strokeStyle = mode === "mask" ? "#ffffff" : tint ?? cMid;
          ctx.lineWidth = mode === "bloom-only" ? 8 : 3;
          ctx.beginPath();
          ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Preset-specific procedural accent (Arc lightning / Hologram scanlines)
        if (p.preset === "arc-beam" && mode !== "bloom-only") {
          ctx.strokeStyle = mode === "mask" ? "#ffffff" : tint ?? cHot;
          ctx.lineWidth = 2;
          ctx.globalAlpha = 0.85;
          for (let k = 0; k < 4; k++) {
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            const ang = s.time * 2.2 + (k * Math.PI) / 2;
            for (let seg = 1; seg <= 6; seg++) {
              const dist = seg * 26;
              const j = Math.sin(s.time * 22 + seg * 3.1 + k) * 14 * p.turbulence;
              ctx.lineTo(cx + Math.cos(ang) * dist - Math.sin(ang) * j, cy + Math.sin(ang) * dist + Math.cos(ang) * j);
            }
            ctx.stroke();
          }
        }
        ctx.restore();
      };

      if (p.pass === "base") {
        drawCoreAndParticles("mask");
      } else if (p.pass === "emission") {
        drawCoreAndParticles("hdr");
      } else if (p.pass === "distortion") {
        // Show only warp vectors & shockwave ring outline
        for (const w of s.waves) {
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      } else if (p.pass === "bloom") {
        ctx.filter = `blur(${Math.round(p.bloomRadius * 0.65)}px)`;
        drawCoreAndParticles("bloom-only", -p.chromaticSplit * 0.6, "rgba(244,63,94,0.85)");
        drawCoreAndParticles("bloom-only", p.chromaticSplit * 0.6, "rgba(56,189,248,0.85)");
        ctx.filter = "none";
      } else {
        // Full Pass 5 Composite: Bloom + Chromatic Split + Crisp HDR Core
        if (p.bloomRadius > 1) {
          ctx.filter = `blur(${Math.round(p.bloomRadius * 0.6)}px)`;
          drawCoreAndParticles("bloom-only");
          ctx.filter = "none";
        }
        if (p.chromaticSplit > 0.5) {
          drawCoreAndParticles("hdr", -p.chromaticSplit * 0.45, "rgba(244, 63, 94, 0.35)");
          drawCoreAndParticles("hdr", p.chromaticSplit * 0.45, "rgba(56, 189, 248, 0.35)");
        }
        drawCoreAndParticles("hdr");

        if (p.preset === "holo-glitch") {
          ctx.fillStyle = "rgba(52, 211, 153, 0.06)";
          for (let y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 2);
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.filter = "none";
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [triggerBlast]);

  const activeLesson = VFX_PASSES.find((x) => x.id === params.pass) ?? VFX_PASSES[4]!;

  const selectPreset = (id: VfxPresetId) => {
    const def = VFX_PRESETS[id].defaults;
    setParams((prev) => ({ ...prev, preset: id, ...def }));
    triggerBlast(0.5, id === "ember-haze" ? 0.72 : 0.5);
  };

  return (
    <div data-vfx-studio="" className="mx-auto flex max-w-7xl flex-col gap-4 p-4">
      {/* Top Bar: Presets & Pass Stepper */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/90 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(VFX_PRESETS) as VfxPresetId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => selectPreset(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                params.preset === id
                  ? "border-pink-400/70 bg-pink-500/20 text-pink-100"
                  : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600"
              }`}
            >
              <Flame className="size-3.5" />
              {VFX_PRESETS[id].label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => triggerBlast(0.5, 0.5)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-pink-500 px-3 py-1.5 font-bold text-slate-950 hover:bg-pink-400"
          >
            <Zap className="size-3.5" />
            Trigger Shockwave
          </button>
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-200 hover:bg-slate-800"
          >
            {running ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
            {running ? "Pause" : "Play"}
          </button>
        </div>
      </div>

      {/* Pass-by-Pass Learning Pipeline Bar */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
        {VFX_PASSES.map((pass) => {
          const active = params.pass === pass.id;
          return (
            <button
              key={pass.id}
              type="button"
              data-vfx-pass={pass.id}
              onClick={() => setParams((prev) => ({ ...prev, pass: pass.id }))}
              className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                active
                  ? "border-pink-400 bg-pink-500/20 text-white shadow"
                  : "border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200"
              }`}
            >
              <div className="font-mono text-[10px] text-pink-300">PASS {pass.step}</div>
              <div className="font-semibold">{pass.shortLabel}</div>
            </button>
          );
        })}
      </div>

      {/* Main Stage + Learning Inspector */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-7">
          <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-[#070b14]">
            <canvas
              ref={canvasRef}
              width={820}
              height={450}
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                triggerBlast((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
              }}
              className="h-[430px] w-full cursor-crosshair"
            />
            <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-pink-400/35 bg-slate-950/85 px-2.5 py-1.5 text-[11px] text-slate-200 backdrop-blur">
              <div className="font-bold text-pink-200">{activeLesson.label}</div>
              <div className="text-[10px] text-slate-400">
                Click anywhere in viewport to fire a shockwave burst · Active particles: {particleCount}
              </div>
            </div>
          </div>

          {/* Learning Card: What This Pass Teaches + GLSL Shader */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-slate-900/90 p-3.5 text-xs md:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-pink-200">
                <Layers className="size-4" />
                How This Pass Works
              </div>
              <p className="text-slate-200">
                <strong>What you see:</strong> {activeLesson.whatYouSee}
              </p>
              <p className="text-slate-400">
                <strong>Why VFX engines separate it:</strong> {activeLesson.whyEnginesDoThis}
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-sky-300">
                <Code2 className="size-4" />
                Live GLSL Fragment Concept
              </div>
              <pre className="overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-2.5 font-mono text-[11px] leading-relaxed text-emerald-300">
                {activeLesson.glslSnippet}
              </pre>
            </div>
          </div>
        </div>

        {/* Right: Uniform & Emitter Sliders */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/90 p-4 text-xs lg:col-span-5">
          <div className="flex items-center gap-2 font-bold text-white">
            <Sparkles className="size-4 text-pink-400" />
            Live Shader Uniforms &amp; Emitter Controls
          </div>

          {(
            [
              { key: "emission", label: "HDR Emission Intensity", min: 0.2, max: 3.0, step: 0.05, unit: "×" },
              { key: "bloomRadius", label: "Bloom Glow Radius", min: 0, max: 40, step: 1, unit: " px" },
              { key: "warpStrength", label: "Shockwave UV Warp", min: 0, max: 1, step: 0.02, unit: "" },
              { key: "chromaticSplit", label: "Chromatic RGB Split", min: 0, max: 14, step: 0.5, unit: " px" },
              { key: "turbulence", label: "Curl Turbulence", min: 0, max: 2, step: 0.05, unit: "" },
              { key: "particleRate", label: "Particle Emission Rate", min: 10, max: 220, step: 5, unit: "/s" },
              { key: "timeScale", label: "Slow-Motion Time Scale", min: 0.1, max: 2.0, step: 0.05, unit: "×" },
            ] as const
          ).map((ctrl) => (
            <label key={ctrl.key} className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-300">{ctrl.label}</span>
                <span className="font-mono text-pink-300">
                  {Number(params[ctrl.key]).toFixed(ctrl.step < 1 ? 2 : 0)}
                  {ctrl.unit}
                </span>
              </div>
              <input
                type="range"
                min={ctrl.min}
                max={ctrl.max}
                step={ctrl.step}
                value={params[ctrl.key]}
                onChange={(e) => setParams((prev) => ({ ...prev, [ctrl.key]: Number(e.target.value) }))}
                className="w-full accent-pink-400"
              />
            </label>
          ))}

          <div className="mt-auto rounded-lg border border-slate-800 bg-slate-950/75 p-3 text-[11px] text-slate-400">
            <strong className="text-slate-200">Quick Learning Tip:</strong> Click through Passes 1 → 5 while watching a slow-motion (`0.3×`) shockwave. Notice how Pass 1 is pure white geometry, Pass 3 bends the grid, and Pass 5 brings bloom + ACES tone-mapping together cleanly!
          </div>
        </div>
      </div>
    </div>
  );
}
