"use client";
/**
 * 🎛 ROUNDDESK (J, 30 Nov 2026, on 🕷 SPIDERLOOK2's nine spiders): the round desk in the model view.
 *
 *   TakeLine     the bottom console's description line: the take's label and what it gives, from its round
 *   RoundDesk    the Round panel: press a part of the model to pick it; recolour it (colour box, eyedropper, the
 *                take's own colours as a palette); put it in the mix ("legs from 7, fangs from 3"); Submit round
 *                sends the pick, the mix, the colours and the marks to the coordinator
 *
 * The rules and words: roundmix.ts. What is kept in this browser: deskstore.ts.
 */
import * as React from "react";
import { Pipette, RotateCcw, Send, X } from "lucide-react";
import { useLive } from "@/features/agents/feed";
import { useModelMarks } from "@/features/agents/coordpanel/cycler/marks";
import type { ModelStage } from "./viewer";
import { kindWords, partKind, partOf, roundOfTake, submitText, takeLine, type DeskRound, type MixPart } from "./roundmix";
import { mixPart, setColour, submitRound, unmix, useRoundDesk } from "./deskstore";
import { partKey } from "./partPalette";

const CHECKED_KEY = "polio.qcards.checked";
const NO_MIX: MixPart[] = [];

/** The round and option that name this take, from the chats' feed. */
export function useTakeRound(name: string) {
  const rounds = useLive((s) => s.lanes.feed?.rounds);
  return React.useMemo(() => roundOfTake((rounds ?? []) as unknown as DeskRound[], name), [rounds, name]);
}

export function TakeLine({ name, style }: { name: string; style?: React.CSSProperties }) {
  const hit = useTakeRound(name);
  const line = takeLine(hit?.option);
  if (!line) return null;
  return (
    <p data-model-take-line={hit!.option.key} title={line} className="m-0 min-w-0 truncate text-[11.5px] text-[#d8e2f0]" style={style}>
      <b className="text-white">{line.split(":")[0]}</b>{line.includes(":") ? `:${line.split(":").slice(1).join(":")}` : ""}
    </p>
  );
}

export interface PickedPart { mesh: string; material: string; /** 🚀 RENDERFIX: the part's colour under the press */ swatch?: string }

const btn: React.CSSProperties = { height: 24, padding: "0 8px", borderRadius: 6, fontSize: 11.5, fontWeight: 700, color: "#fff", background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.2)", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4 };

export function RoundDesk({ stage, name, picked, onClose }: { stage: () => ModelStage | null; name: string; picked: PickedPart | null; onClose: () => void }) {
  const hit = useTakeRound(name);
  const roundId = hit?.round.id ?? `take:${name}`;
  const mix = useRoundDesk((s) => s.mix[roundId]) ?? NO_MIX;
  const colours = useRoundDesk((s) => s.colours);
  const picks = useRoundDesk((s) => s.picks);
  const sent = useRoundDesk((s) => s.sent[roundId]);
  const marks = useModelMarks((s) => s.counts);
  const [said, setSaid] = React.useState("");
  const [palette, setPalette] = React.useState<{ name: string; hex: string; was: string }[]>([]);
  /* 🚀 RENDERFIX (J: "a hard time separating the colour other than the one I can actually change"): the picked part's own
     colours, a swatch each; the one under the press is chosen. A part not painted per vertex keeps its material's one colour. */
  const [own, setOwn] = React.useState<{ was: string; hex: string; share: number }[] | null>(null);
  const [sel, setSel] = React.useState(0);
  React.useEffect(() => { setPalette(stage()?.materials() ?? []); }, [stage, picked]);
  React.useEffect(() => {
    const list = picked ? stage()?.partColours(picked.mesh) ?? null : null;
    setOwn(list);
    setSel(Math.max(0, list?.findIndex((c) => c.was === picked?.swatch) ?? 0));
  }, [stage, picked]);
  React.useEffect(() => { if (!said) return; const t = setTimeout(() => setSaid(""), 5000); return () => clearTimeout(t); }, [said]);

  const now = picked ? palette.find((p) => p.name === picked.material) : undefined;
  const chosen = own?.[sel];
  /* 🚀 RENDERFIX: the picker sends a colour on every move of a drag. Each move is written once per frame (the newest),
     straight into the part's colours on the graphics card; it is kept, and told to the C-Panel, once the drag rests. */
  const pending = React.useRef<{ hex: string | null; at: number } | null>(null);
  const frame = React.useRef(0), saveT = React.useRef(0), saveNow = React.useRef<(() => void) | null>(null);
  const flush = () => {
    frame.current = 0;
    const p = pending.current; pending.current = null;
    const st = stage();
    if (!p || !st || !picked) return;
    let key: string, was: string, shown: string;
    const c = own?.[p.at];
    if (c) {
      st.recolourPart(picked.mesh, c.was, p.hex);
      key = partKey(picked.mesh, c.was); was = c.was; shown = p.hex ?? c.was;
      setOwn((l) => l && l.map((x, i) => (i === p.at ? { ...x, hex: shown } : x)));
    } else {
      st.recolour(picked.material, p.hex);
      key = picked.material; was = now?.was ?? ""; shown = p.hex ?? was;
      setPalette((l) => l.map((x) => (x.name === picked.material ? { ...x, hex: shown } : x)));
    }
    window.clearTimeout(saveT.current);
    saveNow.current = () => { saveNow.current = null; setColour(name, key, shown !== was ? shown : null); };
    saveT.current = window.setTimeout(() => saveNow.current?.(), 350);
  };
  /* 🪟 SANDFACE2 (NEONMODELS): closing the desk lands the last colour now, instead of a frame and a timer firing on a closed page. */
  const flushRef = React.useRef(flush); flushRef.current = flush;
  React.useEffect(() => () => {
    if (frame.current) { cancelAnimationFrame(frame.current); flushRef.current(); }
    window.clearTimeout(saveT.current); saveNow.current?.();
  }, []);
  const paint = (hex: string | null, at = sel) => {
    if (!picked) return;
    pending.current = { hex, at };
    if (!frame.current) frame.current = requestAnimationFrame(flush);
  };
  const drop = async () => {
    const E = (window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
    if (!E) { setSaid("This browser has no eyedropper: use the colour box or the palette."); return; }
    try { const r = await new E().open(); paint(r.sRGBHex); } catch { /* J pressed Escape */ }
  };
  const takes = hit ? hit.round.options.map((o) => o.model ?? "").filter(Boolean) : [name];
  const submit = async () => {
    const pickPath = picks[roundId] ?? "";
    const pickName = pickPath ? (pickPath.split("/").pop() ?? pickPath).replace(/\.[a-z]+$/i, "") : "";
    const pickOpt = hit && pickName ? roundOfTake([hit.round], pickName)?.option : undefined;
    let checked: string[] = [];
    try { checked = ((JSON.parse(localStorage.getItem(CHECKED_KEY) ?? "{}") as Record<string, string[]>)[roundId] ?? []).map((p) => (p.split("/").pop() ?? p).replace(/\.[a-z]+$/i, "")); } catch { /* none */ }
    const text = submitText({ round: roundId, question: hit ? hit.round.title.split(/(?<=[.!?])\s/)[0]! : name, pick: pickName ? `${pickName}${pickOpt ? ` (option ${pickOpt.key})` : ""}` : "", checked, mix, colours, marks, takes });
    const why = await submitRound(roundId, pickOpt?.key ?? "", text);
    setSaid(why || "Round sent to the coordinator.");
  };

  return (
    <aside data-model-round-desk={roundId} aria-label="Round: pick, mix, recolour, submit" className="absolute bottom-2 right-2 flex w-[300px] flex-col gap-2 overflow-y-auto rounded-lg p-3"
      style={{ top: 40, background: "rgba(10,6,20,.92)", border: "1px solid rgba(79,240,143,.45)", color: "#f6f1ff", cursor: "default", zIndex: 3, fontFamily: "Inter, system-ui, sans-serif" }}
      onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
      <header className="flex items-center gap-2">
        <b className="min-w-0 flex-1 truncate text-[13px]">{hit ? hit.option.label : name}</b>
        <button type="button" data-model-round-desk-close="" aria-label="Close the round panel" title="Close" className="rounded p-0.5 hover:bg-white/10" onClick={onClose}><X className="size-3.5" /></button>
      </header>

      <section className="flex flex-col gap-1.5">
        <b className="text-[11px] uppercase tracking-wide text-[#4ff08f]">Part</b>
        {picked ? (
          <p data-model-round-desk-part={picked.mesh} className="m-0 text-[12px]"><b>{kindWords(partKind(picked.mesh))}</b> · <span className="text-white/70">{partOf(picked.mesh)}</span></p>
        ) : <p className="m-0 text-[12px] text-white/60">Press a part of the model to pick it.</p>}
        {picked ? (
          <>
            <div className="flex flex-wrap items-center gap-1.5">
              <input type="color" data-model-round-desk-colour="" aria-label="Colour of the picked part" value={chosen?.hex ?? now?.hex ?? "#888888"} onChange={(e) => paint(e.target.value)} style={{ width: 34, height: 24, padding: 0, border: "1px solid rgba(255,255,255,.3)", borderRadius: 5, background: "transparent" }} />
              <button type="button" data-model-round-desk-dropper="" style={btn} title="Pick a colour from anywhere on the screen" onClick={() => void drop()}><Pipette className="size-3.5" />Eyedropper</button>
              <button type="button" data-model-round-desk-reset="" style={btn} title="Its own colour back" onClick={() => paint(null)}><RotateCcw className="size-3.5" />Own colour</button>
            </div>
            {own && own.length ? (
              <div data-model-round-desk-own="" className="flex flex-wrap items-center gap-1.5" aria-label="This part's colours: choose one to change it">
                <span className="text-[11px] text-white/60">{own.length === 1 ? "Its colour" : `Its ${own.length} colours`}</span>
                {own.map((c, i) => (
                  <button key={c.was} type="button" data-part-swatch={c.was} data-now={c.hex} aria-pressed={i === sel} title={`${c.hex}: ${Math.round(c.share * 100)}% of this part${c.hex !== c.was ? ` (was ${c.was})` : ""}`}
                    aria-label={`Colour ${i + 1} of this part, ${c.hex}`} onClick={() => setSel(i)}
                    style={{ width: 26, height: 26, borderRadius: 6, background: c.hex, border: i === sel ? "2px solid #4ff08f" : "1px solid rgba(255,255,255,.35)", boxShadow: i === sel ? "0 0 0 2px rgba(79,240,143,.35)" : "none", cursor: "pointer" }} />
                ))}
              </div>
            ) : null}
            <div data-model-round-desk-palette="" className="flex flex-wrap gap-1" aria-label="This take's colours">
              {[...new Set(palette.flatMap((p) => [p.was, p.hex]))].slice(0, 24).map((hex) => (
                <button key={hex} type="button" data-swatch={hex} title={hex} aria-label={`Colour ${hex}`} onClick={() => paint(hex)}
                  style={{ width: 18, height: 18, borderRadius: 4, background: hex, border: (chosen?.hex ?? now?.hex) === hex ? "2px solid #fff" : "1px solid rgba(255,255,255,.3)", cursor: "pointer" }} />
              ))}
            </div>
            <button type="button" data-model-round-desk-mix-add="" style={{ ...btn, alignSelf: "flex-start", background: "rgba(79,240,143,.22)" }}
              onClick={() => { mixPart(roundId, name, picked.mesh); setSaid(`${kindWords(partKind(picked.mesh))} from ${name} is in your mix.`); }}>Use this {kindWords(partKind(picked.mesh))} in my mix</button>
          </>
        ) : null}
      </section>

      <section className="flex flex-col gap-1">
        <b className="text-[11px] uppercase tracking-wide text-[#4ff08f]">My mix</b>
        {mix.length ? mix.map((m) => (
          <p key={m.kind} data-model-round-desk-mix={m.kind} className="m-0 flex items-center gap-1 text-[12px]">
            <b>{kindWords(m.kind)}</b><span className="min-w-0 flex-1 truncate text-white/70" title={m.part}>from {m.take}</span>
            <button type="button" aria-label={`Take the ${kindWords(m.kind)} out of the mix`} className="rounded p-0.5 hover:bg-white/10" onClick={() => unmix(roundId, m.kind)}><X className="size-3" /></button>
          </p>
        )) : <p className="m-0 text-[12px] text-white/60">Pick a part on any take of this round and put it in the mix: one of each kind.</p>}
      </section>

      <button type="button" data-model-round-desk-submit={roundId} data-sent={sent ? "1" : "0"} style={{ ...btn, justifyContent: "center", height: 30, fontSize: 12.5, color: "#0b0614", background: "#4ff08f", border: "none" }}
        title="Send your pick (right press in the C-Panel), what you checked, your mix, your colours and your Mark up notes" onClick={() => void submit()}>
        <Send className="size-3.5" />{sent ? "Submit round again" : "Submit round"}
      </button>
      {said ? <p data-model-round-desk-said="" role="status" className="m-0 text-[11.5px] text-[#b8f5c8]">{said}</p> : null}
    </aside>
  );
}
