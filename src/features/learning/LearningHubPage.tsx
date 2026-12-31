"use client";

import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronRight,
  ClipboardCopy,
  Compass,
  Cpu,
  Database,
  ExternalLink,
  FileText,
  FlaskConical,
  GraduationCap,
  Layers,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import dynamic from "next/dynamic";
import type { RouteProps } from "@/core/types";
import { openPage } from "@/core/shell/workspacePages";
import * as researchFloat from "@/features/research/float";
import { showWords, useWordsShown } from "@/features/terms/store";
import {
  COMPLEXITY_RANK,
  FUTURE_LEARNING_CONCEPTS,
  LEARNING_DOMAINS,
  LIVE_LEARNING_MODULES,
  NEXT_LEARNING_CONCEPTS,
  formatCoordinatorBrief,
  liveModuleFor,
  type ConceptComplexity,
  type FutureLearningConcept,
  type LearningDomain,
  type LiveLearningModule,
  type PreviewTheme,
} from "./catalog";

/* ------------------------------------------------------------------ */
/* Constants & helpers                                                 */
/* ------------------------------------------------------------------ */

const STARRED_STORAGE_KEY = "polio.learning.starred.v1";

type DomainFilter = "ALL" | "STARRED" | LearningDomain;
type ComplexityFilter = "ALL" | ConceptComplexity;
type SortMode = "priority" | "complexity" | "domain" | "title";

const COMPLEXITY_OPTIONS: readonly ComplexityFilter[] = [
  "ALL",
  "Ready Next",
  "Medium Sprint",
  "Flagship",
];

function openResearchPaper(reportId: string): void {
  researchFloat.openFloatPaper(`/research/${reportId}`, { dock: "right" });
}

async function copyTextSafe(text: string): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

const LIVE_STYLE = {
  bg: "rgba(16, 185, 129, 0.2)",
  border: "rgba(52, 211, 153, 0.6)",
  text: "#a7f3d0",
  dot: "#34d399",
};

function getComplexityStyle(complexity: ConceptComplexity): {
  bg: string;
  border: string;
  text: string;
  dot: string;
} {
  switch (complexity) {
    case "Ready Next":
      return {
        bg: "rgba(16, 185, 129, 0.14)",
        border: "rgba(52, 211, 153, 0.38)",
        text: "#6ee7b7",
        dot: "#34d399",
      };
    case "Medium Sprint":
      return {
        bg: "rgba(56, 189, 248, 0.14)",
        border: "rgba(56, 189, 248, 0.38)",
        text: "#7dd3fc",
        dot: "#38bdf8",
      };
    case "Flagship":
      return {
        bg: "rgba(192, 132, 252, 0.15)",
        border: "rgba(192, 132, 252, 0.4)",
        text: "#e9d5ff",
        dot: "#c084fc",
      };
  }
}

function getShortId(id: string): string {
  return id.toUpperCase().replace(/[^A-Z0-9]+/g, "-").slice(0, 14);
}

/* ------------------------------------------------------------------ */
/* Live Module Inline SVG Previews                                     */
/* ------------------------------------------------------------------ */

function LiveModulePreview({ mod }: { mod: LiveLearningModule }) {
  const key = `${mod.id} ${mod.route}`.toLowerCase();
  const c1 = mod.accent || "#38bdf8";
  const c2 = mod.accentSecondary || "#34d399";
  const uid = React.useId().replace(/:/g, "");

  if (key.includes("anatomy")) {
    return (
      <svg viewBox="0 0 360 156" className="ls-svg" aria-hidden="true">
        <defs>
          <linearGradient id={`bg-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#140d1d" />
            <stop offset="100%" stopColor="#091522" />
          </linearGradient>
          <radialGradient id={`gl-${uid}`} cx="50%" cy="46%" r="50%">
            <stop offset="0%" stopColor={c1} stopOpacity="0.28" />
            <stop offset="100%" stopColor={c1} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="360" height="156" fill={`url(#bg-${uid})`} />
        <rect width="360" height="156" fill={`url(#gl-${uid})`} />
        {/* Faint measurement grid */}
        <path d="M0 39H360M0 78H360M0 117H360M90 0V156M180 0V156M270 0V156" stroke="rgba(255,255,255,0.045)" strokeWidth="1" />
        {/* Stylized torso + head silhouette */}
        <path
          d="M180 18c11 0 18 9 18 20 0 9-5 16-11 19l2 8c18 4 36 12 43 26l10 38h-16l-8-30-6 2 3 41h-70l3-41-6-2-8 30h-16l10-38c7-14 25-22 43-26l2-8c-6-3-11-10-11-19 0-11 7-20 18-20z"
          fill="rgba(255,255,255,0.04)"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1.2"
        />
        {/* Spine / central nervous axis */}
        <path d="M180 34v102" stroke="#facc15" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.85" />
        {/* Arterial trunk (left/red-coral) */}
        <path d="M180 76c-12 0-16 8-18 20l-4 38M174 79c-18 2-32 8-42 20l-12 24" stroke={c1} strokeWidth="2.1" fill="none" strokeLinecap="round" className="ls-pulse-line" />
        {/* Venous trunk (right/cyan) */}
        <path d="M182 76c12 0 16 8 18 20l4 38M186 79c18 2 32 8 42 20l12 24" stroke={c2} strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.9" />
        {/* Heart node */}
        <circle cx="177" cy="79" r="7" fill={c1} fillOpacity="0.25" stroke={c1} strokeWidth="1.5" />
        <circle cx="177" cy="79" r="3" fill="#fff" className="ls-ping-dot" />
        {/* Neural crown + lateral callouts */}
        <circle cx="180" cy="36" r="4.5" fill="#facc15" fillOpacity="0.22" stroke="#facc15" strokeWidth="1.3" />
        <g fontFamily="ui-monospace, monospace" fontSize="8.5" fill="rgba(226,232,240,0.72)">
          <line x1="186" y1="36" x2="246" y2="36" stroke="rgba(250,204,21,0.45)" strokeWidth="1" />
          <text x="252" y="39">CNS AXIS</text>
          <line x1="170" y1="79" x2="108" y2="66" stroke={c1} strokeOpacity="0.55" strokeWidth="1" />
          <text x="34" y="69">AORTA / FLOW</text>
          <line x1="210" y1="104" x2="256" y2="104" stroke={c2} strokeOpacity="0.55" strokeWidth="1" />
          <text x="262" y="107">VENOUS NET</text>
          <line x1="158" y1="120" x2="106" y2="124" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
          <text x="32" y="127">ORGAN LAYERS</text>
        </g>
        {/* Subtle ECG ribbon along bottom */}
        <path
          d="M16 144h48l7-8 6 15 8-22 7 18 5-3h52"
          stroke={c1}
          strokeOpacity="0.65"
          strokeWidth="1.3"
          fill="none"
        />
      </svg>
    );
  }

  if (key.includes("oc-map") || key.includes("orange") || key.includes("map")) {
    return (
      <svg viewBox="0 0 360 156" className="ls-svg" aria-hidden="true">
        <defs>
          <linearGradient id={`bg-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#071a22" />
            <stop offset="100%" stopColor="#0b1526" />
          </linearGradient>
          <radialGradient id={`rain-${uid}`} cx="68%" cy="38%" r="36%">
            <stop offset="0%" stopColor={c2} stopOpacity="0.42" />
            <stop offset="55%" stopColor={c1} stopOpacity="0.16" />
            <stop offset="100%" stopColor={c1} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="360" height="156" fill={`url(#bg-${uid})`} />
        <rect width="360" height="156" fill={`url(#rain-${uid})`} />
        <path d="M0 39H360M0 78H360M0 117H360M72 0V156M144 0V156M216 0V156M288 0V156" stroke="rgba(255,255,255,0.04)" strokeWidth="1" />
        {/* Coastline */}
        <path d="M0 104c42 4 74 22 114 28 32 5 64 4 102 18 32 11 78-6 144 4V156H0z" fill="rgba(56,189,248,0.12)" stroke={c1} strokeWidth="1.4" strokeOpacity="0.7" />
        {/* Topographic elevation contours */}
        <path d="M128 96c24-28 58-52 104-56 44-4 82 14 114 38" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1.1" />
        <path d="M164 90c20-22 46-36 78-38 30-2 58 10 82 28" fill="none" stroke={c1} strokeOpacity="0.4" strokeWidth="1.2" />
        <path d="M196 84c14-14 34-22 54-22 18 0 36 8 50 18" fill="none" stroke={c2} strokeOpacity="0.65" strokeWidth="1.3" />
        {/* Fault line dashed trace */}
        <path d="M40 16l92 44 74 28 98 34" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="6 4" fill="none" />
        {/* Storm radar rings */}
        <circle cx="246" cy="58" r="34" fill="none" stroke={c2} strokeOpacity="0.3" strokeWidth="1" strokeDasharray="4 4" />
        <circle cx="246" cy="58" r="18" fill={c2} fillOpacity="0.16" stroke={c2} strokeOpacity="0.7" strokeWidth="1.2" />
        <circle cx="246" cy="58" r="3.2" fill="#fff" className="ls-ping-dot" />
        {/* Elevation pins — placed clear of top edge and corners */}
        <g fontFamily="ui-monospace, monospace" fontSize="8.5" fill="rgba(226,232,240,0.8)">
          <circle cx="112" cy="110" r="3" fill={c1} />
          <text x="26" y="138">PACIFIC COAST</text>
          <text x="208" y="34">RAIN CELL · 42 dBZ</text>
          <text x="48" y="48" fill="#fcd34d">FAULT TRACE</text>
          <text x="256" y="92" fill={c2}>SADDLEBACK</text>
        </g>
      </svg>
    );
  }

  if (key.includes("helix") || key.includes("dna")) {
    const rungs = Array.from({ length: 13 }, (_, i) => i);
    return (
      <svg viewBox="0 0 360 156" className="ls-svg" aria-hidden="true">
        <defs>
          <linearGradient id={`bg-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#091522" />
            <stop offset="100%" stopColor="#140d29" />
          </linearGradient>
        </defs>
        <rect width="360" height="156" fill={`url(#bg-${uid})`} />
        <path d="M0 78H360" stroke="rgba(255,255,255,0.06)" strokeDasharray="4 4" />
        {/* Base-pair rungs */}
        {rungs.map((i) => {
          const x = 42 + i * 23;
          const phase = i * 0.58;
          const y1 = 78 + Math.sin(phase) * 34;
          const y2 = 78 - Math.sin(phase) * 34;
          return (
            <g key={i}>
              <line x1={x} y1={y1} x2={x} y2={y2} stroke={i % 2 === 0 ? c1 : c2} strokeOpacity="0.48" strokeWidth="1.6" />
              <circle cx={x} cy={y1} r="3.4" fill={c1} />
              <circle cx={x} cy={y2} r="3.4" fill={c2} />
            </g>
          );
        })}
        {/* Dual sugar-phosphate backbone curves */}
        <path
          d="M42 78 C72 22, 108 22, 134 78 S196 134, 226 78 S288 22, 318 78"
          fill="none"
          stroke={c1}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M42 78 C72 134, 108 134, 134 78 S196 22, 226 78 S288 134, 318 78"
          fill="none"
          stroke={c2}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <g fontFamily="ui-monospace, monospace" fontSize="8.5" fill="rgba(226,232,240,0.72)">
          <text x="18" y="34">5&apos; → 3&apos; STRAND</text>
          <text x="242" y="140">BASE-PAIR HELIX</text>
        </g>
      </svg>
    );
  }

  if (key.includes("vehicles")) {
    /* A bare chassis from above: two rails, four wheels, engine, driveshaft and rear axle. */
    return (
      <svg viewBox="0 0 360 156" className="ls-svg" aria-hidden="true">
        <defs>
          <linearGradient id={`bg-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0a1830" />
            <stop offset="100%" stopColor="#1a1220" />
          </linearGradient>
        </defs>
        <rect width="360" height="156" fill={`url(#bg-${uid})`} />
        <path d="M0 39H360M0 78H360M0 117H360M90 0V156M180 0V156M270 0V156" stroke="rgba(255,255,255,0.035)" />
        <path d="M44 60H316M44 96H316M70 60V96M128 60V96M196 60V96M308 60V96" stroke="#94a3b8" strokeWidth="4" fill="none" />
        <path d="M96 40V116M264 40V116" stroke={c1} strokeWidth="5" />
        <path d="M116 78H258" stroke={c1} strokeWidth="4" />
        <rect x="68" y="64" width="46" height="28" rx="3" fill={c2} />
        <rect x="116" y="69" width="34" height="18" rx="3" fill={c1} />
        <circle cx="264" cy="78" r="9" fill={c1} />
        {[[76, 26], [76, 112], [244, 26], [244, 112]].map(([x, y]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width="40" height="18" rx="4" fill="#1f2937" stroke="#94a3b8" strokeWidth="1.4" />
        ))}
        <path d="M166 78l-7-5v10zM206 78l-7-5v10zM240 78l-7-5v10z" fill="#fef08a" />
      </svg>
    );
  }

  /* A module that began as a blueprint keeps that blueprint's picture. */
  const blueprint = FUTURE_LEARNING_CONCEPTS.find((c) => c.liveModuleId === mod.id);
  if (blueprint) return <BlueprintGlyphPreview theme={blueprint.previewTheme} />;

  /* Default: Research / layered paper cards */
  return (
    <svg viewBox="0 0 360 156" className="ls-svg" aria-hidden="true">
      <defs>
        <linearGradient id={`bg-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#121226" />
          <stop offset="100%" stopColor="#091522" />
        </linearGradient>
      </defs>
      <rect width="360" height="156" fill={`url(#bg-${uid})`} />
      <path d="M0 39H360M0 78H360M0 117H360M90 0V156M180 0V156M270 0V156" stroke="rgba(255,255,255,0.035)" />
      {/* Back paper */}
      <rect x="64" y="24" width="118" height="106" rx="8" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.14)" transform="rotate(-6 123 77)" />
      {/* Mid paper */}
      <rect x="114" y="22" width="124" height="108" rx="8" fill="rgba(15,23,42,0.82)" stroke={c2} strokeOpacity="0.45" transform="rotate(3 176 76)" />
      {/* Front paper */}
      <rect x="150" y="26" width="144" height="104" rx="8" fill="rgba(13,19,34,0.94)" stroke={c1} strokeOpacity="0.7" strokeWidth="1.4" />
      {/* Text bars */}
      <rect x="166" y="42" width="76" height="7" rx="3" fill={c1} fillOpacity="0.85" />
      <rect x="166" y="57" width="106" height="4" rx="2" fill="rgba(226,232,240,0.4)" />
      <rect x="166" y="67" width="96" height="4" rx="2" fill="rgba(226,232,240,0.28)" />
      <rect x="166" y="77" width="84" height="4" rx="2" fill="rgba(226,232,240,0.22)" />
      <rect x="166" y="92" width="54" height="22" rx="4" fill={c2} fillOpacity="0.16" stroke={c2} strokeOpacity="0.45" />
      <rect x="228" y="92" width="48" height="22" rx="4" fill={c1} fillOpacity="0.14" stroke={c1} strokeOpacity="0.4" />
      {/* Live citation arcs */}
      <path d="M90 54 C118 32, 134 38, 150 56" fill="none" stroke={c1} strokeWidth="1.3" strokeDasharray="3 3" />
      <circle cx="90" cy="54" r="3" fill={c1} />
      <circle cx="150" cy="56" r="3" fill={c2} />
      <circle cx="272" cy="45" r="9" fill="none" stroke={c2} strokeWidth="2.2" strokeDasharray="40 20" />
      <circle cx="272" cy="45" r="3" fill={c2} className="ls-ping-dot" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 12 Custom Blueprint Mini-Preview SVGs                               */
/* ------------------------------------------------------------------ */

function BlueprintGlyphPreview({
  theme,
  large = false,
}: {
  theme: PreviewTheme;
  large?: boolean;
}) {
  const uid = React.useId().replace(/:/g, "");
  const p = theme.primary;
  const s = theme.secondary;

  const art = (() => {
    switch (theme.glyph) {
      case "faults":
        return (
          <g>
            {/* Concentric seismic epicenter rings */}
            <circle cx="155" cy="72" r="52" fill="none" stroke={p} strokeOpacity="0.22" strokeWidth="1.2" strokeDasharray="4 4" />
            <circle cx="155" cy="72" r="34" fill="none" stroke={p} strokeOpacity="0.4" strokeWidth="1.3" />
            <circle cx="155" cy="72" r="16" fill={p} fillOpacity="0.18" stroke={p} strokeWidth="1.5" />
            {/* Tectonic fracture line */}
            <path d="M18 118 L86 92 L124 84 L155 72 L198 52 L248 44 L304 16" fill="none" stroke={s} strokeWidth="2.4" strokeLinecap="round" />
            <path d="M40 42 L112 62 L155 72 L222 108 L292 124" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.4" strokeDasharray="5 3" />
            {/* Slip vector arrows */}
            <path d="M128 60 L152 48 M146 47 L152 48 L149 54" stroke={s} strokeWidth="1.5" fill="none" />
            <path d="M182 86 L158 98 M164 99 L158 98 L161 92" stroke={p} strokeWidth="1.5" fill="none" />
            <circle cx="155" cy="72" r="4" fill="#fff" className="ls-ping-dot" />
          </g>
        );

      case "heart":
        return (
          <g>
            {/* 4-chamber geometric schematic heart */}
            <path
              d="M160 116 C126 94 114 70 118 52 C122 36 142 30 156 44 L160 49 L164 44 C178 30 198 36 202 52 C206 70 194 94 160 116 Z"
              fill={p}
              fillOpacity="0.18"
              stroke={p}
              strokeWidth="2"
            />
            {/* Septum + valve dividers */}
            <path d="M160 49 L160 112" stroke="rgba(255,255,255,0.45)" strokeWidth="1.4" />
            <path d="M120 68 L200 68" stroke="rgba(255,255,255,0.3)" strokeWidth="1.2" strokeDasharray="3 3" />
            {/* Great vessels */}
            <path d="M148 38 V18 C148 12 162 12 162 20 V38" fill="none" stroke={p} strokeWidth="3.2" strokeLinecap="round" />
            <path d="M174 40 L190 22" fill="none" stroke={s} strokeWidth="3" strokeLinecap="round" />
            {/* Live ECG trace across */}
            <path
              d="M14 96 H72 L82 82 L90 108 L102 56 L112 104 L120 96 H204 L214 84 L222 104 L232 62 L242 100 L250 96 H306"
              fill="none"
              stroke={s}
              strokeWidth="1.8"
              strokeLinejoin="round"
              className="ls-pulse-line"
            />
            <circle cx="144" cy="56" r="3" fill={s} />
            <circle cx="176" cy="84" r="3" fill={p} />
          </g>
        );

      case "cell":
        return (
          <g>
            {/* Hexagonal eukaryotic outer membrane */}
            <polygon
              points="160,16 244,44 260,96 206,126 112,126 62,92 84,40"
              fill={p}
              fillOpacity="0.1"
              stroke={p}
              strokeWidth="1.8"
            />
            <polygon
              points="160,24 236,48 250,92 202,118 116,118 72,88 92,46"
              fill="none"
              stroke={p}
              strokeOpacity="0.35"
              strokeWidth="1"
              strokeDasharray="4 3"
            />
            {/* Nucleus */}
            <circle cx="152" cy="68" r="24" fill={s} fillOpacity="0.2" stroke={s} strokeWidth="1.6" />
            <circle cx="152" cy="68" r="9" fill={s} fillOpacity="0.45" />
            {/* Mitochondria capsules */}
            <rect x="196" y="76" width="32" height="14" rx="7" transform="rotate(-18 212 83)" fill={p} fillOpacity="0.28" stroke={p} strokeWidth="1.2" />
            <rect x="92" y="84" width="28" height="12" rx="6" transform="rotate(22 106 90)" fill={p} fillOpacity="0.24" stroke={p} strokeWidth="1.2" />
            {/* mRNA wavy strand exiting nucleus */}
            <path d="M168 62 C188 52 198 70 218 58 S248 48 268 58" fill="none" stroke="#fde047" strokeWidth="2" strokeLinecap="round" />
            <circle cx="232" cy="54" r="3" fill="#fff" />
            <circle cx="194" cy="58" r="2.5" fill="#fde047" />
          </g>
        );

      case "jet":
        return (
          <g>
            {/* Outer nacelle cross-section */}
            <path d="M48 34 C96 22 220 26 276 48 L276 92 C220 114 96 118 48 106 Z" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.45)" strokeWidth="1.6" />
            {/* Inner core duct */}
            <path d="M98 48 H234 L268 60 V80 L234 92 H98 Z" fill={p} fillOpacity="0.16" stroke={p} strokeWidth="1.4" />
            {/* Intake fan blades */}
            <rect x="64" y="34" width="9" height="72" rx="2" fill={s} fillOpacity="0.7" />
            {/* Compressor stages */}
            {[112, 126, 140, 154, 168].map((x, idx) => (
              <rect key={x} x={x} y={48 + idx * 1.6} width="5" height={44 - idx * 3.2} rx="1" fill="rgba(226,232,240,0.68)" />
            ))}
            {/* Combustor glow */}
            <rect x="182" y="54" width="38" height="32" rx="6" fill={s} fillOpacity="0.35" stroke={s} strokeWidth="1.4" />
            {/* Turbine shaft */}
            <line x1="60" y1="70" x2="254" y2="70" stroke="#fff" strokeOpacity="0.65" strokeWidth="2.2" />
            {/* Airflow & exhaust streamlines */}
            <path d="M12 52 H56 M12 70 H56 M12 88 H56" stroke={p} strokeWidth="1.3" strokeOpacity="0.7" />
            <path d="M276 58 L310 52 M276 70 L314 70 M276 82 L310 88" stroke={s} strokeWidth="1.8" strokeDasharray="6 3" />
          </g>
        );

      case "circuit":
        return (
          <g>
            {/* PCB orthogonal traces */}
            <path d="M16 42 H74 L92 60 H124" fill="none" stroke={p} strokeWidth="1.8" />
            <path d="M16 70 H124" fill="none" stroke={p} strokeOpacity="0.65" strokeWidth="1.5" />
            <path d="M16 98 H74 L92 80 H124" fill="none" stroke={p} strokeWidth="1.8" />
            <path d="M196 56 H230 L248 38 H304" fill="none" stroke={s} strokeWidth="1.8" />
            <path d="M196 84 H230 L248 102 H304" fill="none" stroke={s} strokeWidth="1.8" />
            {/* IC chip package */}
            <rect x="124" y="42" width="72" height="56" rx="6" fill="rgba(15,23,42,0.9)" stroke={p} strokeWidth="1.8" />
            <rect x="136" y="54" width="48" height="32" rx="3" fill={p} fillOpacity="0.16" stroke={s} strokeOpacity="0.6" strokeWidth="1" />
            {/* IC pins */}
            {[50, 62, 74, 86].map((y) => (
              <g key={y}>
                <line x1="116" y1={y} x2="124" y2={y} stroke="rgba(255,255,255,0.6)" strokeWidth="2" />
                <line x1="196" y1={y} x2="204" y2={y} stroke="rgba(255,255,255,0.6)" strokeWidth="2" />
              </g>
            ))}
            {/* RF dipole wave */}
            <path d="M214 70 Q228 40 242 70 T270 70 T298 70" fill="none" stroke={s} strokeWidth="1.9" className="ls-pulse-line" />
            <circle cx="160" cy="70" r="4" fill={s} />
          </g>
        );

      case "ocean":
        return (
          <g>
            {/* Globe outline + lat/long graticule */}
            <circle cx="160" cy="70" r="48" fill={p} fillOpacity="0.1" stroke={p} strokeWidth="1.6" />
            <ellipse cx="160" cy="70" rx="26" ry="48" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
            <ellipse cx="160" cy="70" rx="48" ry="18" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
            <line x1="112" y1="70" x2="208" y2="70" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
            {/* Warm/cold current loops */}
            <path d="M88 52 C122 24 188 26 226 52" fill="none" stroke="#fb7185" strokeWidth="2.3" strokeLinecap="round" />
            <path d="M220 46 L226 52 L218 55" fill="none" stroke="#fb7185" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M234 90 C196 118 126 116 90 90" fill="none" stroke={s} strokeWidth="2.3" strokeLinecap="round" />
            <path d="M96 96 L90 90 L98 87" fill="none" stroke={s} strokeWidth="1.8" strokeLinecap="round" />
            <path d="M126 62 C148 48 176 52 192 68" fill="none" stroke={p} strokeWidth="1.6" strokeDasharray="4 3" />
            <circle cx="160" cy="70" r="3" fill="#fff" />
          </g>
        );

      case "orbit":
        return (
          <g>
            {/* Tilted elliptical orbits */}
            <ellipse cx="160" cy="70" rx="108" ry="30" transform="rotate(-14 160 70)" fill="none" stroke={p} strokeOpacity="0.48" strokeWidth="1.4" />
            <ellipse cx="160" cy="70" rx="74" ry="20" transform="rotate(18 160 70)" fill="none" stroke={s} strokeOpacity="0.55" strokeWidth="1.4" strokeDasharray="5 3" />
            {/* Central planet */}
            <circle cx="160" cy="70" r="18" fill={p} fillOpacity="0.28" stroke={p} strokeWidth="1.8" />
            <circle cx="160" cy="70" r="9" fill={s} fillOpacity="0.4" />
            {/* Lagrange crosshairs (L1-L4) */}
            {[
              [82, 89],
              [238, 51],
              [136, 40],
              [184, 100],
            ].map(([x, y], i) => (
              <g key={i}>
                <circle cx={x} cy={y} r="4.5" fill="none" stroke={s} strokeWidth="1.3" />
                <circle cx={x} cy={y} r="1.8" fill="#fff" />
              </g>
            ))}
            <text x="246" y="49" fontFamily="ui-monospace, monospace" fontSize="8" fill={s}>L2</text>
            <text x="64" y="92" fontFamily="ui-monospace, monospace" fontSize="8" fill={s}>L1</text>
          </g>
        );

      case "silicon":
        return (
          <g>
            {/* Die boundary */}
            <rect x="96" y="20" width="128" height="100" rx="6" fill="rgba(15,23,42,0.86)" stroke={p} strokeWidth="1.6" />
            {/* ALU/Cache/Core grid blocks */}
            {[
              [106, 30, 50, 26, p],
              [162, 30, 52, 26, p],
              [106, 62, 32, 48, s],
              [144, 62, 70, 22, p],
              [144, 90, 70, 20, s],
            ].map(([x, y, w, h, col], i) => (
              <rect
                key={i}
                x={Number(x)}
                y={Number(y)}
                width={Number(w)}
                height={Number(h)}
                rx="2.5"
                fill={String(col)}
                fillOpacity="0.18"
                stroke={String(col)}
                strokeOpacity="0.72"
                strokeWidth="1.2"
              />
            ))}
            {/* Horizontal data bus lanes */}
            <path d="M24 44 H96 M24 58 H96 M24 72 H96 M224 44 H296 M224 72 H296 M224 100 H296" stroke={p} strokeOpacity="0.55" strokeWidth="1.4" strokeDasharray="6 3" />
            <circle cx="131" cy="43" r="2.6" fill="#fff" />
            <circle cx="188" cy="43" r="2.6" fill={s} />
          </g>
        );

      case "molecule":
        return (
          <g>
            {/* Orbital probability lobes */}
            <ellipse cx="160" cy="42" rx="14" ry="26" fill={p} fillOpacity="0.16" stroke={p} strokeOpacity="0.65" strokeWidth="1.2" />
            <ellipse cx="160" cy="98" rx="14" ry="26" fill={p} fillOpacity="0.12" stroke={p} strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="3 3" />
            <ellipse cx="160" cy="70" rx="54" ry="18" transform="rotate(-18 160 70)" fill="none" stroke={s} strokeOpacity="0.48" strokeWidth="1.2" />
            {/* Tetrahedral bond lattice */}
            <line x1="160" y1="70" x2="112" y2="48" stroke="rgba(255,255,255,0.55)" strokeWidth="2" />
            <line x1="160" y1="70" x2="212" y2="46" stroke="rgba(255,255,255,0.55)" strokeWidth="2" />
            <line x1="160" y1="70" x2="122" y2="104" stroke="rgba(255,255,255,0.45)" strokeWidth="2" />
            <line x1="160" y1="70" x2="206" y2="102" stroke="rgba(255,255,255,0.45)" strokeWidth="2" />
            {/* Atom nodes */}
            <circle cx="160" cy="70" r="10" fill={s} fillOpacity="0.8" stroke="#fff" strokeWidth="1.4" />
            <circle cx="112" cy="48" r="6" fill={p} />
            <circle cx="212" cy="46" r="6" fill={p} />
            <circle cx="122" cy="104" r="5" fill={s} />
            <circle cx="206" cy="102" r="5" fill={s} />
          </g>
        );

      case "bridge":
        return (
          <g>
            {/* Towers */}
            <rect x="86" y="30" width="10" height="84" rx="1" fill="rgba(255,255,255,0.22)" stroke={p} strokeWidth="1.3" />
            <rect x="224" y="30" width="10" height="84" rx="1" fill="rgba(255,255,255,0.22)" stroke={p} strokeWidth="1.3" />
            {/* Parabolic main cables */}
            <path d="M18 96 Q56 64 91 34 Q160 100 229 34 Q264 64 302 96" fill="none" stroke={p} strokeWidth="2.4" />
            {/* Vertical hangers */}
            {[114, 134, 154, 174, 194, 212].map((x) => {
              const norm = (x - 160) / 69;
              const yTop = 67 - norm * norm * 32;
              return <line key={x} x1={x} y1={yTop} x2={x} y2="96" stroke={p} strokeOpacity="0.55" strokeWidth="1.1" />;
            })}
            {/* Deck truss */}
            <rect x="18" y="96" width="284" height="6" fill={s} fillOpacity="0.7" />
            {/* Load vector arrows */}
            <path d="M160 108 V126 M155 121 L160 126 L165 121" stroke={s} strokeWidth="1.6" fill="none" />
            <path d="M91 12 L91 26 M87 22 L91 26 L95 22" stroke="#facc15" strokeWidth="1.5" fill="none" />
            <path d="M229 12 L229 26 M225 22 L229 26 L233 22" stroke="#facc15" strokeWidth="1.5" fill="none" />
          </g>
        );

      case "city":
        return (
          <g>
            {/* Isometric skyline blocks */}
            <rect x="52" y="64" width="24" height="44" fill={p} fillOpacity="0.24" stroke={p} strokeWidth="1.2" />
            <rect x="82" y="42" width="28" height="66" fill={p} fillOpacity="0.34" stroke={p} strokeWidth="1.3" />
            <rect x="116" y="24" width="34" height="84" fill={s} fillOpacity="0.26" stroke={s} strokeWidth="1.5" />
            <rect x="156" y="50" width="26" height="58" fill={p} fillOpacity="0.28" stroke={p} strokeWidth="1.2" />
            <rect x="188" y="34" width="30" height="74" fill={s} fillOpacity="0.2" stroke={s} strokeWidth="1.3" />
            <rect x="224" y="58" width="26" height="50" fill={p} fillOpacity="0.22" stroke={p} strokeWidth="1.2" />
            <rect x="256" y="74" width="20" height="34" fill={p} fillOpacity="0.18" stroke={p} strokeWidth="1.1" />
            {/* Transit corridor arc */}
            <path d="M26 108 Q160 66 294 108" fill="none" stroke="#fde047" strokeWidth="1.5" strokeDasharray="5 3" />
            {/* Timeline axis */}
            <line x1="24" y1="122" x2="296" y2="122" stroke="rgba(255,255,255,0.45)" strokeWidth="1.3" />
            {[54, 108, 162, 216, 270].map((x) => (
              <circle key={x} cx={x} cy="122" r="2.8" fill={s} />
            ))}
          </g>
        );

      case "brain":
        return (
          <g>
            {/* Layered cortex silhouette */}
            <path
              d="M96 86 C80 84 74 66 86 54 C84 36 108 26 128 32 C142 18 176 20 190 34 C214 30 234 46 228 66 C242 78 232 98 210 98 H152 C142 108 122 108 112 96 Z"
              fill={p}
              fillOpacity="0.12"
              stroke={p}
              strokeWidth="1.6"
            />
            {/* Connectome fiber tracts */}
            <path d="M108 58 Q144 36 196 52" fill="none" stroke={s} strokeWidth="1.8" />
            <path d="M102 74 Q156 54 214 78" fill="none" stroke={p} strokeWidth="1.6" />
            <path d="M128 42 Q160 72 198 86" fill="none" stroke="#fde047" strokeWidth="1.3" strokeDasharray="4 3" />
            <path d="M138 88 Q166 64 196 52" fill="none" stroke={s} strokeOpacity="0.7" strokeWidth="1.3" />
            {/* Firing synaptic nodes */}
            {[
              [108, 58, s],
              [128, 42, p],
              [162, 54, "#fff"],
              [196, 52, s],
              [102, 74, p],
              [138, 88, "#fde047"],
              [214, 78, p],
            ].map(([x, y, col], i) => (
              <circle key={i} cx={Number(x)} cy={Number(y)} r={col === "#fff" ? 4 : 3.2} fill={String(col)} />
            ))}
          </g>
        );
    }
  })();

  return (
    <svg
      viewBox="0 0 320 140"
      className={large ? "ls-svg ls-svg-lg" : "ls-svg"}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`bp-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={theme.bgFrom} />
          <stop offset="100%" stopColor={theme.bgTo} />
        </linearGradient>
        <radialGradient id={`rad-${uid}`} cx="50%" cy="48%" r="55%">
          <stop offset="0%" stopColor={p} stopOpacity="0.22" />
          <stop offset="100%" stopColor={p} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="320" height="140" fill={`url(#bp-${uid})`} />
      <rect width="320" height="140" fill={`url(#rad-${uid})`} />
      {/* Technical blueprint grid */}
      <path
        d="M0 35H320M0 70H320M0 105H320M64 0V140M128 0V140M192 0V140M256 0V140"
        stroke="rgba(255,255,255,0.045)"
        strokeWidth="1"
      />
      {/* Corner ticks */}
      <path
        d="M10 18V10H18 M302 10H310V18 M10 122V130H18 M302 130H310V122"
        fill="none"
        stroke={p}
        strokeOpacity="0.35"
        strokeWidth="1.2"
      />
      {art}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Scoped Dark-Mode Obsidian Glassmorphism Styles                      */
/* ------------------------------------------------------------------ */

function LearningStudioStyles() {
  return (
    <style>{`
      .ls-root {
        position: relative;
        height: 100%;
        width: 100%;
        overflow-y: auto;
        overflow-x: hidden;
        background:
          radial-gradient(ellipse 68% 42% at 14% -4%, rgba(56, 189, 248, 0.14), transparent 62%),
          radial-gradient(ellipse 56% 36% at 86% 6%, rgba(168, 85, 247, 0.13), transparent 60%),
          radial-gradient(ellipse 50% 34% at 50% 100%, rgba(16, 185, 129, 0.08), transparent 65%),
          #070b14;
        color: #f1f5f9;
        font-family: var(--font-sans, ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif);
        box-sizing: border-box;
      }

      .ls-root::before {
        content: "";
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 540px;
        pointer-events: none;
        background-image:
          linear-gradient(rgba(255,255,255,0.024) 1px, transparent 1px),
          linear-gradient(90deg, rgba(255,255,255,0.024) 1px, transparent 1px);
        background-size: 48px 48px;
        mask-image: linear-gradient(to bottom, rgba(0,0,0,0.65), transparent 95%);
        z-index: 0;
      }

      .ls-inner {
        position: relative;
        z-index: 1;
        max-width: 1440px;
        margin: 0 auto;
        padding: 24px 28px 64px;
      }

      @media (max-width: 720px) {
        .ls-inner {
          padding: 16px 14px 48px;
        }
      }

      .ls-header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 18px;
        padding: 20px 22px;
        border-radius: 18px;
        background: rgba(12, 18, 32, 0.78);
        border: 1px solid rgba(255, 255, 255, 0.09);
        backdrop-filter: blur(18px);
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.36);
        margin-bottom: 28px;
      }

      .ls-brand {
        display: flex;
        align-items: center;
        gap: 14px;
        min-width: 0;
      }

      .ls-brand-icon {
        width: 48px;
        height: 48px;
        flex-shrink: 0;
        border-radius: 14px;
        display: grid;
        place-items: center;
        background: linear-gradient(135deg, rgba(56, 189, 248, 0.28), rgba(168, 85, 247, 0.28));
        border: 1px solid rgba(125, 211, 252, 0.38);
        color: #e0f2fe;
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.2), 0 8px 24px rgba(56,189,248,0.18);
      }

      .ls-title-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 10px;
      }

      .ls-title {
        margin: 0;
        font-size: 23px;
        line-height: 1.15;
        font-weight: 700;
        letter-spacing: -0.025em;
        color: #f8fafc;
      }

      .ls-count-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 11.5px;
        font-weight: 600;
        background: rgba(56, 189, 248, 0.12);
        border: 1px solid rgba(56, 189, 248, 0.3);
        color: #7dd3fc;
        font-variant-numeric: tabular-nums;
      }

      .ls-subtitle {
        margin: 5px 0 0;
        font-size: 13px;
        color: #94a3b8;
        line-height: 1.4;
      }

      .ls-header-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
      }

      .ls-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        height: 36px;
        padding: 0 13px;
        border-radius: 10px;
        font-size: 12.5px;
        font-weight: 600;
        border: 1px solid rgba(255, 255, 255, 0.11);
        background: rgba(255, 255, 255, 0.05);
        color: #e2e8f0;
        cursor: pointer;
        transition: background 140ms ease, border-color 140ms ease, transform 140ms ease, color 140ms ease;
        white-space: nowrap;
      }

      .ls-btn:hover {
        background: rgba(255, 255, 255, 0.1);
        border-color: rgba(255, 255, 255, 0.22);
      }

      .ls-btn:active {
        transform: translateY(1px);
      }

      .ls-btn-primary {
        background: linear-gradient(135deg, rgba(14, 165, 233, 0.92), rgba(79, 70, 229, 0.9));
        border-color: rgba(125, 211, 252, 0.45);
        color: #fff;
        box-shadow: 0 8px 20px rgba(14, 165, 233, 0.24);
      }

      .ls-btn-primary:hover {
        background: linear-gradient(135deg, rgba(56, 189, 248, 0.98), rgba(99, 102, 241, 0.96));
        border-color: rgba(186, 230, 253, 0.65);
      }

      .ls-btn-success {
        background: rgba(16, 185, 129, 0.2);
        border-color: rgba(52, 211, 153, 0.5);
        color: #a7f3d0;
      }

      .ls-btn-star {
        background: rgba(245, 158, 11, 0.16);
        border-color: rgba(251, 191, 36, 0.45);
        color: #fde68a;
      }

      .ls-btn-star:hover {
        background: rgba(245, 158, 11, 0.26);
        border-color: rgba(252, 211, 77, 0.65);
      }

      .ls-btn-sm {
        height: 32px;
        padding: 0 11px;
        font-size: 12px;
        border-radius: 9px;
      }

      .ls-section-head {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        justify-content: space-between;
        gap: 12px;
        margin: 0 0 14px;
      }

      .ls-eyebrow {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.09em;
        color: #7dd3fc;
        margin-bottom: 4px;
      }

      .ls-section-title {
        margin: 0;
        font-size: 19px;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: #f8fafc;
      }

      .ls-section-note {
        font-size: 12.5px;
        color: #94a3b8;
        font-variant-numeric: tabular-nums;
      }

      /* Live hero grid */
      .ls-live-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 16px;
        margin-bottom: 36px;
      }

      @media (max-width: 960px) {
        .ls-live-grid {
          grid-template-columns: minmax(0, 1fr);
        }
      }

      .ls-live-card {
        display: flex;
        flex-direction: column;
        border-radius: 16px;
        overflow: hidden;
        background: rgba(13, 19, 34, 0.78);
        border: 1px solid rgba(255, 255, 255, 0.08);
        backdrop-filter: blur(14px);
        transition: border-color 180ms ease, transform 180ms ease, box-shadow 180ms ease;
      }

      .ls-live-card:hover {
        border-color: rgba(255, 255, 255, 0.2);
        transform: translateY(-2px);
        box-shadow: 0 22px 44px rgba(0, 0, 0, 0.42);
      }

      .ls-preview-wrap {
        position: relative;
        width: 100%;
        aspect-ratio: 360 / 156;
        overflow: hidden;
        border-bottom: 1px solid rgba(255, 255, 255, 0.07);
        background: #060a12;
      }

      .ls-bp-preview-wrap {
        position: relative;
        width: 100%;
        aspect-ratio: 320 / 140;
        overflow: hidden;
        border-bottom: 1px solid rgba(255, 255, 255, 0.07);
        background: #060a12;
      }

      .ls-svg {
        display: block;
        width: 100%;
        height: 100%;
      }

      .ls-svg-lg {
        height: auto;
        aspect-ratio: 320 / 140;
        border-radius: 12px;
        border: 1px solid rgba(255, 255, 255, 0.1);
      }

      .ls-preview-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 8px 12px;
        background: rgba(7, 11, 20, 0.92);
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      }

      .ls-overlay-top {
        position: absolute;
        top: 10px;
        left: 10px;
        right: 10px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        pointer-events: none;
      }

      .ls-overlay-top > * {
        pointer-events: auto;
      }

      .ls-badge {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 3px 9px;
        border-radius: 999px;
        font-size: 10.5px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        backdrop-filter: blur(10px);
        background: rgba(7, 11, 20, 0.72);
        border: 1px solid rgba(255, 255, 255, 0.16);
        color: #f1f5f9;
      }

      .ls-dot {
        width: 6px;
        height: 6px;
        border-radius: 999px;
        flex-shrink: 0;
      }

      .ls-dot-live {
        animation: ls-pulse 2s ease-in-out infinite;
      }

      @keyframes ls-pulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.55; transform: scale(0.84); }
      }

      .ls-ping-dot {
        transform-box: fill-box;
        transform-origin: center;
        animation: ls-svg-pulse 2.2s ease-in-out infinite;
      }

      @keyframes ls-svg-pulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.45; transform: scale(1.4); }
      }

      .ls-pulse-line {
        stroke-dasharray: 260;
        stroke-dashoffset: 0;
        animation: ls-dash 6s linear infinite;
      }

      @keyframes ls-dash {
        0% { stroke-dashoffset: 260; }
        50% { stroke-dashoffset: 0; }
        100% { stroke-dashoffset: -260; }
      }

      .ls-live-body {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 16px 18px 18px;
        flex: 1;
      }

      .ls-live-title {
        margin: 0;
        font-size: 17px;
        font-weight: 700;
        letter-spacing: -0.015em;
        color: #f8fafc;
      }

      .ls-live-subtitle {
        margin: 2px 0 0;
        font-size: 12.5px;
        color: #cbd5e1;
      }

      .ls-live-desc {
        margin: 0;
        font-size: 12.5px;
        line-height: 1.5;
        color: #94a3b8;
      }

      .ls-chip-row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }

      .ls-chip {
        display: inline-flex;
        align-items: center;
        padding: 3px 8px;
        border-radius: 7px;
        font-size: 11px;
        font-weight: 500;
        background: rgba(255, 255, 255, 0.045);
        border: 1px solid rgba(255, 255, 255, 0.08);
        color: #cbd5e1;
      }

      .ls-glb-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 6px 9px;
        border-radius: 8px;
        background: rgba(2, 6, 23, 0.65);
        border: 1px solid rgba(255, 255, 255, 0.08);
      }

      .ls-glb-path {
        font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
        font-size: 10.5px;
        color: #94a3b8;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        min-width: 0;
      }

      .ls-icon-btn {
        display: inline-grid;
        place-items: center;
        width: 26px;
        height: 26px;
        flex-shrink: 0;
        border-radius: 7px;
        border: 1px solid rgba(255, 255, 255, 0.1);
        background: rgba(255, 255, 255, 0.05);
        color: #cbd5e1;
        cursor: pointer;
        transition: background 140ms ease, color 140ms ease;
      }

      .ls-icon-btn:hover {
        background: rgba(255, 255, 255, 0.12);
        color: #fff;
      }

      .ls-card-actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
        margin-top: auto;
        padding-top: 4px;
      }

      /* Controls bar */
      .ls-controls {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 14px 16px;
        border-radius: 14px;
        background: rgba(12, 18, 32, 0.72);
        border: 1px solid rgba(255, 255, 255, 0.08);
        backdrop-filter: blur(14px);
        margin-bottom: 18px;
      }

      .ls-pill-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 7px;
      }

      .ls-filter-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 31px;
        padding: 0 12px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 600;
        border: 1px solid rgba(255, 255, 255, 0.1);
        background: rgba(255, 255, 255, 0.035);
        color: #cbd5e1;
        cursor: pointer;
        transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
      }

      .ls-filter-pill:hover {
        background: rgba(255, 255, 255, 0.08);
        color: #fff;
      }

      .ls-filter-pill-active {
        background: rgba(56, 189, 248, 0.18);
        border-color: rgba(56, 189, 248, 0.52);
        color: #e0f2fe;
      }

      .ls-filter-pill-star-active {
        background: rgba(245, 158, 11, 0.2);
        border-color: rgba(251, 191, 36, 0.55);
        color: #fef3c7;
      }

      .ls-controls-row2 {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }

      .ls-search-wrap {
        position: relative;
        flex: 1 1 260px;
        max-width: 420px;
      }

      .ls-search-icon {
        position: absolute;
        left: 11px;
        top: 50%;
        transform: translateY(-50%);
        color: #64748b;
        pointer-events: none;
      }

      .ls-search {
        width: 100%;
        height: 35px;
        padding: 0 32px 0 34px;
        border-radius: 9px;
        border: 1px solid rgba(255, 255, 255, 0.1);
        background: rgba(2, 6, 23, 0.65);
        color: #f1f5f9;
        font-size: 12.5px;
        outline: none;
        box-sizing: border-box;
      }

      .ls-search::placeholder {
        color: #64748b;
      }

      .ls-search:focus {
        border-color: rgba(56, 189, 248, 0.55);
        box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.14);
      }

      .ls-search-clear {
        position: absolute;
        right: 6px;
        top: 50%;
        transform: translateY(-50%);
        width: 22px;
        height: 22px;
        border-radius: 6px;
        border: none;
        background: transparent;
        color: #94a3b8;
        cursor: pointer;
        display: grid;
        place-items: center;
      }

      .ls-search-clear:hover {
        background: rgba(255,255,255,0.08);
        color: #fff;
      }

      .ls-right-controls {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
      }

      .ls-seg {
        display: inline-flex;
        padding: 2px;
        border-radius: 9px;
        background: rgba(2, 6, 23, 0.6);
        border: 1px solid rgba(255, 255, 255, 0.08);
      }

      .ls-seg-btn {
        height: 29px;
        padding: 0 10px;
        border-radius: 7px;
        border: none;
        background: transparent;
        color: #94a3b8;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        transition: background 140ms ease, color 140ms ease;
      }

      .ls-seg-btn:hover {
        color: #e2e8f0;
      }

      .ls-seg-btn-active {
        background: rgba(255, 255, 255, 0.11);
        color: #f8fafc;
      }

      .ls-select {
        height: 33px;
        padding: 0 10px;
        border-radius: 9px;
        border: 1px solid rgba(255, 255, 255, 0.1);
        background: rgba(2, 6, 23, 0.72);
        color: #e2e8f0;
        font-size: 12px;
        font-weight: 600;
        outline: none;
        cursor: pointer;
      }

      /* Blueprint Cards Grid */
      .ls-bp-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 16px;
      }

      @media (max-width: 1180px) {
        .ls-bp-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }

      @media (max-width: 720px) {
        .ls-bp-grid {
          grid-template-columns: minmax(0, 1fr);
        }
      }

      .ls-bp-card {
        display: flex;
        flex-direction: column;
        border-radius: 15px;
        overflow: hidden;
        background: rgba(13, 19, 34, 0.74);
        border: 1px solid rgba(255, 255, 255, 0.08);
        backdrop-filter: blur(12px);
        transition: border-color 180ms ease, transform 180ms ease, box-shadow 180ms ease;
      }

      .ls-bp-card:hover {
        border-color: rgba(255, 255, 255, 0.22);
        transform: translateY(-2px);
        box-shadow: 0 18px 36px rgba(0, 0, 0, 0.38);
      }

      .ls-bp-card-starred {
        border-color: rgba(251, 191, 36, 0.42);
        box-shadow: 0 0 0 1px rgba(251, 191, 36, 0.12);
      }

      .ls-star-fab {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        height: 26px;
        padding: 0 8px;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.2);
        background: rgba(7, 11, 20, 0.76);
        backdrop-filter: blur(8px);
        color: #cbd5e1;
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
        transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
        font-variant-numeric: tabular-nums;
      }

      .ls-star-fab:hover {
        border-color: rgba(251, 191, 36, 0.65);
        color: #fde68a;
      }

      .ls-star-fab-active {
        background: rgba(245, 158, 11, 0.28);
        border-color: rgba(251, 191, 36, 0.7);
        color: #fef3c7;
      }

      .ls-bp-body {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 14px 15px 15px;
        flex: 1;
      }

      .ls-bp-meta {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }

      .ls-domain-label {
        font-size: 10.5px;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: #94a3b8;
      }

      .ls-code-tag {
        font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
        font-size: 10px;
        color: #64748b;
      }

      .ls-bp-title {
        margin: 0;
        font-size: 15.5px;
        font-weight: 700;
        letter-spacing: -0.015em;
        color: #f8fafc;
        line-height: 1.25;
      }

      .ls-bp-tagline {
        margin: 3px 0 0;
        font-size: 12px;
        line-height: 1.45;
        color: #94a3b8;
      }

      .ls-metrics-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px;
      }

      .ls-metric-chip {
        padding: 6px 7px;
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.035);
        border: 1px solid rgba(255, 255, 255, 0.07);
        min-width: 0;
      }

      .ls-metric-label {
        font-size: 9.5px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #64748b;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .ls-metric-val {
        margin-top: 2px;
        font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
        font-size: 11px;
        font-weight: 700;
        color: #e2e8f0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .ls-line-list {
        display: flex;
        flex-direction: column;
        gap: 5px;
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .ls-line-item {
        display: flex;
        align-items: flex-start;
        gap: 7px;
        font-size: 11.5px;
        line-height: 1.4;
        color: #cbd5e1;
      }

      .ls-line-dot {
        width: 5px;
        height: 5px;
        border-radius: 999px;
        margin-top: 6px;
        flex-shrink: 0;
      }

      .ls-bp-footer {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 8px;
        margin-top: auto;
        padding-top: 4px;
      }

      /* Empty state */
      .ls-empty {
        padding: 46px 20px;
        text-align: center;
        border-radius: 16px;
        background: rgba(12, 18, 32, 0.7);
        border: 1px dashed rgba(255, 255, 255, 0.14);
        color: #94a3b8;
      }

      /* Slide-over drawer */
      .ls-backdrop {
        position: fixed;
        inset: 0;
        z-index: 60;
        background: rgba(3, 6, 14, 0.68);
        backdrop-filter: blur(5px);
        display: flex;
        justify-content: flex-end;
      }

      .ls-drawer {
        width: min(560px, 100%);
        height: 100%;
        display: flex;
        flex-direction: column;
        background: rgba(9, 14, 26, 0.97);
        border-left: 1px solid rgba(255, 255, 255, 0.12);
        box-shadow: -24px 0 60px rgba(0, 0, 0, 0.55);
      }

      .ls-drawer-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        padding: 18px 20px 14px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.09);
      }

      .ls-drawer-scroll {
        flex: 1;
        overflow-y: auto;
        padding: 18px 20px 26px;
        display: flex;
        flex-direction: column;
        gap: 18px;
      }

      .ls-drawer-foot {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 10px;
        padding: 14px 20px;
        border-top: 1px solid rgba(255, 255, 255, 0.09);
        background: rgba(7, 11, 20, 0.92);
      }

      .ls-block-title {
        display: flex;
        align-items: center;
        gap: 7px;
        margin: 0 0 8px;
        font-size: 11.5px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.07em;
        color: #94a3b8;
      }

      .ls-panel {
        padding: 12px 14px;
        border-radius: 11px;
        background: rgba(255, 255, 255, 0.035);
        border: 1px solid rgba(255, 255, 255, 0.08);
      }

      .ls-flow-item {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        padding: 9px 11px;
        border-radius: 9px;
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(255, 255, 255, 0.07);
        font-size: 12.5px;
        line-height: 1.45;
        color: #e2e8f0;
      }

      .ls-source-card {
        display: flex;
        flex-direction: column;
        gap: 5px;
        padding: 11px 12px;
        border-radius: 10px;
        background: rgba(2, 6, 23, 0.55);
        border: 1px solid rgba(255, 255, 255, 0.09);
        text-decoration: none;
        color: inherit;
        transition: border-color 140ms ease, background 140ms ease;
      }

      .ls-source-card:hover {
        border-color: rgba(56, 189, 248, 0.45);
        background: rgba(14, 165, 233, 0.08);
      }

      /* Brief preview modal */
      .ls-modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 70;
        background: rgba(3, 6, 14, 0.72);
        backdrop-filter: blur(6px);
        display: grid;
        place-items: center;
        padding: 18px;
      }

      .ls-modal {
        width: min(760px, 100%);
        max-height: min(86vh, 780px);
        display: flex;
        flex-direction: column;
        border-radius: 16px;
        overflow: hidden;
        background: rgba(10, 15, 28, 0.98);
        border: 1px solid rgba(255, 255, 255, 0.13);
        box-shadow: 0 30px 70px rgba(0, 0, 0, 0.65);
      }

      .ls-modal-scroll {
        flex: 1;
        overflow-y: auto;
        padding: 16px 20px;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }

      .ls-pre {
        margin: 0;
        padding: 14px;
        border-radius: 11px;
        background: rgba(2, 6, 23, 0.85);
        border: 1px solid rgba(255, 255, 255, 0.09);
        color: #cbd5e1;
        font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
        font-size: 11.5px;
        line-height: 1.55;
        white-space: pre-wrap;
        word-break: break-word;
      }

      .ls-queue-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 7px 10px;
        border-radius: 9px;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(255, 255, 255, 0.08);
      }

      .ls-toast {
        position: fixed;
        bottom: 20px;
        right: 22px;
        z-index: 80;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 10px 15px;
        border-radius: 999px;
        background: rgba(10, 18, 32, 0.96);
        border: 1px solid rgba(52, 211, 153, 0.45);
        color: #d1fae5;
        font-size: 12.5px;
        font-weight: 600;
        box-shadow: 0 14px 36px rgba(0, 0, 0, 0.5);
        backdrop-filter: blur(12px);
      }
    `}</style>
  );
}

/* ------------------------------------------------------------------ */
/* Main Learning Studio Hub Page                                       */
/* ------------------------------------------------------------------ */

const WordsPage = dynamic(() => import("@/features/terms/WordsPage").then((m) => m.WordsPage), { ssr: false });

/** 📖 TERMTABS: the studio's two sides, Models and Words. */
export function LearningHubPage(props: RouteProps) {
  const words = useWordsShown();
  const tabs = (
    <div role="tablist" aria-label="Learning Studio" style={{ display: "flex", gap: 8, marginBottom: 14 }}>
      {([["models", "Models", !words], ["words", "Words", words]] as const).map(([id, name, on]) => (
        <button key={id} type="button" role="tab" aria-selected={on} data-learn-tab={id} className={`ls-btn ${on ? "ls-btn-primary" : ""}`} onClick={() => showWords(id === "words")}>{name}</button>
      ))}
    </div>
  );
  return words
    ? <div className="ls-root" onWheel={(e) => e.stopPropagation()}><LearningStudioStyles /><div className="ls-inner">{tabs}<WordsPage /></div></div>
    : <ModelsSide {...props} tabs={tabs} />;
}

function ModelsSide({ tabs }: RouteProps & { tabs: React.ReactNode }) {
  const [starredIds, setStarredIds] = React.useState<string[]>([]);
  const [hydrated, setHydrated] = React.useState(false);

  const [domainFilter, setDomainFilter] = React.useState<DomainFilter>("ALL");
  const [complexityFilter, setComplexityFilter] = React.useState<ComplexityFilter>("ALL");
  const [sortMode, setSortMode] = React.useState<SortMode>("priority");
  const [query, setQuery] = React.useState("");

  const [activeConceptId, setActiveConceptId] = React.useState<string | null>(null);
  const [briefModalOpen, setBriefModalOpen] = React.useState(false);

  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [toastMsg, setToastMsg] = React.useState<string | null>(null);
  const toastTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const showNotice = React.useCallback((message: string, key?: string) => {
    setToastMsg(message);
    if (key) setCopiedKey(key);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
      setCopiedKey(null);
    }, 2400);
  }, []);

  React.useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // SSR-safe localStorage load
  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STARRED_STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          /* A star asks for something to be built, so a blueprint that is live now leaves the queue. */
          const validIds = new Set(NEXT_LEARNING_CONCEPTS.map((c) => c.id));
          const cleaned = parsed.filter(
            (id): id is string => typeof id === "string" && validIds.has(id)
          );
          setStarredIds(Array.from(new Set(cleaned)));
        }
      }
    } catch {
      // Ignore storage access errors
    } finally {
      setHydrated(true);
    }
  }, []);

  // Persist starredIds after hydration
  React.useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STARRED_STORAGE_KEY, JSON.stringify(starredIds));
    } catch {
      // Ignore quota/access errors
    }
  }, [starredIds, hydrated]);

  // Escape key closes drawer or brief modal
  React.useEffect(() => {
    if (!activeConceptId && !briefModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (briefModalOpen) {
        setBriefModalOpen(false);
        return;
      }
      if (activeConceptId) {
        setActiveConceptId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeConceptId, briefModalOpen]);

  const conceptById = React.useMemo(() => {
    const map = new Map<string, FutureLearningConcept>();
    for (const c of FUTURE_LEARNING_CONCEPTS) map.set(c.id, c);
    return map;
  }, []);

  const starredSet = React.useMemo(() => new Set(starredIds), [starredIds]);

  const domainCounts = React.useMemo(() => {
    const counts = new Map<LearningDomain, number>();
    for (const d of LEARNING_DOMAINS) counts.set(d, 0);
    for (const c of FUTURE_LEARNING_CONCEPTS) {
      counts.set(c.domain, (counts.get(c.domain) ?? 0) + 1);
    }
    return counts;
  }, []);

  const toggleStar = React.useCallback((id: string) => {
    setStarredIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const moveStarred = React.useCallback((id: string, dir: -1 | 1) => {
    setStarredIds((prev) => {
      const idx = prev.indexOf(id);
      if (idx < 0) return prev;
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[idx]!;
      copy[idx] = copy[nextIdx]!;
      copy[nextIdx] = temp;
      return copy;
    });
  }, []);

  const filteredConcepts = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = FUTURE_LEARNING_CONCEPTS.filter((concept) => {
      if (domainFilter === "STARRED" && !starredSet.has(concept.id)) return false;
      if (
        domainFilter !== "ALL" &&
        domainFilter !== "STARRED" &&
        concept.domain !== domainFilter
      ) {
        return false;
      }
      /* "Ready Next" and its neighbours sort what is left to build. */
      if (complexityFilter !== "ALL" && (concept.complexity !== complexityFilter || liveModuleFor(concept))) {
        return false;
      }
      if (q) {
        const hay = [
          concept.title,
          concept.tagline,
          concept.summary,
          concept.domain,
          ...concept.interactiveLines,
          ...concept.estimatedSystems,
          ...concept.dataSources.flatMap((ds) => [ds.name, ds.agency, ds.what]),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortMode === "priority") {
        const ai = starredIds.indexOf(a.id);
        const bi = starredIds.indexOf(b.id);
        const aStar = ai >= 0;
        const bStar = bi >= 0;
        if (aStar && bStar) return ai - bi;
        if (aStar) return -1;
        if (bStar) return 1;
        const built = Number(!!liveModuleFor(a)) - Number(!!liveModuleFor(b));
        if (built !== 0) return built;
        return COMPLEXITY_RANK[a.complexity] - COMPLEXITY_RANK[b.complexity];
      }
      if (sortMode === "complexity") {
        const diff = COMPLEXITY_RANK[a.complexity] - COMPLEXITY_RANK[b.complexity];
        return diff !== 0 ? diff : a.title.localeCompare(b.title);
      }
      if (sortMode === "domain") {
        const diff = a.domain.localeCompare(b.domain);
        return diff !== 0 ? diff : a.title.localeCompare(b.title);
      }
      return a.title.localeCompare(b.title);
    });
    return sorted;
  }, [domainFilter, complexityFilter, query, sortMode, starredSet, starredIds]);

  const activeConcept = activeConceptId ? conceptById.get(activeConceptId) ?? null : null;
  const generatedBrief = React.useMemo(
    () => formatCoordinatorBrief(starredIds),
    [starredIds]
  );

  const hasActiveFilters =
    domainFilter !== "ALL" || complexityFilter !== "ALL" || query.trim().length > 0;

  const resetFilters = () => {
    setDomainFilter("ALL");
    setComplexityFilter("ALL");
    setQuery("");
  };

  const handleCopyBrief = async () => {
    const ok = await copyTextSafe(generatedBrief);
    if (ok) {
      showNotice(
        starredIds.length > 0
          ? `Copied build brief for ${starredIds.length} starred blueprint${starredIds.length === 1 ? "" : "s"}`
          : "Copied coordinator build brief",
        "header-brief"
      );
    } else {
      setBriefModalOpen(true);
    }
  };

  const handleCopySingleBrief = async (concept: FutureLearningConcept) => {
    const text = formatCoordinatorBrief([concept.id]);
    const ok = await copyTextSafe(text);
    if (ok) {
      showNotice(`Copied blueprint brief: ${concept.title}`, `single-${concept.id}`);
    }
  };

  const handleCopyGlb = async (mod: LiveLearningModule) => {
    if (!mod.glbPath) return;
    const ok = await copyTextSafe(mod.glbPath);
    if (ok) {
      showNotice(`Copied GLB path for ${mod.title}`, `glb-${mod.id}`);
    }
  };

  return (
    <div className="ls-root" onWheel={(e) => e.stopPropagation()}>
      <LearningStudioStyles />

      <div className="ls-inner">
        {tabs}
        {/* Studio Header Bar */}
        <header className="ls-header">
          <div className="ls-brand">
            <div className="ls-brand-icon">
              <GraduationCap size={24} strokeWidth={1.9} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="ls-title-row">
                <h1 className="ls-title">Builder Learning Studio</h1>
                <span className="ls-count-pill">
                  <Sparkles size={12} />
                  {LIVE_LEARNING_MODULES.length} Live Modules · {NEXT_LEARNING_CONCEPTS.length} Next-Gen Blueprints
                </span>
              </div>
              <p className="ls-subtitle">
                Interactive 3D learning sandboxes, live sourced research papers, and a priority queue for what to build next.
              </p>
            </div>
          </div>

          <div className="ls-header-actions">
            <button
              type="button"
              className="ls-btn"
              onClick={() => openResearchPaper("learning-models-roadmap")}
              title="Open the Learning Models Roadmap as a floating research paper"
            >
              <BookOpen size={14} />
              Roadmap Paper
            </button>

            <button
              type="button"
              className={`ls-btn ${domainFilter === "STARRED" ? "ls-btn-star" : ""}`}
              onClick={() =>
                setDomainFilter((prev) => (prev === "STARRED" ? "ALL" : "STARRED"))
              }
              title="Toggle starred queue view"
            >
              <Star
                size={14}
                fill={starredIds.length > 0 ? "#fbbf24" : "none"}
                color={starredIds.length > 0 ? "#fbbf24" : "currentColor"}
              />
              Starred Queue ({starredIds.length})
            </button>

            <button
              type="button"
              className="ls-btn"
              onClick={() => setBriefModalOpen(true)}
              title="Preview and reorder the generated build brief"
            >
              <FileText size={14} />
              Preview Brief
            </button>

            <button
              type="button"
              className={`ls-btn ${copiedKey === "header-brief" ? "ls-btn-success" : "ls-btn-primary"}`}
              onClick={() => void handleCopyBrief()}
            >
              {copiedKey === "header-brief" ? <Check size={14} /> : <ClipboardCopy size={14} />}
              {copiedKey === "header-brief" ? "Copied Brief!" : "Copy Build Brief"}
            </button>
          </div>
        </header>

        {/* Section 1 — Live Now Hero Grid */}
        <section aria-labelledby="ls-live-heading">
          <div className="ls-section-head">
            <div>
              <div className="ls-eyebrow">
                <span className="ls-dot ls-dot-live" style={{ background: "#34d399" }} />
                Active Workspace Sandboxes
              </div>
              <h2 id="ls-live-heading" className="ls-section-title">
                Live Now
              </h2>
            </div>
            <div className="ls-section-note">
              Launch in a closable Builder tab or dock its sourced paper alongside the 3D scene.
            </div>
          </div>

          <div className="ls-live-grid">
            {LIVE_LEARNING_MODULES.map((mod) => {
              const isResearch = mod.status === "LIVE RESEARCH";
              const glbLabel = mod.glbPath?.replaceAll("\\", "/").replace(/^.*\/LanternLive\//i, "");
              const glbCopied = copiedKey === `glb-${mod.id}`;
              return (
                <article key={mod.id} className="ls-live-card">
                  <div className="ls-preview-bar" data-ls-preview-bar="">
                    <span
                      className="ls-badge"
                      style={{
                        borderColor: isResearch
                          ? "rgba(192,132,252,0.48)"
                          : "rgba(52,211,153,0.48)",
                        color: isResearch ? "#e9d5ff" : "#a7f3d0",
                      }}
                    >
                      <span
                        className="ls-dot ls-dot-live"
                        style={{ background: isResearch ? "#c084fc" : "#34d399" }}
                      />
                      {mod.status}
                    </span>
                    <span className="ls-badge" style={{ color: "#cbd5e1" }}>
                      {mod.badge}
                    </span>
                  </div>
                  <div className="ls-preview-wrap">
                    <LiveModulePreview mod={mod} />
                  </div>

                  <div className="ls-live-body">
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <span className="ls-domain-label" style={{ color: mod.accent }}>
                        {mod.domain}
                      </span>
                      <span className="ls-code-tag">{mod.route}</span>
                    </div>

                    <div>
                      <h3 className="ls-live-title">{mod.title}</h3>
                      <p className="ls-live-subtitle">{mod.subtitle}</p>
                    </div>

                    <p className="ls-live-desc">{mod.description}</p>

                    <div className="ls-chip-row">
                      {mod.highlights.slice(0, 4).map((hl) => (
                        <span key={hl} className="ls-chip">
                          {hl}
                        </span>
                      ))}
                    </div>

                    {mod.glbPath && (
                      <div className="ls-glb-row">
                        <span className="ls-glb-path" title={glbLabel}>
                          GLB: {glbLabel}
                        </span>
                        <button
                          type="button"
                          className="ls-icon-btn"
                          onClick={() => void handleCopyGlb(mod)}
                          title="Copy GLB path"
                          aria-label={`Copy GLB path for ${mod.title}`}
                        >
                          {glbCopied ? (
                            <Check size={13} color="#34d399" />
                          ) : (
                            <ClipboardCopy size={13} />
                          )}
                        </button>
                      </div>
                    )}

                    <div className="ls-card-actions">
                      <button
                        type="button"
                        className="ls-btn ls-btn-primary"
                        onClick={() => openPage(mod.route)}
                      >
                        <Play size={13} />
                        Launch in Workspace
                      </button>
                      <button
                        type="button"
                        className="ls-btn"
                        onClick={() => openResearchPaper(mod.reportId)}
                      >
                        <BookOpen size={13} />
                        Floating Paper
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Section 2 — Next-Gen Learning Models Conceptualizer */}
        <section aria-labelledby="ls-concepts-heading">
          <div className="ls-section-head">
            <div>
              <div className="ls-eyebrow" style={{ color: "#c084fc" }}>
                <Compass size={12} />
                Architecture &amp; Priority Planner
              </div>
              <h2 id="ls-concepts-heading" className="ls-section-title">
                Next-Gen Learning Models Conceptualizer
              </h2>
            </div>
            <div className="ls-section-note">
              Showing {filteredConcepts.length} of {FUTURE_LEARNING_CONCEPTS.length} blueprints · {NEXT_LEARNING_CONCEPTS.length} still to build
              {starredIds.length > 0 ? ` · ${starredIds.length} queued for next sprint` : " · Star blueprints to build a sprint brief"}
            </div>
          </div>

          {/* Controls Bar */}
          <div className="ls-controls">
            <div className="ls-pill-row" role="tablist" aria-label="Filter blueprints by domain">
              <button
                type="button"
                className={`ls-filter-pill ${domainFilter === "ALL" ? "ls-filter-pill-active" : ""}`}
                onClick={() => setDomainFilter("ALL")}
              >
                All ({FUTURE_LEARNING_CONCEPTS.length})
              </button>

              {LEARNING_DOMAINS.map((domain) => (
                <button
                  key={domain}
                  type="button"
                  className={`ls-filter-pill ${domainFilter === domain ? "ls-filter-pill-active" : ""}`}
                  onClick={() => setDomainFilter(domain)}
                >
                  {domain} ({domainCounts.get(domain) ?? 0})
                </button>
              ))}

              <button
                type="button"
                className={`ls-filter-pill ${domainFilter === "STARRED" ? "ls-filter-pill-star-active" : ""}`}
                onClick={() =>
                  setDomainFilter((prev) => (prev === "STARRED" ? "ALL" : "STARRED"))
                }
              >
                <Star
                  size={12}
                  fill={starredIds.length > 0 ? "#fbbf24" : "none"}
                  color={starredIds.length > 0 ? "#fbbf24" : "currentColor"}
                />
                Starred Only ({starredIds.length})
              </button>
            </div>

            <div className="ls-controls-row2">
              <div className="ls-search-wrap">
                <Search size={14} className="ls-search-icon" />
                <input
                  type="search"
                  className="ls-search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search models, interactive lines, NASA/USGS/NOAA sources..."
                  aria-label="Search next-gen learning blueprints"
                />
                {query && (
                  <button
                    type="button"
                    className="ls-search-clear"
                    onClick={() => setQuery("")}
                    aria-label="Clear search"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              <div className="ls-right-controls">
                <div className="ls-seg" role="group" aria-label="Filter by complexity">
                  {COMPLEXITY_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      className={`ls-seg-btn ${complexityFilter === opt ? "ls-seg-btn-active" : ""}`}
                      onClick={() => setComplexityFilter(opt)}
                    >
                      {opt === "ALL" ? "All" : opt}
                    </button>
                  ))}
                </div>

                <select
                  className="ls-select"
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  aria-label="Sort blueprints"
                >
                  <option value="priority">Sort: Priority / Starred First</option>
                  <option value="complexity">Sort: Complexity</option>
                  <option value="domain">Sort: Domain</option>
                  <option value="title">Sort: Title (A–Z)</option>
                </select>

                {hasActiveFilters && (
                  <button
                    type="button"
                    className="ls-btn ls-btn-sm"
                    onClick={resetFilters}
                  >
                    <RotateCcw size={12} />
                    Reset
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Blueprint Grid */}
          {filteredConcepts.length === 0 ? (
            <div className="ls-empty">
              <FlaskConical size={28} style={{ opacity: 0.55, marginBottom: 10 }} />
              <div style={{ fontSize: 15, fontWeight: 600, color: "#e2e8f0", marginBottom: 4 }}>
                No blueprints match these filters
              </div>
              <div style={{ fontSize: 12.5, marginBottom: 14 }}>
                {domainFilter === "STARRED"
                  ? "Star a few next-gen blueprints to assemble your priority build queue."
                  : "Try widening your search text, domain, or complexity filter."}
              </div>
              <button type="button" className="ls-btn" onClick={resetFilters}>
                <RotateCcw size={13} />
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="ls-bp-grid">
              {filteredConcepts.map((concept) => {
                const live = liveModuleFor(concept);
                const cStyle = live ? LIVE_STYLE : getComplexityStyle(concept.complexity);
                const starIdx = starredIds.indexOf(concept.id);
                const isStarred = starIdx >= 0;

                return (
                  <article
                    key={concept.id}
                    className={`ls-bp-card ${isStarred ? "ls-bp-card-starred" : ""}`}
                  >
                    <div className="ls-bp-preview-wrap">
                      <button
                        type="button"
                        onClick={() => setActiveConceptId(concept.id)}
                        aria-label={`Inspect blueprint for ${concept.title}`}
                        style={{
                          display: "block",
                          width: "100%",
                          height: "100%",
                          padding: 0,
                          margin: 0,
                          border: "none",
                          background: "transparent",
                          cursor: "pointer",
                        }}
                      >
                        <BlueprintGlyphPreview theme={concept.previewTheme} />
                      </button>
                      <div className="ls-overlay-top">
                        <span
                          className="ls-badge"
                          style={{
                            background: cStyle.bg,
                            borderColor: cStyle.border,
                            color: cStyle.text,
                          }}
                        >
                          <span className="ls-dot" style={{ background: cStyle.dot }} />
                          {live ? "Live now" : concept.complexity}
                        </span>

                        {!live && <button
                          type="button"
                          className={`ls-star-fab ${isStarred ? "ls-star-fab-active" : ""}`}
                          onClick={() => toggleStar(concept.id)}
                          title={
                            isStarred
                              ? `Remove from queue (currently #${starIdx + 1})`
                              : "Star & add to next-sprint queue"
                          }
                          aria-pressed={isStarred}
                        >
                          <Star
                            size={12}
                            fill={isStarred ? "#fbbf24" : "none"}
                            color={isStarred ? "#fbbf24" : "currentColor"}
                          />
                          {isStarred ? `#${starIdx + 1}` : "Star"}
                        </button>}
                      </div>
                    </div>

                    <div className="ls-bp-body">
                      <div className="ls-bp-meta">
                        <span
                          className="ls-domain-label"
                          style={{ color: concept.previewTheme.primary }}
                        >
                          {concept.domain}
                        </span>
                        <span className="ls-code-tag">{getShortId(concept.id)}</span>
                      </div>

                      <div>
                        <h3 className="ls-bp-title">{concept.title}</h3>
                        <p className="ls-bp-tagline">{concept.tagline}</p>
                      </div>

                      <div className="ls-metrics-grid">
                        {concept.previewTheme.metrics.slice(0, 3).map((m) => (
                          <div key={m.label} className="ls-metric-chip">
                            <div className="ls-metric-label">{m.label}</div>
                            <div className="ls-metric-val">{m.value}</div>
                          </div>
                        ))}
                      </div>

                      <ul className="ls-line-list">
                        {concept.interactiveLines.slice(0, 2).map((line) => (
                          <li key={line} className="ls-line-item">
                            <span
                              className="ls-line-dot"
                              style={{ background: concept.previewTheme.secondary }}
                            />
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="ls-bp-footer">
                        {live ? <button
                          type="button"
                          className="ls-btn ls-btn-sm ls-btn-primary"
                          onClick={() => openPage(live.route)}
                        >
                          <Play size={12} />
                          Open
                        </button> : <button
                          type="button"
                          className={`ls-btn ls-btn-sm ${isStarred ? "ls-btn-star" : ""}`}
                          onClick={() => toggleStar(concept.id)}
                          aria-pressed={isStarred}
                        >
                          <Star
                            size={12}
                            fill={isStarred ? "#fbbf24" : "none"}
                            color={isStarred ? "#fbbf24" : "currentColor"}
                          />
                          {isStarred ? `Queued #${starIdx + 1}` : "Vote"}
                        </button>}
                        <button
                          type="button"
                          className="ls-btn ls-btn-sm"
                          onClick={() => setActiveConceptId(concept.id)}
                        >
                          Inspect Blueprint
                          <ChevronRight size={13} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Right Slide-Over Blueprint Inspector Drawer */}
      {activeConcept && (
        <div
          className="ls-backdrop"
          onClick={() => setActiveConceptId(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ls-drawer-title"
        >
          <aside
            className="ls-drawer"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ls-drawer-head">
              <div style={{ minWidth: 0 }}>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <span
                    className="ls-domain-label"
                    style={{ color: activeConcept.previewTheme.primary }}
                  >
                    {activeConcept.domain}
                  </span>
                  {(() => {
                    const live = liveModuleFor(activeConcept);
                    const cs = live ? LIVE_STYLE : getComplexityStyle(activeConcept.complexity);
                    return (
                      <span
                        className="ls-badge"
                        style={{
                          background: cs.bg,
                          borderColor: cs.border,
                          color: cs.text,
                        }}
                      >
                        <span className="ls-dot" style={{ background: cs.dot }} />
                        {live ? "Live now" : activeConcept.complexity}
                      </span>
                    );
                  })()}
                </div>
                <h2
                  id="ls-drawer-title"
                  style={{ margin: 0, fontSize: 20, fontWeight: 700, letterSpacing: "-0.02em", color: "#f8fafc" }}
                >
                  {activeConcept.title}
                </h2>
                <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#94a3b8" }}>
                  {activeConcept.tagline}
                </p>
              </div>
              <button
                type="button"
                className="ls-icon-btn"
                onClick={() => setActiveConceptId(null)}
                aria-label="Close blueprint inspector"
                style={{ width: 32, height: 32 }}
              >
                <X size={16} />
              </button>
            </div>

            <div
              className="ls-drawer-scroll"
              onWheel={(e) => e.stopPropagation()}
            >
              <div>
                <BlueprintGlyphPreview theme={activeConcept.previewTheme} large />
                <div className="ls-metrics-grid" style={{ marginTop: 10 }}>
                  {activeConcept.previewTheme.metrics.map((m) => (
                    <div key={m.label} className="ls-metric-chip" style={{ padding: "8px 10px" }}>
                      <div className="ls-metric-label">{m.label}</div>
                      <div className="ls-metric-val" style={{ fontSize: 12.5 }}>
                        {m.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="ls-panel">
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.58, color: "#e2e8f0" }}>
                  {activeConcept.summary}
                </p>
              </div>

              <section>
                <h3 className="ls-block-title">
                  <Sparkles size={13} color={activeConcept.previewTheme.secondary} />
                  Interactive 3D Highlighted Lines &amp; Flows
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                  {activeConcept.interactiveLines.map((line, i) => (
                    <div key={line} className="ls-flow-item">
                      <span
                        style={{
                          minWidth: 22,
                          height: 22,
                          borderRadius: 6,
                          display: "grid",
                          placeItems: "center",
                          fontFamily: "var(--font-mono, ui-monospace, monospace)",
                          fontSize: 10.5,
                          fontWeight: 700,
                          background: "rgba(255,255,255,0.06)",
                          color: activeConcept.previewTheme.primary,
                          flexShrink: 0,
                        }}
                      >
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span>{line}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <h3 className="ls-block-title">
                  <Database size={13} color="#38bdf8" />
                  Authoritative Public Data Sources ({activeConcept.dataSources.length})
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {activeConcept.dataSources.map((src) => (
                    <a
                      key={`${src.agency}-${src.name}`}
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="ls-source-card"
                    >
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                        <span style={{ fontSize: 13, fontWeight: 650, color: "#f1f5f9" }}>
                          {src.name}
                        </span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, flexShrink: 0 }}>
                          <span className="ls-chip" style={{ padding: "2px 7px", fontSize: 10.5, color: "#7dd3fc" }}>
                            {src.agency}
                          </span>
                          <ExternalLink size={12} color="#94a3b8" />
                        </span>
                      </div>
                      <span style={{ fontSize: 12, lineHeight: 1.45, color: "#94a3b8" }}>
                        {src.what}
                      </span>
                    </a>
                  ))}
                </div>
              </section>

              <section>
                <h3 className="ls-block-title">
                  <BookOpen size={13} color="#c084fc" />
                  Research Report Plan
                </h3>
                <div className="ls-panel" style={{ borderColor: "rgba(192,132,252,0.28)", background: "rgba(168,85,247,0.07)" }}>
                  <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.55, color: "#e9d5ff" }}>
                    {activeConcept.researchReportPlan}
                  </p>
                </div>
              </section>

              <section>
                <h3 className="ls-block-title">
                  <Layers size={13} color="#34d399" />
                  How It Extends Builder
                </h3>
                <div className="ls-panel">
                  <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.55, color: "#cbd5e1" }}>
                    {activeConcept.builderReuse}
                  </p>
                </div>
              </section>

              <section>
                <h3 className="ls-block-title">
                  <Cpu size={13} color="#fbbf24" />
                  Estimated 3D Systems
                </h3>
                <div className="ls-chip-row">
                  {activeConcept.estimatedSystems.map((sys) => (
                    <span
                      key={sys}
                      className="ls-chip"
                      style={{
                        padding: "4px 10px",
                        fontSize: 11.5,
                        background: "rgba(255,255,255,0.055)",
                        color: "#e2e8f0",
                      }}
                    >
                      {sys}
                    </span>
                  ))}
                </div>
              </section>
            </div>

            <div className="ls-drawer-foot">
              {(() => {
                const live = liveModuleFor(activeConcept);
                if (live) {
                  return (
                    <button type="button" className="ls-btn ls-btn-primary" onClick={() => openPage(live.route)}>
                      <Play size={14} />
                      Open
                    </button>
                  );
                }
                const idx = starredIds.indexOf(activeConcept.id);
                const isStarred = idx >= 0;
                return (
                  <button
                    type="button"
                    className={`ls-btn ${isStarred ? "ls-btn-star" : ""}`}
                    onClick={() => toggleStar(activeConcept.id)}
                  >
                    <Star
                      size={14}
                      fill={isStarred ? "#fbbf24" : "none"}
                      color={isStarred ? "#fbbf24" : "currentColor"}
                    />
                    {isStarred ? `Starred #${idx + 1}` : "Star for Next Sprint"}
                  </button>
                );
              })()}
              <button
                type="button"
                className={`ls-btn ${
                  copiedKey === `single-${activeConcept.id}` ? "ls-btn-success" : "ls-btn-primary"
                }`}
                onClick={() => void handleCopySingleBrief(activeConcept)}
              >
                {copiedKey === `single-${activeConcept.id}` ? (
                  <Check size={14} />
                ) : (
                  <ClipboardCopy size={14} />
                )}
                {copiedKey === `single-${activeConcept.id}`
                  ? "Copied Single Brief!"
                  : "Copy Single Concept Brief"}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Build Brief Preview & Priority Queue Modal */}
      {briefModalOpen && (
        <div
          className="ls-modal-backdrop"
          onClick={() => setBriefModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ls-brief-modal-title"
        >
          <div className="ls-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ls-drawer-head">
              <div>
                <h2
                  id="ls-brief-modal-title"
                  style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f8fafc" }}
                >
                  Coordinator Build Brief Preview
                </h2>
                <p style={{ margin: "3px 0 0", fontSize: 12.5, color: "#94a3b8" }}>
                  {starredIds.length > 0
                    ? `${starredIds.length} starred blueprint${starredIds.length === 1 ? "" : "s"} ranked in priority order.`
                    : "No blueprints starred yet — showing the default coordinator brief template."}
                </p>
              </div>
              <button
                type="button"
                className="ls-icon-btn"
                onClick={() => setBriefModalOpen(false)}
                aria-label="Close brief preview"
                style={{ width: 32, height: 32 }}
              >
                <X size={16} />
              </button>
            </div>

            <div
              className="ls-modal-scroll"
              onWheel={(e) => e.stopPropagation()}
            >
              {starredIds.length > 0 && (
                <div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                    <span className="ls-block-title" style={{ margin: 0 }}>
                      <Star size={12} fill="#fbbf24" color="#fbbf24" />
                      Priority Queue Order
                    </span>
                    <button
                      type="button"
                      className="ls-btn ls-btn-sm"
                      onClick={() => setStarredIds([])}
                    >
                      <Trash2 size={12} />
                      Clear Queue
                    </button>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {starredIds.map((id, i) => {
                      const c = conceptById.get(id);
                      if (!c) return null;
                      return (
                        <div key={id} className="ls-queue-row">
                          <div style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
                            <span
                              style={{
                                fontFamily: "var(--font-mono, ui-monospace, monospace)",
                                fontSize: 11,
                                fontWeight: 700,
                                color: "#fbbf24",
                              }}
                            >
                              #{i + 1}
                            </span>
                            <span
                              style={{
                                fontSize: 12.5,
                                fontWeight: 600,
                                color: "#f1f5f9",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {c.title}
                            </span>
                            <span className="ls-chip" style={{ fontSize: 10, padding: "2px 6px" }}>
                              {c.complexity}
                            </span>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
                            <button
                              type="button"
                              className="ls-icon-btn"
                              disabled={i === 0}
                              style={{ opacity: i === 0 ? 0.35 : 1 }}
                              onClick={() => moveStarred(id, -1)}
                              aria-label={`Move ${c.title} higher`}
                            >
                              <ArrowUp size={12} />
                            </button>
                            <button
                              type="button"
                              className="ls-icon-btn"
                              disabled={i === starredIds.length - 1}
                              style={{ opacity: i === starredIds.length - 1 ? 0.35 : 1 }}
                              onClick={() => moveStarred(id, 1)}
                              aria-label={`Move ${c.title} lower`}
                            >
                              <ArrowDown size={12} />
                            </button>
                            <button
                              type="button"
                              className="ls-icon-btn"
                              onClick={() => toggleStar(id)}
                              aria-label={`Remove ${c.title} from queue`}
                            >
                              <X size={12} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <h3 className="ls-block-title">
                  <FileText size={12} />
                  Generated Brief Output
                </h3>
                <pre className="ls-pre">{generatedBrief}</pre>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
                padding: "13px 20px",
                borderTop: "1px solid rgba(255,255,255,0.09)",
                background: "rgba(7,11,20,0.92)",
              }}
            >
              <button
                type="button"
                className="ls-btn"
                onClick={() => {
                  setBriefModalOpen(false);
                  openResearchPaper("learning-models-roadmap");
                }}
              >
                <ArrowUpRight size={14} />
                Open Roadmap Paper
              </button>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  className="ls-btn"
                  onClick={() => setBriefModalOpen(false)}
                >
                  Close
                </button>
                <button
                  type="button"
                  className={`ls-btn ${copiedKey === "header-brief" ? "ls-btn-success" : "ls-btn-primary"}`}
                  onClick={() => void handleCopyBrief()}
                >
                  {copiedKey === "header-brief" ? (
                    <Check size={14} />
                  ) : (
                    <ClipboardCopy size={14} />
                  )}
                  {copiedKey === "header-brief" ? "Copied Brief!" : "Copy Build Brief"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Copy Feedback Toast */}
      {toastMsg && (
        <div className="ls-toast" role="status" aria-live="polite">
          <Check size={14} color="#34d399" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
