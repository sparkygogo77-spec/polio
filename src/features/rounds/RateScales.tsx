"use client";
/**
 * ⭐ RATEPLUS (J, 12 Dec 2026): the scales (concept, execution, and detail with its best in the middle), the checklist of
 * reasons, and each part on its own. Every press is kept at once and reaches the chat with the rating (`rates.ts`).
 */
import * as React from "react";
import { scoreColour } from "@/features/verdict/verdictRules";
import { useVerdicts } from "@/features/verdict/verdictStore";
import { DETAIL, SIDE, bestParts, boxAdvice, detailColour, detailWord, flipReason, partsOf, reasonsFor, setPart, setScale, type Kind, type Rates } from "./rateRules";
import { flushRates, keepRates, ratedOptions, ratesOf, useRates, type RoundAbout } from "./rates";

const DIM = "#a9b6c8", INK = "#f6f1ff";
const TEN = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** One row: its name, its steps, and what the number is. */
function Steps({ name, of, value, onSet, attr }: { name: string; of: "ten" | "detail"; value?: number; onSet: (n: number) => void; attr: string }) {
  const [over, setOver] = React.useState<number | null>(null);
  const at = over ?? value, list: readonly number[] = of === "ten" ? TEN : DETAIL, colour = at == null ? DIM : of === "ten" ? scoreColour(at) : detailColour(at);
  return (
    <div data-rate-scale={attr} role="group" aria-label={of === "ten" ? `${name}, 1 to 10` : `${name}: too plain on the left, just right in the middle, too busy on the right`} style={{ display: "grid", gridTemplateColumns: "66px minmax(0,1fr) 30px", alignItems: "center", gap: 6 }} onPointerLeave={() => setOver(null)}>
      <span className="truncate" title={name} style={{ fontSize: 11.5, fontWeight: 700, color: INK }}>{name}</span>
      <span style={{ display: "grid", gridTemplateColumns: `repeat(${list.length}, minmax(0,1fr))`, gap: 2, alignItems: "center" }}>
        {list.map((n) => {
          const lit = at != null && (of === "ten" ? n <= at : at >= 0 ? n >= 0 && n <= at : n <= 0 && n >= at);
          return <button key={n} type="button" data-rate-step={n} aria-pressed={value === n} aria-label={`${name}: ${of === "ten" ? `${n} out of 10` : detailWord(n)}`} title={of === "ten" ? `${n}/10` : detailWord(n)} onPointerEnter={() => setOver(n)} onFocus={() => setOver(n)} onBlur={() => setOver(null)} onClick={() => onSet(n)}
            style={{ height: of === "detail" && n === 0 ? 18 : 13, minWidth: 0, padding: 0, borderRadius: 3, cursor: "pointer", background: lit ? colour : "rgba(255,255,255,.09)", border: `1px solid ${value === n ? "#fff" : of === "detail" && n === 0 ? "#4ff08f" : lit ? colour : "rgba(255,255,255,.18)"}` }} />;
        })}
      </span>
      <b aria-live="polite" style={{ fontSize: 11, textAlign: "right", color: colour }}>{at == null ? "" : of === "ten" ? at : at > 0 ? `+${at}` : at}</b>
    </div>
  );
}

export function RateScales({ question, option, label = "", desc, fresh, meshes, kind, about }: {
  question: string; option: string; /** its words, read for its parts */ label?: string; desc?: string; fresh?: string; meshes?: readonly string[]; kind: Kind; about?: RoundAbout;
}) {
  const all = useRates((s) => s.all), r = ratesOf(all, question, option);
  useVerdicts((s) => s.all[question]);
  React.useEffect(() => () => flushRates(question, option), [question, option]);
  const put = (next: Rates) => keepRates(question, option, next);
  const parts = React.useMemo(() => [...new Set([...partsOf({ label, desc, fresh }, meshes ?? []), ...Object.keys(r.parts)])], [label, desc, fresh, meshes, r.parts]);
  const rated = about ? ratedOptions(about) : [], best = bestParts(rated), boxes = boxAdvice(rated);
  return (
    <div data-rate-scales={option} className="flex min-w-0 flex-col" style={{ gap: 7, color: INK }}>
      <Steps name="Concept" attr="concept" of="ten" value={r.concept} onSet={(n) => put(setScale(r, "concept", n))} />
      <Steps name="Execution" attr="execution" of="ten" value={r.execution} onSet={(n) => put(setScale(r, "execution", n))} />
      <div>
        <Steps name="Detail" attr="detail" of="detail" value={r.detail} onSet={(n) => put(setScale(r, "detail", n))} />
        <div aria-hidden style={{ display: "flex", justifyContent: "space-between", margin: "1px 36px 0 72px", fontSize: 9.5, color: DIM }}><span>plain</span><span data-rate-detail-word="" style={{ color: r.detail != null ? detailColour(r.detail) : "#4ff08f" }}>{r.detail != null ? detailWord(r.detail) : "just right"}</span><span>busy</span></div>
      </div>
      <div data-rate-reasons="" className="flex flex-wrap" role="group" aria-label="Why" style={{ gap: 4 }}>
        {reasonsFor(kind).map((x) => {
          const on = r.reasons.includes(x.id), s = SIDE[x.side];
          return <button key={x.id} type="button" data-rate-reason={x.id} data-side={x.side} aria-pressed={on} title={`${s.word}: ${x.say}`} onClick={() => put(flipReason(r, x.id))}
            style={{ padding: "1px 7px", borderRadius: 999, fontSize: 11, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", color: on ? "#04121c" : s.colour, background: on ? s.colour : `${s.colour}14`, border: `1px solid ${s.colour}${on ? "" : "66"}` }}>{on ? "✓" : s.mark} {x.say}</button>;
        })}
      </div>
      {parts.length ? (
        <div data-rate-parts={parts.length} className="flex flex-col" style={{ gap: 4, paddingTop: 6, borderTop: "1px solid rgba(190,200,255,.18)" }}>
          {parts.map((p) => <Steps key={p} name={p} attr={`part:${p}`} of="ten" value={r.parts[p]} onSet={(n) => put(setPart(r, p, n))} />)}
        </div>
      ) : null}
      {best.length || boxes ? (
        <div data-rate-next="" style={{ fontSize: 11, lineHeight: 1.4, color: "#b8f5c8", overflowWrap: "anywhere" }}>
          {best.length ? <div title="The chat starts the next one from these, polished"><b>Next one starts with</b> {best.map((b) => `${b.part.toLowerCase()} ${b.key.toUpperCase()}`).join(" · ")}</div> : null}
          {boxes ? <div>{boxes}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
