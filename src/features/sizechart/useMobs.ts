"use client";
/** 📏 SIZECHART: the mobs of the library (the Helper's list), each with its takes, and its model loaded, two at a time. */
import * as React from "react";
import table from "@/data/mobset.json";
import { modelUrl, useModelFolders } from "@/features/agents/coordpanel/files/data";
import { useScrapped } from "@/features/hub/scrap";
import { loadModel } from "@/features/hub/stage/body";
import { mobOf, mobsIn } from "./chart";
import { keepOnly, learn, setTakes, useChart } from "./store";
import { fixedFigure, modelFigure, type Figure } from "./lineup";

const PREFER: Record<string, string | undefined> = Object.fromEntries(Object.entries(table.species as Record<string, { default?: string }>).map(([id, s]) => [id, s.default]));
export type LibMob = { id: string; name: string; /** the take the chart draws */ file: string; takes: string[] };

/** Which take of a mob stands on the chart (J's choice, kept in this browser). */
const SHOWN = "polio.mobs.shown.v1";
const readShown = (): Record<string, string> => { try { return (JSON.parse(localStorage.getItem(SHOWN) ?? "{}") ?? {}) as Record<string, string>; } catch { return {}; } };

export function useMobs() {
  const { list, state } = useModelFolders(true);
  const scrapped = useScrapped((s) => s.list);
  const [shown, setShown] = React.useState<Record<string, string>>({});
  React.useEffect(() => setShown(readShown()), []);
  const project = list?.projects.find((p) => p.groups.some((g) => g.name.toLowerCase() === "creatures"))?.id ?? null;
  const mobs = React.useMemo<LibMob[]>(() => {
    const gone = new Set(scrapped.map((s) => s.id));
    const files = (list?.projects.find((p) => p.id === project)?.groups ?? []).filter((g) => g.name.toLowerCase() === "creatures").flatMap((g) => g.models)
      .filter((f) => !gone.has(`file:${f.path}`) && !gone.has(`creature:${(f.path.split("/")[1] ?? "").toLowerCase().replace(/[^a-z0-9]/g, "")}`));
    return mobsIn(files, PREFER).map((m) => ({ ...m, file: m.takes.includes(shown[m.id] ?? "") ? shown[m.id]! : m.takes[0]! }));
  }, [list, project, scrapped, shown]);
  const show = React.useCallback((id: string, file: string) => setShown((s) => { const n = { ...s, [id]: file }; try { localStorage.setItem(SHOWN, JSON.stringify(n)); } catch { /* this visit only */ } return n; }), []);

  /* the models, as figures that stand on the line */
  const figures = React.useRef(new Map<string, Figure & { file: string }>());
  const [loaded, setLoaded] = React.useState(0);
  const [bad, setBad] = React.useState<Record<string, string>>({});
  React.useEffect(() => {
    if (!project || !mobs.length) return;
    setTakes(Object.fromEntries(mobs.map((m) => [m.id, m.takes])));
    keepOnly(mobs.map((m) => m.id));
    const want = new Map(mobs.map((m) => [m.id, m]));
    for (const [id, f] of figures.current) if (want.get(id)?.file !== f.file) figures.current.delete(id);
    let off = false;
    const queue = mobs.filter((m) => !figures.current.has(m.id));
    const work = async () => {
      for (let m = queue.shift(); m && !off; m = queue.shift()) {
        try {
          const gltf = await loadModel(modelUrl(project, m.file));
          if (off) return;
          const f = modelFigure(m.id, gltf);
          if (!f) throw new Error("it has no body to measure");
          figures.current.set(m.id, Object.assign(f, { file: m.file }));
          learn(m.id, m.name, m.file, f.came);
          setLoaded((n) => n + 1);
        } catch (e) { if (!off) setBad((b) => ({ ...b, [m!.id]: (e as Error).message })); }
      }
    };
    void work(); void work();
    return () => { off = true; };
  }, [mobs, project]);
  return { state, project, mobs, show, figures, loaded, bad };
}

/** The person, the villager and the block (made once a view). */
export const makeFixed = () => [fixedFigure("block"), fixedFigure("steve"), fixedFigure("villager")];
/** The same model again, for the pair's own picture. */
export async function figureAgain(project: string, id: string): Promise<Figure | null> {
  if (id === "steve" || id === "villager") return fixedFigure(id);
  const file = useChart.getState().chart.mobs[id]?.file;
  return file && mobOf(file) ? modelFigure(id, await loadModel(modelUrl(project, file))) : null;
}
