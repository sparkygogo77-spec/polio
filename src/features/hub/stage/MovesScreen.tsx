"use client";
/**
 * 🏠 HOMEHUB2 (J, 10 Dec 06:27: "i want a ring or grid of all the animations a model has a screen of that and i will
 * map out and go into drag mode to recreate the animation map interface with it … give me an option to create a 3d
 * hollow selection box to size new models so the animations are made for that size on the first go"; 06:18: "the models
 * need to be swappable from the home here … in a way that takes me into the sandbox").
 *
 * The screen: the model's name with the other models beside it (one press swaps), Best angles / Overhead, the sizing
 * box, Open in the sandbox, then every move in its own square (`MoveGrid.tsx`). Every key and square is a plain
 * element with its words, so Mark up and drag mode can name and move each one.
 */
import * as React from "react";
import { create } from "zustand";
import { Box, Camera, Mountain, MoveVertical, Plus, Scaling } from "lucide-react";
import { openMobMaker, resizeModel, type Sent } from "@/features/mobmaker/store";
import { MoveGrid, type GridView } from "./MoveGrid";
import { BOX_START, boxWords, clampSide, type BoxSize } from "./moveShots";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)";
const SANS = "Inter, system-ui, sans-serif";
const KEY = "polio.movesScreen.v1";

export type ScreenModel = { id: string; name: string; url: string };
type Kept = { view: GridView; boxOn: boolean; box: BoxSize; model: string | null };
const read = (): Kept => {
  const base: Kept = { view: "best", boxOn: false, box: BOX_START, model: null };
  if (typeof window === "undefined") return base;
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Kept>; return { ...base, ...v, box: { ...BOX_START, ...(v.box ?? {}) } }; } catch { return base; }
};
/** What J last chose on the screen, kept in this browser, shared by every place the screen stands. */
export const useMovesScreen = create<Kept & { set: (p: Partial<Kept>) => void }>((set, get) => ({
  ...read(),
  set: (p) => { set(p); try { const { set: _s, ...rest } = get(); void _s; localStorage.setItem(KEY, JSON.stringify(rest)); } catch { /* private window */ } },
}));

const key = (on: boolean, tint: string): React.CSSProperties => ({ display: "flex", alignItems: "center", gap: 6, height: 28, padding: "0 10px", borderRadius: 8, cursor: "pointer", border: `1px solid ${on ? tint : EDGE}`, background: on ? `${tint}26` : "rgba(255,255,255,.05)", color: on ? INK : DIM, font: `700 12px ${SANS}`, whiteSpace: "nowrap" });

export function MovesScreen({ models, tint, only, onSandbox, cell = 220, fixed }: {
  models: readonly ScreenModel[]; tint: string; /** Only these clips. */ only?: readonly string[];
  /** Opens the picked model in the sandbox (the mod page passes it). */ onSandbox?: (m: ScreenModel) => void;
  cell?: number; /** Show this model and no chips to swap it (the animation map picks the thing itself). */ fixed?: string;
}) {
  const st = useMovesScreen();
  const model = models.find((m) => m.id === (fixed ?? st.model)) ?? models[0] ?? null;
  const [own, setOwn] = React.useState<BoxSize | null>(null);
  React.useEffect(() => setOwn(null), [model?.url]);
  /* 🏠 HOMEHUB4: "Resize <model> to this size": the box goes to Blender for the model that is already here. */
  const [resize, setResize] = React.useState<{ busy: boolean; sent: Sent | null }>({ busy: false, sent: null });
  const boxKey = `${st.box.w}x${st.box.h}x${st.box.d}`;
  React.useEffect(() => setResize({ busy: false, sent: null }), [model?.url, boxKey]);
  const same = !!own && clampSide(own.w) === st.box.w && clampSide(own.h) === st.box.h && clampSide(own.d) === st.box.d;
  if (!model) return null;
  const side = (k: keyof BoxSize, label: string) => (
    <label style={{ display: "flex", alignItems: "center", gap: 4, color: DIM, font: `600 11px ${SANS}` }}>
      {label}
      <input type="number" data-size-box-side={k} min={0.25} max={64} step={0.25} value={st.box[k]} onChange={(e) => st.set({ box: { ...st.box, [k]: clampSide(Number(e.target.value)) } })}
        style={{ width: 58, height: 26, padding: "0 6px", borderRadius: 7, border: `1px solid ${EDGE}`, background: "rgba(0,0,0,.35)", color: INK, font: `700 12px ${SANS}` }} />
    </label>
  );
  return (
    <section data-moves-screen={model.id} style={{ display: "flex", flexDirection: "column", gap: 10, padding: 12, borderRadius: 14, border: `1px solid ${EDGE}`, background: "rgba(10,8,26,0.45)", minWidth: 0 }}>
      <div data-moves-head="" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span style={{ color: INK, font: `800 16px ${SANS}` }}>Every move of {model.name}</span>
        <span style={{ color: DIM, font: `500 11px ${SANS}` }}>drag a square to turn its model</span>
        <span style={{ flex: 1 }} />
        <span data-moves-views="" role="group" aria-label="Camera" style={{ display: "flex", gap: 4 }}>
          <button type="button" data-moves-view="best" aria-pressed={st.view === "best"} title="Each move from its own best angle" onClick={() => st.set({ view: "best" })} style={key(st.view === "best", tint)}><Camera size={13} />Best angles</button>
          <button type="button" data-moves-view="overhead" aria-pressed={st.view === "overhead"} title="Every move from straight above, the head at the top" onClick={() => st.set({ view: "overhead" })} style={key(st.view === "overhead", tint)}><MoveVertical size={13} />Overhead</button>
        </span>
        <button type="button" data-size-box-toggle="" aria-pressed={st.boxOn} title="A hollow box round the model, in blocks: size a new model before its animations are made" onClick={() => st.set({ boxOn: !st.boxOn })} style={key(st.boxOn, tint)}><Box size={13} />Sizing box</button>
        {onSandbox ? <button type="button" data-moves-sandbox={model.id} title={`Open ${model.name} in the sandbox, with its sliders and panels; ‹ › there swap to the other models`} onClick={() => onSandbox(model)} style={{ ...key(true, tint) }}><Mountain size={13} />Open in the sandbox</button> : null}
      </div>
      {!fixed && models.length > 1 ? (
        <div data-moves-models="" role="toolbar" aria-label="Swap the model" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {models.map((m) => <button key={m.id} type="button" data-moves-model={m.id} aria-pressed={m.id === model.id} onClick={() => st.set({ model: m.id })} style={{ ...key(m.id === model.id, tint), borderRadius: 999 }}>{m.name}</button>)}
        </div>
      ) : null}
      {st.boxOn ? (
        <div data-size-box="" style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", padding: "8px 10px", borderRadius: 10, border: `1px dashed ${tint}88`, background: "rgba(0,0,0,.22)" }}>
          {side("w", "Wide")}{side("h", "Tall")}{side("d", "Long")}
          <span data-size-box-words="" style={{ color: INK, font: `700 12px ${SANS}` }}>{boxWords(st.box)}</span>
          {own ? <button type="button" data-size-box-fit="" title={`Set the box to ${model.name}'s own size`} onClick={() => st.set({ box: { w: clampSide(own.w), h: clampSide(own.h), d: clampSide(own.d) } })} style={key(false, tint)}>Fit to {model.name} ({boxWords(own)})</button> : null}
          <span style={{ flex: 1 }} />
          <button type="button" data-size-box-ask="" title="Opens New mob with this size on it: Start hands the box to Blender, so the model and its animations are made at this size the first time" onClick={() => openMobMaker(true, { ...st.box, like: model.name })} style={key(true, tint)}><Plus size={13} />New model this size</button>
          <button type="button" data-size-box-resize={model.id} disabled={resize.busy || same || resize.sent?.ok === true} title={same ? `${model.name} is this size already: change the box first` : `Sends this box to Blender for ${model.name} as it is: a modelling chat scales the model, its rig and every animation to fill it`}
            onClick={() => { setResize({ busy: true, sent: null }); void resizeModel(model, st.box).then((sent) => setResize({ busy: false, sent })); }}
            style={{ ...key(false, tint), opacity: resize.busy || same || resize.sent?.ok ? 0.55 : 1, cursor: resize.busy || same || resize.sent?.ok ? "default" : "pointer" }}><Scaling size={13} />{resize.busy ? "Sending…" : `Resize ${model.name} to this size`}</button>
          {resize.sent ? <span data-size-box-resize-says={resize.sent.ok ? "sent" : "not"} role="status" style={{ flexBasis: "100%", color: resize.sent.ok ? "#3dffae" : "#ffb36b", font: `600 12px ${SANS}` }}>{resize.sent.ok ? `Sent: ${model.name} will be resized to ${boxWords(st.box)}. The coordinator starts its modelling chat on your next message; the resized model comes back as a new take.` : resize.sent.says}</span> : null}
        </div>
      ) : null}
      <MoveGrid url={model.url} only={only} view={st.view} tint={tint} cell={cell} box={st.boxOn ? st.box : null} onSize={setOwn} />
    </section>
  );
}
