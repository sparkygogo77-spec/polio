"use client";
/** 🧠 SMARTMOBS: in the Mind panel: why this one does what it does (wants, senses), and the switches of the whole sandbox's brains. */
import * as React from "react";
import type { ModelStage } from "@/features/models/viewer";
import { everyone, savedChart } from "@/features/sizechart/chart";
import { FARM, crushList } from "../godwalk/crush";
import { kindFor } from "./kinds";
import { endWalk, startWalk, walking } from "../godwalk/walk";

const INK = "#f3f0fa", DIM = "rgba(243,240,250,.62)", EDGE = "rgba(255,255,255,.12)";

/** 🌋 GODWALK (J: "id want to se everything that godzilla can crush"): all that fits under his foot, from the size chart, and how each goes. */
function UnderFoot({ st }: { st: ModelStage }) {
  const all = React.useMemo(() => everyone(savedChart()), []);
  if (kindFor(st.mainName(), st.src ?? "").id !== "godzilla" && !st.guests.some((g) => kindFor(g.name, g.url).id === "godzilla")) return null;
  const list = crushList([...all, ...FARM], all.find((m) => m.id === "godzilla")?.dims ?? { h: 80, l: 82, w: 30 });
  return (
    <details data-godwalk-crush="" style={{ color: DIM }}>
      <summary style={{ cursor: "pointer", color: INK }}>Under his foot: {list.length}</summary>
      {list.map((m) => <div key={m.id}><b style={{ color: INK }}>{m.name}</b> {m.says}</div>)}
    </details>
  );
}

export function SmartPane({ stage, who }: { stage: () => ModelStage | null; who: string }) {
  const [, again] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => { const t = window.setInterval(again, 500); return () => window.clearInterval(t); }, []);
  const st = stage();
  if (!st?.smartSwitch || !st.gen) return null;
  const s = st.smartSwitch(), r = st.smartReport(who);
  const flip = (k: "on" | "show" | "rain", label: string, title: string) => (
    <button type="button" key={k} data-smart-switch={k} aria-pressed={s[k]} title={title} className="tactile" onClick={() => { st.smartSwitch({ [k]: !s[k] }); again(); }}
      style={{ flex: 1, height: 24, borderRadius: 6, fontSize: 12, fontWeight: 700, color: s[k] ? "#16121f" : INK, background: s[k] ? "#7fe0c2" : "rgba(255,255,255,.07)", border: `1px solid ${EDGE}` }}>{label}</button>
  );
  return (
    <div data-smart="" className="flex flex-col gap-1" style={{ fontSize: 12, lineHeight: 1.35 }}>
      {r ? (
        <div data-smart-why="" style={{ color: DIM }}>
          <div><b style={{ color: "#ff9ec4" }}>Wants</b> <span style={{ color: INK }}>{r.wants}</span></div>
          <div><b style={{ color: "#7fe0c2" }}>Senses</b> <span style={{ color: INK }}>{r.senses.join(", ")}</span></div>
          {r.needs.thirst > 0.45 ? <div><b style={{ color: "#5ec8ff" }}>Thirsty</b></div> : null}
        </div>
      ) : null}
      <div className="flex gap-1">
        {flip("on", "Think", "They sense, remember and decide for themselves (off: the old wandering)")}
        {flip("show", "Show senses", "Sight on the ground, rings for the sound they make, puffs for their scent on the wind")}
        {flip("rain", "Rain", "Rain: they see and smell less, and some look for shelter")}
      </div>
      <button type="button" data-godwalk="" aria-pressed={walking(st)} className="tactile" title="Godzilla crosses every biome, hunts a T-rex and goes through a village. K with the pointer over the sandbox does the same; again stops it." onClick={() => { if (walking(st)) endWalk(st); else startWalk(st); again(); }}
        style={{ height: 24, borderRadius: 6, fontSize: 12, fontWeight: 700, color: walking(st) ? "#16121f" : INK, background: walking(st) ? "#ff9a4a" : "rgba(255,255,255,.07)", border: `1px solid ${EDGE}` }}>Godzilla&apos;s walk (K)</button>
      <UnderFoot st={st} />
    </div>
  );
}
