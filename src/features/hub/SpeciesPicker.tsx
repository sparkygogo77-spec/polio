"use client";
/**
 * 🕷 MOBSET (J, 2 Dec ~20:30: "one spider option with recolor variants and spider TYPE variants"): the sandbox's model
 * picker (Swap, Add a model) shows each species once; inside it a Type and a Colour (and an Age when the files have
 * life stages). The grouping is `creatures/species.ts` over J's table `src/data/mobset.json`.
 */
import * as React from "react";
import { X } from "lucide-react";
import table from "@/data/mobset.json";
import { useModelList } from "@/features/agents/coordpanel/files/data";
import { findVariant, speciesList, variantWords, type MobTable, type Species, type Variant } from "@/features/creatures/species";
import type { SwapChoice, SwapCreature } from "./simStudio";
import { paneWidth } from "./simRules";
import { LIFT } from "./ModelGridAdd";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)", BG = "rgba(10,8,26,0.86)";

/** Every species of these creatures' files (each once), from the Helper's list and J's table. */
export function useSpecies(creatures: readonly SwapCreature[] | undefined, project: string): Species[] {
  const list = useModelList((s) => s.list);
  return React.useMemo(() => {
    const blends = (list?.projects.find((p) => p.id === project)?.groups ?? []).flatMap((g) => g.models.map((m) => m.path));
    return speciesList((creatures ?? []).flatMap((c) => c.choices), table as MobTable, blends);
  }, [creatures, list, project]);
}

/** A model in plain words ("Spider · Lantern spider · Look · take 7"), or null when the list does not hold it. */
export function speciesWords(species: readonly Species[], path: string): { name: string; words: string } | null {
  const f = findVariant(species, path);
  return f ? { name: f.species.name, words: variantWords(f.species, f.variant) } : null;
}

type Props = {
  creatures: readonly SwapCreature[];
  project: string;
  here: string;
  title: string;
  thumb: (path: string, size: number | string) => React.ReactNode;
  onPick: (x: SwapChoice) => void;
  onClose: () => void;
  /** 🗂 PANE3b (J, 3 Dec: "I should be able to control select multiple and add them all"): Ctrl or Shift-click chooses several, Add puts them all in. */
  multi?: boolean;
};

/** The open picker, left of the pane: species (once each), then Type and Colour of the chosen one. */
/** 🖼 SANDFRAME: the same pale light behind each picture as Add a model's grid, so dark models read (🧫 SIMTEST bug 16). */
const lit = (width?: string): React.CSSProperties => ({ display: "grid", width, borderRadius: 6, background: LIFT });

export function SpeciesPicker({ creatures, project, here, title, thumb, onPick, onClose, multi = false }: Props) {
  const species = useSpecies(creatures, project);
  const cur = findVariant(species, here);
  const [sid, setSid] = React.useState<string>(cur?.species.id ?? species[0]?.id ?? "");
  const sp = species.find((s) => s.id === sid) ?? species[0] ?? null;
  const [type, setType] = React.useState<string>(cur?.type.type ?? sp?.def.type ?? "");
  const ty = sp?.types.find((t) => t.type === type) ?? sp?.types.find((t) => t.type === sp.def.type) ?? sp?.types[0] ?? null;
  const [hover, setHover] = React.useState<Variant | null>(null);
  const big = hover ?? (cur && cur.species.id === sp?.id ? cur.variant : sp?.def) ?? null;
  const choose = (s: Species) => { setSid(s.id); setType(s.def.type); };
  const pick = (v: Variant) => { onClose(); if (v.path !== here) onPick(v as unknown as SwapChoice); };
  /* Several at once: Ctrl (or Cmd) toggles one, Shift takes the run from the last chosen in this colour row. */
  const [chosen, setChosen] = React.useState<Variant[]>([]);
  const [last, setLast] = React.useState<string | null>(null);
  const press = (v: Variant, e: React.MouseEvent) => {
    if (!multi || !(e.ctrlKey || e.metaKey || e.shiftKey)) { if (chosen.length) setChosen([]); pick(v); return; }
    const row = ty?.variants ?? [];
    const from = row.findIndex((x) => x.path === last), to = row.findIndex((x) => x.path === v.path);
    const add = e.shiftKey && from >= 0 && to >= 0 ? row.slice(Math.min(from, to), Math.max(from, to) + 1) : [v];
    setChosen((c) => {
      const on = c.some((x) => x.path === v.path);
      if (!e.shiftKey && on) return c.filter((x) => x.path !== v.path);
      return [...c, ...add.filter((x) => !c.some((y) => y.path === x.path))];
    });
    setLast(v.path);
  };
  const addAll = () => { const list = chosen; setChosen([]); onClose(); for (const v of list) onPick(v as unknown as SwapChoice); };
  return (
    <div data-sim-swap-list="" data-mob-picker={species.length} role="dialog" aria-label={title} className="absolute flex flex-col" style={{ top: 44, bottom: 8, right: paneWidth + 16, width: 360, maxWidth: "calc(100% - " + (paneWidth + 32) + "px)", zIndex: 6, borderRadius: 10, background: BG, border: `1px solid ${EDGE}`, color: INK, font: "500 12px Inter, system-ui, sans-serif" }}
      onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
      <div data-sim-swap-big="" className="flex shrink-0 items-center gap-2" style={{ padding: 6, borderBottom: `1px solid ${EDGE}` }}>
        {big ? <span style={lit()}>{thumb(big.path, 64)}</span> : null}
        <span className="flex min-w-0 flex-1 flex-col"><b className="truncate">{sp ? sp.name : title}</b><span className="truncate" style={{ color: DIM }}>{big && sp ? variantWords(sp, big).split(" · ").slice(1).join(" · ") || "Standard" : title}</span></span>
        <button type="button" data-sim-swap-close="" aria-label="Close the picker" title="Close" onClick={onClose} className="tactile shrink-0 rounded p-1" style={{ color: INK, background: "rgba(255,255,255,.08)", border: `1px solid ${EDGE}` }}><X className="size-3.5" /></button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-2" style={{ overflowY: "auto", overflowX: "hidden", padding: 6 }}>
        {species.length > 1 ? (
          <div className="grid gap-1" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(76px, 1fr))" }}>
            {species.map((s) => (
              <button type="button" key={s.id} data-mob-species={s.id} aria-pressed={s.id === sp?.id} title={`${s.name}: ${s.types.length} type${s.types.length === 1 ? "" : "s"}, ${s.count} files`} onClick={() => choose(s)}
                className="flex min-w-0 flex-col items-center gap-0.5 rounded-md" style={{ padding: 3, color: s.id === sp?.id ? INK : DIM, background: s.id === sp?.id ? "rgba(127,212,255,.18)" : "transparent", border: `1px solid ${s.id === sp?.id ? "rgba(127,212,255,.6)" : "transparent"}`, font: "600 11px Inter, system-ui, sans-serif", cursor: "pointer" }}>
                <span style={lit("100%")}>{thumb(s.def.path, "100%")}</span>
                <span style={{ width: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textAlign: "center" }}>{s.name}</span>
              </button>
            ))}
          </div>
        ) : sp ? <span data-mob-species={sp.id} aria-pressed="true" style={{ fontWeight: 700, fontSize: 13 }}>{sp.name}</span> : null}
        {sp ? (
          <>
            <label className="flex items-center gap-2" style={{ color: DIM }}>Type
              <select data-mob-type={ty?.type ?? ""} value={ty?.type ?? ""} onChange={(e) => setType(e.target.value)} className="min-w-0 flex-1 rounded-md" style={{ padding: "3px 6px", color: INK, background: "#141026", border: `1px solid ${EDGE}`, font: "inherit" }}>
                {sp.types.map((t) => <option key={t.type} value={t.type}>{t.type}{t.variants.length > 1 ? ` · ${t.variants.length}` : ""}</option>)}
              </select>
            </label>
            <span style={{ color: DIM }}>Colour</span>
            <div data-mob-colours={ty?.variants.length ?? 0} className="grid gap-1" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(76px, 1fr))" }}>
              {(ty?.variants ?? []).map((v) => (
                <button type="button" key={v.path} data-mob-colour={v.path} data-sim-swap-to={v.path} aria-pressed={v.path === here} title={variantWords(sp, v)}
                  onPointerEnter={() => setHover(v)} onPointerLeave={() => setHover((h) => (h === v ? null : h))} onClick={(e) => press(v, e)} data-mob-chosen={chosen.some((x) => x.path === v.path) ? "" : undefined}
                  className="flex min-w-0 flex-col items-center gap-0.5 rounded-md" style={{ padding: 3, color: v.path === here || chosen.some((x) => x.path === v.path) ? INK : DIM, background: chosen.some((x) => x.path === v.path) ? "rgba(93,255,168,.16)" : v.path === here ? "rgba(127,212,255,.18)" : "transparent", border: `1px solid ${chosen.some((x) => x.path === v.path) ? "rgba(93,255,168,.75)" : v.path === here ? "rgba(127,212,255,.6)" : "transparent"}`, font: "500 10px Inter, system-ui, sans-serif", cursor: "pointer" }}>
                  <span style={lit("100%")}>{thumb(v.path, "100%")}</span>
                  <span style={{ width: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textAlign: "center" }}>{v.colour}{v.age ? ` · ${v.age}` : ""}</span>
                </button>
              ))}
            </div>
          </>
        ) : <span style={{ color: DIM }}>No creature files listed (is the Helper on?)</span>}
      </div>
      {multi ? (
        <div data-mob-multi={chosen.length} className="flex shrink-0 items-center gap-1.5" style={{ padding: 6, borderTop: `1px solid ${EDGE}` }}>
          {chosen.length ? (
            <>
              <span className="min-w-0 flex-1 truncate" style={{ color: INK }}>{chosen.length} chosen</span>
              <button type="button" data-mob-clear="" onClick={() => setChosen([])} className="tactile rounded-md px-2" style={{ height: 26, color: INK, background: "rgba(255,255,255,.08)", border: `1px solid ${EDGE}`, font: "inherit" }}>Clear</button>
              <button type="button" data-mob-add-many={chosen.length} onClick={addAll} className="tactile rounded-md px-2" style={{ height: 26, color: "#04121c", background: "#5dffa8", border: 0, font: "inherit", fontWeight: 800 }}>Add {chosen.length}</button>
            </>
          ) : <span style={{ color: DIM }}>Ctrl-click (or Shift-click a run) to choose several and add them all at once.</span>}
        </div>
      ) : null}
    </div>
  );
}
