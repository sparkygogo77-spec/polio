"use client";
/** 📱 PHONEBUILD: his models, newest first, each opening full screen; its moves are big keys and it can join the sandbox. */
import * as React from "react";
import { readModelList, useModelList } from "../../agents/coordpanel/files/data";
import type { ModelStage } from "../../models/viewer";
import { modelUrl } from "./data";
import { ModelView, Moves } from "./ModelView";
import { Page, ago, go } from "./parts";

export type Model = { id: string; name: string; url: string; at: number };
/** The models every Builder has, so the page works before the PC's list is read. */
export const OWN: Model[] = [
  ...["A", "B", "C", "D", "E", "F"].map((t) => ({ id: `own:gun1911b_${t}`, name: `1911 ${t}`, url: `/models/gun1911b_${t}.glb`, at: 0 })),
  { id: "own:dark_lantern", name: "Dark lantern", url: "/models/dark_lantern.glb", at: 0 },
];
const pretty = (file: string) => file.replace(/\.glb$/i, "").replace(/[_-]+/g, " ");

export function useModels(): { list: Model[]; off: boolean } {
  const m = useModelList();
  React.useEffect(() => { void readModelList(); }, []);
  const list = React.useMemo(() => {
    const his = (m.list?.projects ?? []).flatMap((p) => p.groups.flatMap((g) => g.models.filter((x) => x.ext === "glb").map((x): Model => ({ id: `${p.id}:${x.path}`, name: pretty(x.name), url: modelUrl(x.path, p.id), at: x.at }))));
    return [...his.sort((a, b) => b.at - a.at), ...OWN];
  }, [m.list]);
  return { list, off: m.state === "off" || m.state === "old" };
}

export function ModelList({ onPick }: { onPick: (m: Model) => void }) {
  const { list, off } = useModels(), [find, setFind] = React.useState(""), [most, setMost] = React.useState(40);
  const words = find.toLowerCase().split(/\s+/).filter(Boolean), shown = list.filter((m) => words.every((w) => `${m.name} ${m.id}`.toLowerCase().includes(w)));
  return (
    <div className="ph-body">
      <input type="search" value={find} onChange={(e) => setFind(e.target.value)} aria-label="Find a model" placeholder="Find a model" style={{ marginBottom: 10 }} />
      {off ? <p className="ph-soft">Your PC’s models did not answer: only the ones in the Builder show.</p> : null}
      {shown.slice(0, most).map((m) => (
        <button key={m.id} type="button" data-ph-model={m.name} onClick={() => onPick(m)} style={{ width: "100%", justifyContent: "space-between", textAlign: "left", marginBottom: 8, overflowWrap: "anywhere" }}>
          <span>{m.name}</span><span className="ph-soft" style={{ flex: "0 0 auto" }}>{m.at ? ago(new Date(m.at).toISOString()) : ""}</span>
        </button>
      ))}
      {shown.length > most ? <button type="button" onClick={() => setMost(most + 80)} style={{ width: "100%" }}>More ({shown.length - most})</button> : null}
    </div>
  );
}

export function ModelsPage({ id }: { id: string }) {
  const { list } = useModels(), [ready, setReady] = React.useState<{ moves: string[]; stage: ModelStage | null }>({ moves: [], stage: null });
  const m = id ? list.find((x) => x.id === id) : undefined;
  const onReady = React.useCallback((moves: string[], stage: ModelStage | null) => setReady({ moves, stage }), []);
  if (!id) return <Page name="models" title="Models"><ModelList onPick={(x) => go(`models/${x.id}`)} /></Page>;
  return (
    <Page name="model" title={m?.name ?? "Reading your models…"} right={m ? <button type="button" data-ph-tosand="" onClick={() => go(`sandbox/${m.id}`)}>⛰ Sandbox</button> : null}>
      {m ? (
        <div className="ph-split">
          <ModelView show={m} onReady={onReady} />
          {ready.moves.length ? <div className="ph-side"><Moves {...ready} /></div> : null}
        </div>
      ) : null}
    </Page>
  );
}
