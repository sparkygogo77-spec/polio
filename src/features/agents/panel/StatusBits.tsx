"use client";
/**
 * 📊 STATUSLINE: the small pieces of a chat card's status line.
 *  - `DepthMark` (part 1): how deep the chat is, in the look J picks in round `statusline-1` (a to e).
 *  - `FolderKey` (part 4, J: "replace … "builder" instead just put the file icon and its color and have it take you to
 *    the folder on click immediately"): the chat's folder as one icon in its skill colour; a press opens the folder on
 *    the PC through the Helper.
 *  - `SkillIcons` (part 3): the chat's skills as icons, marked ^ under its line.
 */
import * as React from "react";
import { Folder, Layers } from "lucide-react";
import { HELPER_ORIGIN } from "../context";
import { PER_STEP, big, depthTone, depthWords, pct, type Depth, type DepthLook } from "./depth";
import type { SkillLook } from "./skills";

const TONE = { plain: "#f6f1ff", warn: "#ffb84d", need: "#ff8a8a" } as const;
const DIM = "#a9b6c8";

/** A thin two-row gauge: steps on top, context under; each fills to its share, amber past half, red past full. */
function Gauge({ d, w = 34 }: { d: Depth; w?: number }) {
  const bar = (f: number | null, k: string) => (
    <span key={k} data-depth-bar={k} style={{ display: "block", height: 3, borderRadius: 2, background: "rgba(255,255,255,.16)", overflow: "hidden" }}>
      <span style={{ display: "block", height: "100%", width: `${Math.min(100, Math.round((f ?? 0) * 100))}%`, background: TONE[depthTone(f)] }} />
    </span>
  );
  return <span aria-hidden className="inline-flex flex-col justify-center" style={{ width: w, gap: 2 }}>{bar(d.stepFill, "steps")}{bar(d.ctxFill, "context")}</span>;
}

export function DepthMark({ d, look }: { d: Depth; look: DepthLook }) {
  const words = depthWords(d);
  const tone = TONE[depthTone(d.fill)];
  const steps = d.steps === null ? "" : d.budget ? `${d.steps}/${d.budget}` : String(d.steps);
  let body: React.ReactNode;
  if (look === "b") body = <><Layers aria-hidden style={{ width: 11, height: 11, opacity: 0.85 }} strokeWidth={2.4} /><span>{[steps, d.reread !== null ? big(d.reread) : "", pct(d.ctxFill)].filter(Boolean).join(" · ")}</span></>;
  else if (look === "c") body = <><Gauge d={d} /><span>{pct(d.fill)}</span></>;
  else if (look === "d") body = <><Layers aria-hidden style={{ width: 11, height: 11, opacity: 0.85 }} strokeWidth={2.4} /><span>{pct(d.fill)}</span></>;
  else if (look === "e") body = <><Layers aria-hidden style={{ width: 11, height: 11, opacity: 0.85 }} strokeWidth={2.4} /><span>{big(d.reread)}{d.budget ? <span style={{ color: DIM }}>/{big(d.budget * PER_STEP)}</span> : null}</span>{d.ctxFill !== null ? <span style={{ color: TONE[depthTone(d.ctxFill)] }}>{pct(d.ctxFill)}</span> : null}</>;
  else body = <><Layers aria-hidden style={{ width: 11, height: 11, opacity: 0.85 }} strokeWidth={2.4} /><span>{steps}</span>{d.ctxFill !== null ? <span style={{ color: TONE[depthTone(d.ctxFill)] }}>{pct(d.ctxFill)}</span> : null}</>;
  return (
    <span data-info="depth" data-depth-look={look} data-depth-fill={d.fill === null ? "" : Math.round(d.fill * 100)} title={words} aria-label={words} className="inline-flex shrink-0 items-center" style={{ gap: 3, color: look === "c" || look === "d" ? tone : TONE.plain }}>
      {body}
    </span>
  );
}

/** Ask the Helper to open a chat's folder (`work-<lane>`). Returns words for J when it could not. */
export async function openLaneFolder(lane: string): Promise<string> {
  try {
    const r = await fetch(`${HELPER_ORIGIN}/pack/lane`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: lane }) });
    if (r.ok) return "";
    return r.status === 404 ? `No folder work-${lane} on this PC (or the Helper needs a restart to know this press).` : "The Helper could not open it.";
  } catch { return "The Helper is not running, so the folder cannot be opened from here."; }
}

export function FolderKey({ lane, tint, priv = false }: { lane: string; tint: string; priv?: boolean }) {
  const [said, setSaid] = React.useState("");
  const name = priv ? "its folder" : `work-${lane}`;
  return (
    <button type="button" data-info="folder-key" data-folder-key={lane} title={said || `Open ${name}`} aria-label={`Open ${name}`}
      onClick={(e) => { e.stopPropagation(); void openLaneFolder(lane).then(setSaid); }}
      className="inline-flex shrink-0 items-center justify-center" style={{ width: 16, height: 16, padding: 0, border: 0, background: "transparent", cursor: "pointer", color: said ? "#ff8a8a" : tint }}>
      <Folder aria-hidden style={{ width: 13, height: 13, filter: `drop-shadow(0 0 2px ${tint})` }} strokeWidth={2.4} fill={`${tint}55`} />
    </button>
  );
}

/** The skills under the line: a small ^ then each skill's icon in its colour, named on hover. */
export function SkillIcons({ skills }: { skills: readonly SkillLook[] }) {
  if (!skills.length) return null;
  return (
    <div data-skill-icons={skills.map((s) => s.key).join(",")} aria-label={`Skills: ${skills.map((s) => s.words).join(", ")}`} className="flex shrink-0 items-center" style={{ height: 12, gap: 5, padding: "0 0 0 8px", marginTop: -2 }}>
      <span aria-hidden style={{ color: DIM, font: "700 10px/1 monospace" }}>^</span>
      {skills.map((s) => <s.Icon key={s.key} data-skill={s.key} aria-label={s.words} style={{ width: 11, height: 11, color: s.a, filter: `drop-shadow(0 0 2px ${s.a})` }} strokeWidth={2.4}><title>{s.words}</title></s.Icon>)}
    </div>
  );
}
