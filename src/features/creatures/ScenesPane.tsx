"use client";
/**
 * 🌊 SIMVIEW3: two parts of a creature's behaviour pane (`hub/BehaviourPane.tsx` places them).
 * - SizeSlider (J, 03:28: "size is for some reason gvery laggy with its model"; 03:23: "size needs to be saved somehow
 *   and considered in its next iterations"): the number follows the drag at once; the model itself is rescaled at most
 *   5 times a second while dragging and once when let go (no model is ever rebuilt). The size is kept for this model in
 *   every sandbox, and "Send size" hands it to the modelling lane for the next takes.
 * - Scenes (J, 03:28: "give me the best ones as buttons id want to see, dying to getting hurt in specific area to falling
 *   from a couple dozen blocks high, a lot of scenarios, fighting or chasing"): eight scenario buttons; Hurt asks which
 *   part; why it does what it does stands under them.
 */
import * as React from "react";
import { postPress } from "@/features/markup/MarkupLayer";
import { SCENES, type Scene } from "./scenes";
import { countSize, saveSize, sizeLine } from "./sizes";
import { SIZE_MAX, SLIDER_STEPS, sizeFromSlider, sizeWords, sliderFromSize } from "@/features/models/modelGrid";

const INK = "#e8f1ff", DIM = "#9fb0c8", EDGE = "rgba(255,255,255,.14)";

export function SizeSlider({ attr, value, apply, url, name }: { attr: string; value: number; apply: (v: number) => void; url?: string; name?: string }) {
  const [v, setV] = React.useState(value);
  const [sent, setSent] = React.useState("");
  React.useEffect(() => setV(value), [value]);
  const last = React.useRef(0), want = React.useRef(value), timer = React.useRef<number | null>(null);
  const put = (x: number) => { last.current = performance.now(); countSize(); apply(x); if (url) saveSize(url, x); };
  const move = (x: number) => {
    setV(x); want.current = x;
    const wait = 200 - (performance.now() - last.current);
    if (wait <= 0) put(x);
    else if (timer.current === null) timer.current = window.setTimeout(() => { timer.current = null; put(want.current); }, wait);
  };
  const done = () => { if (timer.current !== null) { window.clearTimeout(timer.current); timer.current = null; } if (Math.abs(want.current - value) > 1e-3 || last.current === 0) put(want.current); };
  React.useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current); }, []);
  const send = async () => {
    if (!url || !name) return;
    const r = await postPress({ kind: "say", target: "coordinator", text: sizeLine(name, url, v) });
    setSent(r || "Sent");
    window.setTimeout(() => setSent(""), 3000);
  };
  return (
    <div className="flex flex-col gap-0.5">
      <label className="flex items-center gap-2" style={{ color: DIM }}>
        <span style={{ width: 38, flex: "none" }}>Size</span>
        {/* 🦖 MODELGRID job 3 (J, 8 Dec 20:21: "i want a ridiculous size … this could be a bigger dinosaur cmon"): a log scale from a quarter to SIZE_MAX times. */}
        <input type="range" data-pane-slider={attr} data-size-max={SIZE_MAX} min={0} max={SLIDER_STEPS} step={1} value={sliderFromSize(v)} onChange={(e) => move(sizeFromSlider(Number(e.target.value)))} onPointerUp={done} onKeyUp={done}
          onDoubleClick={() => { setV(1); want.current = 1; put(1); }} className="min-w-0 flex-1" title="Double-click puts it back; kept for this model in every sandbox" />
        <span data-size-shown="" style={{ width: 40, flex: "none", textAlign: "right", color: INK }}>{sizeWords(v)}</span>
        {url && name ? (
          <button type="button" data-size-send="" title="Tell the modelling lane: build this model's next takes at this size" onClick={() => void send()}
            className="tactile shrink-0 rounded-md px-1.5" style={{ height: 20, color: INK, background: "rgba(255,255,255,.08)", border: "1px solid " + EDGE, font: "inherit" }}>{sent ? "✓" : "Send size"}</button>
        ) : null}
      </label>
      {sent && sent !== "Sent" ? <span style={{ color: "#ffb4b4" }}>{sent}</span> : null}
    </div>
  );
}

export function Scenes({ who, parts, now, why, onScene }: { who: string; parts: string[]; now: string; why: string; onScene: (s: Scene, part?: string) => void }) {
  const [part, setPart] = React.useState("");
  return (
    <div data-scenes={who} className="flex flex-col gap-1">
      <div className="grid gap-1" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(72px, 1fr))" }}>
        {SCENES.map((x) => {
          const on = now === x.scene, hurty = x.scene === "die" || x.scene === "hurt";
          return (
            <button type="button" key={x.scene} data-scene={x.scene} aria-pressed={on} title={x.hint} onClick={() => onScene(x.scene, x.scene === "hurt" ? part || undefined : undefined)}
              className="tactile rounded-md" style={{ height: 26, padding: "0 4px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: on ? "#04121c" : INK, background: on ? "#7fd4ff" : hurty ? "rgba(255,60,60,.18)" : "rgba(255,255,255,.06)", border: "1px solid " + (on ? "#7fd4ff" : EDGE), font: "inherit", fontWeight: 700, lineHeight: 1 }}>{x.scene === "fall" ? "Fall" : x.label}</button>
          );
        })}
      </div>
      {parts.length ? (
        <label className="flex items-center gap-2" style={{ color: DIM }} title="Where Hurt lands">
          Hurt where
          <select data-scene-part="" value={part} onChange={(e) => setPart(e.target.value)} style={{ flex: 1, minWidth: 0, color: INK, background: "rgba(255,255,255,.06)", border: "1px solid " + EDGE, borderRadius: 5, font: "inherit" }}>
            <option value="">Anywhere (whole body)</option>
            {parts.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
      ) : null}
      {why ? <span data-scene-why="" style={{ color: INK }}>Why: <b>{why}</b></span> : null}
      <span style={{ color: DIM }}>Click another creature to send this one at it; Shift-click opens its pane.</span>
    </div>
  );
}

/**
 * 🌊 SIMVIEW3 part B (J, 03:32: "i want to see the status of what its thinking since its doing a bunch of uselss
 * animations"): what its mind is doing: the action and why, and each need as a bar.
 */
const NEED_TINT: Record<string, string> = { hunger: "#ffb36b", tiredness: "#9fa8ff", fear: "#ff6b8b", curiosity: "#7fd4ff", aggression: "#ff4a4a" };
const NEED_WORD: Record<string, string> = { hunger: "Hungry", tiredness: "Tired", fear: "Afraid", curiosity: "Curious", aggression: "Angry" };
export function Thoughts({ who, needs, action, thinks, labels, onLabels }: { who: string; needs: Record<string, number> | null; action: string | null; thinks: string; labels?: boolean; onLabels?: (on: boolean) => void }) {
  return (
    <div data-thoughts={who} data-action={action ?? ""} className="flex flex-col gap-1 rounded-md" style={{ padding: "5px 6px", background: "rgba(127,212,255,.06)", border: "1px solid " + EDGE }}>
      <span style={{ color: INK }}>Thinking: <b data-thinks="">{thinks}</b></span>
      {needs ? (
        <div className="grid gap-x-2 gap-y-0.5" style={{ gridTemplateColumns: "auto 1fr" }}>
          {Object.entries(needs).map(([k, v]) => (
            <React.Fragment key={k}>
              <span style={{ color: DIM }}>{NEED_WORD[k] ?? k}</span>
              <span data-need={k} data-value={v} className="relative self-center overflow-hidden rounded" style={{ height: 6, background: "rgba(255,255,255,.08)" }}>
                <span className="absolute inset-y-0 left-0" style={{ width: `${Math.round(v * 100)}%`, background: NEED_TINT[k] ?? "#7fd4ff" }} />
              </span>
            </React.Fragment>
          ))}
        </div>
      ) : null}
      {onLabels ? (
        <label className="flex items-center gap-2" style={{ color: DIM }} title="A small label over every creature with what it is thinking">
          <input type="checkbox" data-thought-labels="" checked={!!labels} onChange={(e) => onLabels(e.target.checked)} />Thoughts over them
        </label>
      ) : null}
    </div>
  );
}
