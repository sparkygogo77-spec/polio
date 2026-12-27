"use client";
import * as React from "react";
import { AlertTriangle, Gauge, Wind } from "lucide-react";
import type { SystemMountProps } from "../types";
import {
  AERO_PROFILES,
  DEFAULT_AERO_INPUTS,
  generateNacaContour,
  solveAero,
  tunnelVelocityAt,
  type AeroInputs,
  type AeroProfileId,
} from "./solver";

export function AeroSimSystem(_props: SystemMountProps) {
  const [inputs, setInputs] = React.useState<AeroInputs>(DEFAULT_AERO_INPUTS);
  const [showPressure, setShowPressure] = React.useState(true);
  const [showVectors, setShowVectors] = React.useState(true);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  const spec = AERO_PROFILES[inputs.profileId];
  const aero = React.useMemo(() => solveAero(inputs), [inputs]);
  const contour = React.useMemo(() => generateNacaContour(spec, 34), [spec]);

  const liveRef = React.useRef({ inputs, aero, contour, spec, showPressure, showVectors });
  liveRef.current = { inputs, aero, contour, spec, showPressure, showVectors };

  // Precompute CL vs AoA stall curve for SVG polar
  const polarPoints = React.useMemo(() => {
    const pts: { aoa: number; cl: number; cd: number }[] = [];
    for (let a = -16; a <= 26; a += 2) {
      const out = solveAero({ ...inputs, aoaDeg: a });
      pts.push({ aoa: a, cl: out.cl, cd: out.cd });
    }
    return pts;
  }, [inputs.profileId, inputs.speedMs, inputs.aspectRatio, inputs.groundClearanceMm, inputs.airDensityKgM3]);

  React.useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;

    const rakes = 16;
    const dotsPerRake = 26;
    const particles: { x: number; y: number; lane: number }[] = [];
    for (let r = 0; r < rakes; r++) {
      const y0 = -0.58 + (r / (rakes - 1)) * 1.16;
      for (let d = 0; d < dotsPerRake; d++) {
        particles.push({ x: -1.15 + (d / dotsPerRake) * 2.3, y: y0, lane: r });
      }
    }

    let rafId = 0;
    let lastMs = performance.now();
    let timeSec = 0;

    const draw = (nowMs: number) => {
      rafId = requestAnimationFrame(draw);
      const dt = Math.min(0.04, (nowMs - lastMs) / 1000);
      lastMs = nowMs;
      timeSec += dt;

      const { inputs: inp, aero: ao, contour: ctr, spec: sp, showPressure: spOn, showVectors: svOn } = liveRef.current;
      const W = c.width;
      const H = c.height;
      const cx = W * 0.42;
      const cy = sp.category === "automotive" ? H * 0.56 : H * 0.5;
      const chordPx = 270;

      ctx.fillStyle = "#060a13";
      ctx.fillRect(0, 0, W, H);

      // Subtle tunnel grid
      ctx.strokeStyle = "rgba(148,163,184,0.08)";
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

      // Ground asphalt plane in automotive ground-effect mode
      if (sp.category === "automotive") {
        const groundY = Math.min(H - 18, cy + 36 + inp.groundClearanceMm * 0.42);
        ctx.fillStyle = "#111827";
        ctx.fillRect(0, groundY, W, H - groundY);
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, groundY);
        ctx.lineTo(W, groundY);
        ctx.stroke();
      }

      // Draw continuous flowing smoke streamlines across the wind tunnel
      for (let r = 0; r < rakes; r++) {
        let sx = -1.16;
        let sy = -0.58 + (r / (rakes - 1)) * 1.16;
        ctx.beginPath();
        ctx.moveTo(cx + sx * (W * 0.45), cy - sy * (H * 0.65));
        let stalledLine = false;
        for (let step = 0; step < 56; step++) {
          const [u, v] = tunnelVelocityAt(sx, sy, inp, ao, timeSec);
          sx += u * 0.044;
          sy += v * 0.026;
          if (ao.stalled && sx > 0.12 && Math.abs(sy) < 0.24) stalledLine = true;
          ctx.lineTo(cx + sx * (W * 0.45), cy - sy * (H * 0.65));
          if (sx > 1.25 || Math.abs(sy) > 0.95) break;
        }
        ctx.strokeStyle = stalledLine ? "rgba(244, 63, 94, 0.45)" : "rgba(56, 189, 248, 0.28)";
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // Advance and draw bright moving smoke pulses riding the streamlines
      for (const p of particles) {
        const [u, v] = tunnelVelocityAt(p.x, p.y, inp, ao, timeSec);
        const px0 = cx + p.x * (W * 0.45);
        const py0 = cy - p.y * (H * 0.65);
        p.x += u * dt * 0.72;
        p.y += v * dt * 0.42;
        const px1 = cx + p.x * (W * 0.45);
        const py1 = cy - p.y * (H * 0.65);

        if (p.x > 1.2 || Math.abs(p.y) > 0.9) {
          p.x = -1.18;
          p.y = -0.58 + (p.lane / (rakes - 1)) * 1.16;
          continue;
        }

        const speedNorm = Math.max(0, Math.min(1, (u - 0.5) / 1.4));
        ctx.strokeStyle = ao.stalled && p.x > 0.14 && Math.abs(p.y) < 0.25
          ? "rgba(251, 113, 133, 0.9)"
          : speedNorm > 0.55
            ? "rgba(56, 189, 248, 0.9)"
            : "rgba(52, 211, 153, 0.78)";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(px0, py0);
        ctx.lineTo(px1 + (px1 - px0) * 1.4, py1 + (py1 - py0) * 1.4);
        ctx.stroke();
      }

      // Draw rotated airfoil/wing body + Cp Pressure Halo
      const rad = ((sp.inverted ? -inp.aoaDeg : inp.aoaDeg) * Math.PI) / 180;
      const toScreen = (xn: number, yn: number): [number, number] => {
        const lx = (xn - 0.3) * chordPx;
        const ly = -yn * chordPx;
        return [
          cx + lx * Math.cos(rad) - ly * Math.sin(rad),
          cy + lx * Math.sin(rad) + ly * Math.cos(rad),
        ];
      };

      if (spOn) {
        // Low-pressure suction halo & high-pressure stagnation halo
        const drawCpBand = (pts: [number, number][], cps: number[], side: number) => {
          for (let i = 0; i < cps.length; i++) {
            const idx = Math.min(pts.length - 1, Math.floor((i / cps.length) * pts.length));
            const [sx, sy] = toScreen(pts[idx]![0], pts[idx]![1]);
            const cp = cps[i]!;
            const len = Math.min(48, Math.abs(cp) * 24);
            ctx.strokeStyle = cp < 0 ? "rgba(56, 189, 248, 0.8)" : "rgba(251, 146, 60, 0.85)";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx - side * len * Math.sin(rad), sy + side * len * Math.cos(rad));
            ctx.stroke();
          }
        };
        drawCpBand(ctr.upper, ao.cpUpper, -1);
        drawCpBand(ctr.lower, ao.cpLower, 1);
      }

      // Solid airfoil fill
      ctx.beginPath();
      ctr.upper.forEach(([x, y], i) => {
        const [sx, sy] = toScreen(x, y);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      for (let i = ctr.lower.length - 1; i >= 0; i--) {
        const [sx, sy] = toScreen(ctr.lower[i]![0], ctr.lower[i]![1]);
        ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fillStyle = "#1e293b";
      ctx.fill();
      ctx.strokeStyle = ao.stalled ? "#fb7185" : "#e2e8f0";
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Force Vectors (Lift/Downforce + Drag)
      if (svOn) {
        const liftLen = Math.max(-130, Math.min(130, ao.cl * 75));
        const dragLen = Math.max(12, Math.min(130, ao.cd * 260));

        // Lift / Downforce Arrow
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy - liftLen);
        ctx.stroke();
        ctx.fillStyle = "#34d399";
        ctx.font = "bold 11px monospace";
        ctx.fillText(
          ao.liftN < 0 ? `Downforce ${Math.abs(ao.liftN)} N` : `Lift ${ao.liftN} N`,
          cx + 8,
          cy - liftLen + (liftLen >= 0 ? 12 : -4),
        );

        // Drag Arrow
        ctx.strokeStyle = "#fb923c";
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + dragLen, cy);
        ctx.stroke();
        ctx.fillStyle = "#fb923c";
        ctx.fillText(`Drag ${ao.dragN} N`, cx + dragLen + 6, cy + 4);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const mph = Math.round(inputs.speedMs * 2.23694);

  return (
    <div data-aero-sim="" className="mx-auto flex max-w-7xl flex-col gap-4 p-4">
      {/* Profile Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(AERO_PROFILES) as AeroProfileId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setInputs((prev) => ({ ...prev, profileId: id }))}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                inputs.profileId === id
                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                  : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600"
              }`}
            >
              <Wind className="size-3.5" />
              {AERO_PROFILES[id].name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs">
          <label className="flex cursor-pointer items-center gap-1.5 text-slate-300">
            <input type="checkbox" checked={showPressure} onChange={(e) => setShowPressure(e.target.checked)} className="accent-sky-400" />
            Cp Pressure Halo
          </label>
          <label className="flex cursor-pointer items-center gap-1.5 text-slate-300">
            <input type="checkbox" checked={showVectors} onChange={(e) => setShowVectors(e.target.checked)} className="accent-emerald-400" />
            Force Vectors
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-8">
          <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-[#060a13]">
            <canvas ref={canvasRef} width={820} height={410} className="h-[400px] w-full" />
            <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-emerald-400/35 bg-slate-950/85 px-2.5 py-1.5 text-[11px] text-slate-200">
              <div className="font-bold text-emerald-300">
                {spec.name} · {mph} mph ({inputs.speedMs} m/s) · AoA {inputs.aoaDeg}°
              </div>
              <div className="text-[10px] text-slate-400">
                Cyan = low-pressure suction · Orange = high-pressure stagnation · Red wake = separated stall vortices
              </div>
            </div>
            {aero.stalled && (
              <div className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-lg border border-rose-500/60 bg-rose-500/20 px-2.5 py-1 text-xs font-bold text-rose-200">
                <AlertTriangle className="size-3.5" />
                AERODYNAMIC STALL ({Math.round(aero.stallSeverity * 100)}%)
              </div>
            )}
          </div>

          {/* Live CL vs AoA Polar Chart */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3.5 text-xs">
            <div className="mb-1 flex items-center justify-between">
              <span className="font-bold text-white">Live Lift / Downforce Coefficient Polar (CL vs Angle of Attack)</span>
              <span className="font-mono text-[11px] text-emerald-300">
                Stall angle: ~{spec.stallDeg}° · Re = {(aero.reynolds / 1e6).toFixed(2)}M
              </span>
            </div>
            <svg viewBox="0 0 560 110" className="h-[104px] w-full">
              <line x1={0} x2={560} y1={55} y2={55} stroke="rgba(255,255,255,0.2)" />
              <polyline
                fill="none"
                stroke="#34d399"
                strokeWidth={2}
                points={polarPoints
                  .map((pt) => {
                    const x = ((pt.aoa + 16) / 42) * 560;
                    const y = 55 - Math.max(-2.1, Math.min(2.1, pt.cl)) * 22;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(" ")}
              />
              {/* Active AoA marker */}
              <circle
                cx={((inputs.aoaDeg + 16) / 42) * 560}
                cy={55 - Math.max(-2.1, Math.min(2.1, aero.cl)) * 22}
                r={5}
                fill={aero.stalled ? "#fb7185" : "#facc15"}
                stroke="#060a13"
                strokeWidth={1.5}
              />
            </svg>
          </div>
        </div>

        {/* Right: Wind Tunnel Controls & Live Force Readout */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/90 p-4 text-xs lg:col-span-4">
          <div className="flex items-center gap-1.5 font-bold text-white">
            <Gauge className="size-4 text-emerald-400" />
            Wind Tunnel Telemetry
          </div>

          <div className="grid grid-cols-2 gap-2 font-mono">
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
              <div className="text-[10px] text-slate-400">{spec.inverted ? "Downforce" : "Lift Force"}</div>
              <div className="text-base font-bold text-emerald-300">
                {spec.inverted ? `${aero.downforceLbf} lbf` : `${Math.round(aero.liftN * 0.2248)} lbf`}
              </div>
              <div className="text-[10px] text-slate-500">CL = {aero.cl} · {Math.abs(aero.liftN)} N</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
              <div className="text-[10px] text-slate-400">Drag Force</div>
              <div className="text-base font-bold text-orange-300">{aero.dragLbf} lbf</div>
              <div className="text-[10px] text-slate-500">CD = {aero.cd} · {aero.dragN} N</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
              <div className="text-[10px] text-slate-400">Efficiency (|L/D|)</div>
              <div className="text-base font-bold text-sky-300">{aero.ldRatio} : 1</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
              <div className="text-[10px] text-slate-400">Dynamic Pressure q</div>
              <div className="text-base font-bold text-slate-100">{aero.dynamicPressurePa} Pa</div>
            </div>
          </div>

          <label className="space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-300">Tunnel Airspeed</span>
              <span className="font-mono text-emerald-300">{mph} mph ({inputs.speedMs} m/s)</span>
            </div>
            <input
              type="range"
              min={8}
              max={88}
              step={1}
              value={inputs.speedMs}
              onChange={(e) => setInputs((p) => ({ ...p, speedMs: Number(e.target.value) }))}
              className="w-full accent-emerald-400"
            />
          </label>

          <label className="space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-300">Angle of Attack (α)</span>
              <span className={`font-mono ${aero.stalled ? "text-rose-400 font-bold" : "text-emerald-300"}`}>{inputs.aoaDeg}°</span>
            </div>
            <input
              type="range"
              min={-14}
              max={24}
              step={0.5}
              value={inputs.aoaDeg}
              onChange={(e) => setInputs((p) => ({ ...p, aoaDeg: Number(e.target.value) }))}
              className="w-full accent-emerald-400"
            />
          </label>

          <label className="space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-300">Wing Aspect Ratio (Span² / Area)</span>
              <span className="font-mono text-emerald-300">{inputs.aspectRatio.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={2.5}
              max={12}
              step={0.2}
              value={inputs.aspectRatio}
              onChange={(e) => setInputs((p) => ({ ...p, aspectRatio: Number(e.target.value) }))}
              className="w-full accent-emerald-400"
            />
          </label>

          {spec.category === "automotive" && (
            <label className="space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-300">Ride Height / Ground Clearance</span>
                <span className="font-mono text-sky-300">
                  {inputs.groundClearanceMm} mm ({aero.groundEffectGain}× Venturi)
                </span>
              </div>
              <input
                type="range"
                min={35}
                max={320}
                step={5}
                value={inputs.groundClearanceMm}
                onChange={(e) => setInputs((p) => ({ ...p, groundClearanceMm: Number(e.target.value) }))}
                className="w-full accent-sky-400"
              />
            </label>
          )}

          <div className="mt-auto rounded-lg border border-slate-800 bg-slate-950/80 p-3 text-[11px] text-slate-300">
            <strong className="text-emerald-200">{spec.name}:</strong> {spec.summary}
          </div>
        </div>
      </div>
    </div>
  );
}
