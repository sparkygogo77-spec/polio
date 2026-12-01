"use client";
/**
 * 📡 FEEDIN 5 (J, 1 Dec 2026 ~20:45: "if there's a free variation then no need for that big box, just make the
 * explanation better, and I don't like the floating pane: integrate it into the centre console. No need for so much
 * words, a singular line description is fine; the controls after matter more for revision").
 *
 * The take's source as ONE line in a console bar, above its controls: ‹ › step the round's takes, then the take's
 * letter and name, then "recreates <what> from <picture>" with a small picture (a press shows it whole) when the take
 * has a `ref`, or "own idea: <one line>" when it has none. Used in the model view's bottom bar; the Simulator's control
 * pane (🎬 SIMSTUDIO) can put the same line above its controls with `<SourceLine name={…} />`.
 */
import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLive } from "@/features/agents/feed";
import { pictureUrl } from "@/features/agents/lanes";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { roundOfTake, type DeskOption, type DeskRound } from "@/features/models/roundmix";

/** The one line's words, without the picture: "recreates giant huntsman from giant_huntsman-ref.png" or "own idea: a shorter crouch". Empty when the chat wrote nothing to go on. */
export function sourceWords(o: DeskOption, round?: DeskRound): string {
  const file = (o.ref ?? "").split("/").pop() ?? "";
  const said = (o.why || o.desc || o.gives || "").trim().replace(/\s+/g, " ");
  if (o.ref) {
    const what = said.replace(/^recreates\s+/i, "");
    const line = what ? `recreates ${what}` : "recreates";
    return line.toLowerCase().includes(file.toLowerCase().replace(/\.\w+$/, "")) ? line : `${line} from ${file}`;
  }
  /* "own idea" only where the round works from references; an older round keeps its plain line. */
  if (round && !round.options.some((x) => x.ref)) return said;
  return said ? `own idea: ${said.replace(/^(own idea|free variation)\s*[:,-]?\s*/i, "")}` : "";
}
/** The take's letter in its round: its key when it is short ("a" → "A"), else its place ("3"). */
export const takeMark = (round: DeskRound, o: DeskOption) => (o.key.length <= 3 ? o.key.toUpperCase() : String(round.options.indexOf(o) + 1));

export function SourceLine({ name, onStep, style }: { name: string; onStep?: (by: number) => void; style?: React.CSSProperties }) {
  const rounds = useLive((s) => s.lanes.feed?.rounds);
  const base = useLive((s) => s.lanes.base);
  const hit = React.useMemo(() => roundOfTake((rounds ?? []) as unknown as DeskRound[], name), [rounds, name]);
  const [big, setBig] = React.useState(false);
  const [gone, setGone] = React.useState(false);
  const ref = hit?.option.ref;
  React.useEffect(() => setGone(false), [ref]);
  if (!hit) return null;
  const { round, option } = hit;
  const words = sourceWords(option, round);
  const url = ref ? pictureUrl(base && base.startsWith("http") ? base : base || `${HELPER_ORIGIN}/lanes/file`, ref) : "";
  const arrow = "tactile inline-flex size-5 shrink-0 items-center justify-center rounded text-white hover:brightness-110";
  return (
    <div data-source-line={round.id} data-take={option.key} data-free={ref ? undefined : ""} title={`${option.label}${words ? `: ${words}` : ""}`}
      className="flex min-w-0 items-center gap-1.5 text-[11.5px] text-[#d8e2f0]" style={style}>
      {onStep && round.options.length > 1 ? (
        <>
          <button type="button" data-source-step="-1" aria-label="The take before" className={arrow} style={{ background: "rgba(255,255,255,.08)" }} onClick={() => onStep(-1)}><ChevronLeft className="size-3.5" /></button>
          <button type="button" data-source-step="1" aria-label="The next take" className={arrow} style={{ background: "rgba(255,255,255,.08)" }} onClick={() => onStep(1)}><ChevronRight className="size-3.5" /></button>
        </>
      ) : null}
      <b className="shrink-0 text-white">{takeMark(round, option)} · {option.label}</b>
      {url && !gone ? (
        <button type="button" data-source-open="" title="Open the reference full size" onClick={() => setBig(true)} className="shrink-0 overflow-hidden rounded" style={{ width: 22, height: 22, padding: 0, border: "1px solid rgba(255,255,255,.25)", cursor: "zoom-in" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img data-source-pic="" src={url} alt="" draggable={false} onError={() => setGone(true)} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        </button>
      ) : null}
      {words ? <span data-source-words="" data-model-take-line={option.key} className="min-w-0 truncate">{words}</span> : null}
      {big && url ? (
        <div data-source-big="" onClick={() => setBig(false)} style={{ position: "fixed", inset: 0, zIndex: 95, background: "rgba(0,0,0,.88)", display: "grid", placeItems: "center", padding: 20, cursor: "zoom-out" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
        </div>
      ) : null}
    </div>
  );
}
