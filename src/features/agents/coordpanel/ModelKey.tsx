"use client";
/**
 * 📝 NOTES (J, 10 Dec 2026: "Im missing my model chip whould should put the model icon chip in my prompt and send off
 * with it and i can queue it for each prompt otherwise assume default, asume default is opus med and make it a hidden
 * setting with some other ones"): a square in the line's grid (where the Notes square was) with the model the prompt
 * being typed runs on. A press opens the models and efforts; a pick puts that model's chip on the line being typed, so
 * every prompt (line) can carry its own; "Default" takes the chip out. The default itself (Opus 5.5 · medium until J
 * changes it) is folded away under Settings at the foot of the list.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { create } from "zustand";
import { ModelIcon, type ModelKind } from "../icons";
import { EFFORTS, MODELS } from "../manager";

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const KEY = "polio.defaultModel.v1";
export const DEFAULT_RUNS = { model: "Opus", effort: "medium" } as const;
const FAMILY = MODELS.map((m) => m.split(" ")[0]!) as string[];

export const useDefaultRuns = create<{ model: string; effort: string; loaded: boolean }>(() => ({ ...DEFAULT_RUNS, loaded: false }));
export function loadDefaultRuns() {
  if (useDefaultRuns.getState().loaded || typeof window === "undefined") return;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as { model?: string; effort?: string } | null;
    if (v && FAMILY.includes(String(v.model)) && (EFFORTS as readonly string[]).includes(String(v.effort))) { useDefaultRuns.setState({ model: v.model!, effort: v.effort!, loaded: true }); return; }
  } catch { /* the default stands */ }
  useDefaultRuns.setState({ loaded: true });
}
function setDefaultRuns(model: string, effort: string) {
  useDefaultRuns.setState({ model, effort, loaded: true });
  try { localStorage.setItem(KEY, JSON.stringify({ model, effort })); } catch { /* this visit only */ }
}

/** The words a send carries when J's default is not Opus medium and the prompt has no chip of its own. */
export function defaultRunsLine(): string {
  loadDefaultRuns();
  const d = useDefaultRuns.getState();
  return d.model === DEFAULT_RUNS.model && d.effort === DEFAULT_RUNS.effort ? "" : `[run this prompt on ${d.model} · ${d.effort} (J's default)]`;
}

export function ModelKey({ size, now, onPick }: { size: number; now: { model: string; effort: string } | null; onPick: (pick: { model: string; effort: string } | null) => void }) {
  React.useEffect(() => loadDefaultRuns(), []);
  const def = useDefaultRuns();
  const [open, setOpen] = React.useState<DOMRect | null>(null);
  const [settings, setSettings] = React.useState(false);
  const btn = React.useRef<HTMLButtonElement>(null);
  const shown = now ?? def;
  const kind = shown.model.toLowerCase() as ModelKind;
  React.useEffect(() => {
    if (!open) return;
    const shut = (e: PointerEvent) => { const t = e.target as Element | null; if (!t?.closest?.("[data-model-key-menu]") && t !== btn.current && !btn.current?.contains(t)) setOpen(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); };
    document.addEventListener("pointerdown", shut, true); window.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", shut, true); window.removeEventListener("keydown", esc); };
  }, [open]);
  const words = now ? `This prompt runs on ${now.model} · ${now.effort}: press to change it` : `This prompt runs on the default, ${def.model} · ${def.effort}: press to give it its own model`;
  const pick = (model: string, effort: string) => { onPick({ model, effort }); setOpen(null); };
  return (
    <>
      <button ref={btn} type="button" data-line-model={now ? `${now.model} ${now.effort}` : "default"} aria-label={words} title={words} aria-expanded={!!open}
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => setOpen((o) => (o ? null : btn.current?.getBoundingClientRect() ?? null))}
        style={{ width: size, height: size, boxSizing: "border-box", padding: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: 4, cursor: "pointer",
          background: now ? "#2a2140" : "#0d0a18", border: `1px solid ${now ? "#c4a8ff" : "rgba(196,168,255,.55)"}`, opacity: now ? 1 : 0.8 }}>
        <ModelIcon kind={kind} effort={now ? now.effort : undefined} size={Math.max(10, size - 4)} />
      </button>
      {open && typeof document !== "undefined" ? createPortal(
        <div data-model-key-menu="" role="menu" aria-label="The model this prompt runs on"
          style={{ position: "fixed", right: Math.max(6, window.innerWidth - open.right), bottom: Math.max(6, window.innerHeight - open.top + 6), zIndex: 2147483000, width: 250, padding: 6, borderRadius: 8, background: "rgba(8,6,16,.97)", border: "1px solid rgba(255,255,255,.22)", boxShadow: "0 6px 24px rgba(0,0,0,.6)", font: `11.5px/1.3 ${mono}`, color: "#f6f1ff" }}>
          <button type="button" data-model-key-default="" onClick={() => { onPick(null); setOpen(null); }}
            style={{ display: "flex", width: "100%", alignItems: "center", gap: 6, padding: "4px 6px", borderRadius: 6, background: now ? "transparent" : "rgba(255,255,255,.1)", border: 0, color: "#c9d4e4", cursor: "pointer", textAlign: "left" }}>
            <ModelIcon kind={def.model.toLowerCase() as ModelKind} size={14} /> Default ({def.model} · {def.effort})
          </button>
          {FAMILY.map((m) => (
            <div key={m} data-model-key-row={m} style={{ display: "flex", alignItems: "center", gap: 4, padding: "3px 6px" }}>
              <ModelIcon kind={m.toLowerCase() as ModelKind} size={14} />
              <span style={{ width: 52 }}>{m}</span>
              {EFFORTS.map((ef) => {
                const on = now?.model === m && now.effort === ef;
                return (
                  <button key={ef} type="button" data-model-key-pick={`${m} ${ef}`} title={`${m} · ${ef}`} onClick={() => pick(m, ef)}
                    style={{ padding: "1px 4px", borderRadius: 4, fontSize: 10, fontWeight: 700, cursor: "pointer", color: on ? "#04121c" : "#f6f1ff", background: on ? "#c4a8ff" : "transparent", border: "1px solid rgba(255,255,255,.2)" }}>{ef === "medium" ? "med" : ef}</button>
                );
              })}
            </div>
          ))}
          {/* The hidden setting: the model every prompt without a chip runs on. */}
          <button type="button" data-model-key-settings={settings ? "open" : "shut"} onClick={() => setSettings((s) => !s)}
            style={{ marginTop: 4, padding: "2px 6px", border: 0, background: "transparent", color: "#9aa6b8", cursor: "pointer", fontSize: 10.5 }}>{settings ? "▾" : "▸"} Settings</button>
          {settings ? (
            <label style={{ display: "flex", alignItems: "center", gap: 6, padding: "2px 6px", color: "#c9d4e4", fontSize: 10.5 }}>
              Default
              <select data-model-key-default-pick="" value={`${def.model}|${def.effort}`} onChange={(e) => { const [m, ef] = e.target.value.split("|"); if (m && ef) setDefaultRuns(m, ef); }}
                style={{ flex: 1, height: 20, fontSize: 10.5, color: "#f6f1ff", background: "#000", border: "1px solid rgba(255,255,255,.22)", borderRadius: 4, fontFamily: mono }}>
                {FAMILY.flatMap((m) => EFFORTS.map((ef) => <option key={`${m}|${ef}`} value={`${m}|${ef}`}>{m} · {ef}</option>))}
              </select>
            </label>
          ) : null}
        </div>,
        document.body,
      ) : null}
    </>
  );
}
