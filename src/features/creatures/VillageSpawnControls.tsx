"use client";
/**
 * 🏘 VILLAGE SPAWN CONTROLS (J, 20:34Z note):
 * Per-building spawn-rate sliders (Mandatory / Common / Rare / Off), max count per village,
 * Regenerate button rolling a fresh village seed, and live top-down SVG layout preview showing
 * how Stone Aqueduct Bridges snap cleanly over the river alongside Fountain Square,
 * Open Forge Smithy, Grand Guild Hall, and surrounding village buildings.
 */
import * as React from "react";

export type SpawnTier = "mandatory" | "common" | "rare" | "off";

export type VillageBuildingRule = {
  id: string;
  label: string;
  tier: SpawnTier;
  rate: number; // 0..100 %
  maxCount: number;
  w: number;
  d: number;
  color: string;
  riverSnap?: boolean;
  model?: string;
};

export type PlacedStructure = {
  id: string;
  label: string;
  x: number;
  z: number;
  w: number;
  d: number;
  color: string;
  tier: SpawnTier;
  riverSnap?: boolean;
};

const STORE_KEY = "polio.village.spawn.v1";

export const DEFAULT_VILLAGE_RULES: VillageBuildingRule[] = [
  { id: "fountain", label: "Fountain Square", tier: "mandatory", rate: 100, maxCount: 1, w: 13, d: 13, color: "#4cc9f0", model: "neon_village_fountain_v1" },
  { id: "smithy", label: "Open Forge Smithy", tier: "mandatory", rate: 100, maxCount: 1, w: 12, d: 10, color: "#ff8c42", model: "neon_village_smithy_v1" },
  { id: "guildhall", label: "Grand Guild Hall", tier: "mandatory", rate: 100, maxCount: 1, w: 14, d: 11, color: "#c792ea", model: "neon_village_guildhall_v1" },
  { id: "aqueduct", label: "Stone Aqueduct Bridge", tier: "rare", rate: 45, maxCount: 2, w: 22, d: 7, color: "#6be5ff", riverSnap: true, model: "neon_village_aqueduct_v1" },
  { id: "cottage", label: "Timber Cottage", tier: "common", rate: 85, maxCount: 5, w: 8, d: 7, color: "#a7c957" },
  { id: "well", label: "Stone Well", tier: "common", rate: 65, maxCount: 2, w: 5, d: 5, color: "#80ed99" },
  { id: "bakery", label: "Stone Oven Bakery", tier: "common", rate: 60, maxCount: 1, w: 9, d: 8, color: "#f4d35e" },
  { id: "watchtower", label: "Stone Watchtower", tier: "rare", rate: 30, maxCount: 2, w: 7, d: 7, color: "#a0a8c0" },
  { id: "barn", label: "Granary Barn", tier: "rare", rate: 35, maxCount: 1, w: 11, d: 8, color: "#d4a373" },
];

const TIER_COLORS: Record<SpawnTier, string> = {
  mandatory: "#5dffa8",
  common: "#7cc8ff",
  rare: "#f5b841",
  off: "#687084",
};

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function loadRules(): VillageBuildingRule[] {
  if (typeof window === "undefined") return DEFAULT_VILLAGE_RULES;
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) ?? "null") as Record<string, Partial<VillageBuildingRule>> | null;
    if (!raw || typeof raw !== "object") return DEFAULT_VILLAGE_RULES;
    return DEFAULT_VILLAGE_RULES.map((b) => {
      const saved = raw[b.id];
      if (!saved) return b;
      const tier = saved.tier === "mandatory" || saved.tier === "common" || saved.tier === "rare" || saved.tier === "off" ? saved.tier : b.tier;
      const rate = tier === "mandatory" ? 100 : tier === "off" ? 0 : Math.max(0, Math.min(100, Number(saved.rate ?? b.rate) || 0));
      const maxCount = Math.max(1, Math.min(8, Math.round(Number(saved.maxCount ?? b.maxCount) || b.maxCount)));
      return { ...b, tier, rate, maxCount };
    });
  } catch {
    return DEFAULT_VILLAGE_RULES;
  }
}

function saveRules(rules: VillageBuildingRule[]) {
  try {
    const packed: Record<string, { tier: SpawnTier; rate: number; maxCount: number }> = {};
    for (const r of rules) packed[r.id] = { tier: r.tier, rate: r.rate, maxCount: r.maxCount };
    localStorage.setItem(STORE_KEY, JSON.stringify(packed));
  } catch { /* private window */ }
}

/** Generate a deterministic non-overlapping village layout across a 120×120m plot with a curving river. */
export function rollVillageLayout(rules: VillageBuildingRule[], seed: number): { riverZ: (x: number) => number; placed: PlacedStructure[] } {
  const rnd = mulberry32(seed);
  const phase = rnd() * Math.PI * 2;
  const amp = 8 + rnd() * 10;
  const riverZ = (x: number) => 22 + Math.sin(x * 0.055 + phase) * amp;
  const placed: PlacedStructure[] = [];

  const overlaps = (x: number, z: number, w: number, d: number, allowRiver = false) => {
    if (!allowRiver && Math.abs(z - riverZ(x)) < d * 0.5 + 8) return true;
    for (const p of placed) {
      if (Math.abs(x - p.x) < (w + p.w) * 0.5 + 4 && Math.abs(z - p.z) < (d + p.d) * 0.5 + 4) return true;
    }
    return false;
  };

  // Mandatory centerpiece Fountain Square always anchors the heart at (0, -6)
  const fountain = rules.find((r) => r.id === "fountain");
  if (fountain && fountain.tier !== "off") {
    placed.push({ id: "fountain-0", label: fountain.label, x: 0, z: -8, w: fountain.w, d: fountain.d, color: fountain.color, tier: fountain.tier });
  }

  for (const r of rules) {
    if (r.id === "fountain" || r.tier === "off") continue;
    const chance = r.tier === "mandatory" ? 1 : r.rate / 100;
    for (let i = 0; i < r.maxCount; i++) {
      if (i > 0 && rnd() > chance) continue;
      if (i === 0 && rnd() > chance) break;
      let ok = false;
      for (let tries = 0; tries < 40; tries++) {
        const x = r.riverSnap ? (rnd() - 0.5) * 66 : (rnd() - 0.5) * 86;
        const z = r.riverSnap ? riverZ(x) : -46 + rnd() * 54;
        if (!overlaps(x, z, r.w, r.d, !!r.riverSnap)) {
          placed.push({ id: `${r.id}-${i}`, label: r.label, x: Math.round(x), z: Math.round(z), w: r.w, d: r.d, color: r.color, tier: r.tier, riverSnap: r.riverSnap });
          ok = true;
          break;
        }
      }
      if (!ok && r.riverSnap) {
        // Fallback center river bridge crossing if crowded
        const rx = Math.round((i - 0.5) * 28);
        placed.push({ id: `${r.id}-${i}`, label: r.label, x: rx, z: Math.round(riverZ(rx)), w: r.w, d: r.d, color: r.color, tier: r.tier, riverSnap: true });
      }
    }
  }
  return { riverZ, placed };
}

const INK = "#f6f1ff";
const DIM = "#a9b6c8";
const EDGE = "rgba(190,200,255,0.2)";

export function VillageSpawnControls() {
  const [open, setOpen] = React.useState(false);
  const [rules, setRules] = React.useState<VillageBuildingRule[]>(loadRules);
  const [seed, setSeed] = React.useState(40219);

  const layout = React.useMemo(() => rollVillageLayout(rules, seed), [rules, seed]);

  const update = (id: string, patch: Partial<VillageBuildingRule>) => {
    setRules((prev) => {
      const next = prev.map((r) => {
        if (r.id !== id) return r;
        const tier = patch.tier ?? r.tier;
        const rate = tier === "mandatory" ? 100 : tier === "off" ? 0 : Math.max(0, Math.min(100, patch.rate ?? r.rate));
        return { ...r, ...patch, tier, rate };
      });
      saveRules(next);
      return next;
    });
  };

  const riverPath = React.useMemo(() => {
    const pts: string[] = [];
    for (let x = -60; x <= 60; x += 6) {
      pts.push(`${(x + 60) * 2},${((layout.riverZ(x) + 60) * 1.15).toFixed(1)}`);
    }
    return `M ${pts.join(" L ")}`;
  }, [layout]);

  return (
    <div data-village-controls="" className="grid gap-1 rounded-md p-1.5" style={{ background: "rgba(255,255,255,.035)", border: `1px solid ${EDGE}` }}>
      <div className="flex items-center gap-2">
        <button
          type="button"
          data-village-toggle=""
          onClick={() => setOpen((v) => !v)}
          className="tactile flex flex-1 items-center gap-1.5 text-left text-[11px] font-semibold"
          style={{ color: INK, background: "transparent", border: 0, padding: 0, cursor: "pointer" }}
        >
          <span>{open ? "▾" : "▸"}</span>
          <span>Village Spawn Rates</span>
          <span style={{ color: DIM, fontWeight: 400 }}>({layout.placed.length} buildings)</span>
        </button>
        <button
          type="button"
          data-village-regen=""
          onClick={() => setSeed((s) => ((s * 1664525 + 1013904223) >>> 0) % 999999)}
          className="tactile rounded px-1.5 py-0.5 text-[10.5px] font-semibold"
          style={{ color: "#0b1a14", background: "#5dffa8", border: 0, cursor: "pointer" }}
          title="Roll a fresh village seed to see how buildings & aqueduct bridges land"
        >
          Regenerate
        </button>
      </div>

      {open ? (
        <div className="mt-1 grid gap-1.5">
          {/* Live SVG Village Placement Preview */}
          <div style={{ borderRadius: 6, overflow: "hidden", border: `1px solid ${EDGE}`, background: "#14261c" }}>
            <svg viewBox="0 0 240 138" style={{ width: "100%", height: "auto", display: "block" }}>
              <rect width="240" height="138" fill="#182c21" />
              {/* River channel */}
              <path d={riverPath} fill="none" stroke="#1e6fa5" strokeWidth="16" strokeLinecap="round" opacity="0.88" />
              <path d={riverPath} fill="none" stroke="#5cc8ff" strokeWidth="4" strokeDasharray="6 6" opacity="0.55" />
              {/* Placed structures */}
              {layout.placed.map((p) => {
                const sx = (p.x + 60) * 2;
                const sy = (p.z + 60) * 1.15;
                const rw = Math.max(8, p.w * 1.5);
                const rd = Math.max(6, p.d * 1.1);
                return (
                  <g key={p.id}>
                    <rect
                      x={sx - rw / 2}
                      y={sy - rd / 2}
                      width={rw}
                      height={rd}
                      rx="2"
                      fill={p.color}
                      fillOpacity={p.riverSnap ? 0.95 : 0.85}
                      stroke="#0a0d14"
                      strokeWidth="1.2"
                    />
                    <title>{`${p.label} (${p.x}, ${p.z})${p.riverSnap ? " · river-spanning" : ""}`}</title>
                  </g>
                );
              })}
              <text x="6" y="12" fill="#d7f3e3" fontSize="8" fontFamily="Inter, system-ui, sans-serif">
                seed {seed} · {layout.placed.length} structures
              </text>
            </svg>
          </div>

          {/* Per-building spawn rate rows */}
          <div className="grid gap-1">
            {rules.map((r) => (
              <div
                key={r.id}
                data-village-rule={r.id}
                className="grid items-center gap-1 rounded px-1 py-0.5 text-[10.5px]"
                style={{ gridTemplateColumns: "10px minmax(0,1fr) 68px 66px 32px", background: "rgba(0,0,0,.2)" }}
              >
                <span style={{ width: 8, height: 8, borderRadius: 2, background: r.color, display: "inline-block" }} />
                <span className="truncate" style={{ color: r.tier === "off" ? DIM : INK }} title={r.riverSnap ? `${r.label} (snaps over rivers)` : r.label}>
                  {r.label}
                </span>
                <select
                  aria-label={`${r.label} tier`}
                  value={r.tier}
                  onChange={(e) => update(r.id, { tier: e.target.value as SpawnTier })}
                  className="rounded text-[10px]"
                  style={{ height: 18, color: TIER_COLORS[r.tier], background: "rgba(18,22,34,.9)", border: `1px solid ${EDGE}` }}
                >
                  <option value="mandatory">Mandatory</option>
                  <option value="common">Common</option>
                  <option value="rare">Rare</option>
                  <option value="off">Off</option>
                </select>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  disabled={r.tier === "mandatory" || r.tier === "off"}
                  value={r.rate}
                  aria-label={`${r.label} spawn rate`}
                  onChange={(e) => update(r.id, { rate: Number(e.target.value) })}
                  style={{ width: "100%", accentColor: r.color, margin: 0 }}
                />
                <span style={{ color: DIM, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{r.rate}%</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
