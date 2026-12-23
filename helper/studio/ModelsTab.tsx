/** J's models, newest first: type to narrow, press to open. */
import * as React from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ago, findModels, load, save, type Model } from "./data";

const mb = (n: number) => (n < 1e6 ? `${Math.max(1, Math.round(n / 1e3))} KB` : `${(n / 1e6).toFixed(1)} MB`);

export function ModelsTab({ shown, all, trouble, picked, onPick, onRefresh, busy }: { shown: boolean; all: Model[] | null; trouble: string; picked: string; onPick: (m: Model) => void; onRefresh: () => void; busy: boolean }) {
  const [query, setQuery] = React.useState<string>(() => load("models.query", ""));
  const [blends, setBlends] = React.useState<boolean>(() => load("models.blends", false));
  const late = React.useDeferredValue(query);
  const rows = React.useMemo(() => findModels(all ?? [], late, blends), [all, late, blends]);
  React.useEffect(() => { save("models.query", query); save("models.blends", blends); }, [query, blends]);
  const box = React.useRef<HTMLDivElement>(null);
  const v = useVirtualizer({ count: rows.length, getScrollElement: () => box.current, estimateSize: () => 50, overscan: 10, enabled: shown });
  React.useEffect(() => { box.current?.scrollTo({ top: 0 }); }, [late, blends]);
  const now = Date.now();
  return <section className="pane" hidden={!shown} aria-label="Models">
    <div className="tools">
      <div className="row"><input type="search" placeholder="Find a model: b23r opus" aria-label="Find a model" value={query} onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && rows[0]) onPick(rows[0]); }} />
        <button type="button" onClick={onRefresh} disabled={busy} title="Look in the folders again">{busy ? "Looking…" : "Refresh"}</button></div>
      <div className="row"><span className="dim" data-models-count={rows.length}>{all ? `${rows.length.toLocaleString()} ${rows.length === 1 ? "model" : "models"}` : "Reading your models…"}</span>
        <label className="check"><input type="checkbox" checked={blends} onChange={(e) => setBlends(e.target.checked)} /> Blender files too</label></div>
      {trouble ? <p role="alert" className="bad">{trouble}. {all ? "This is the last good list." : "Trying again soon."}</p> : null}
    </div>
    <div ref={box} className="list" data-models-list="">
      {all && !rows.length ? <p className="empty">No model has those words.</p> : null}
      <div style={{ height: v.getTotalSize(), position: "relative" }}>
        {v.getVirtualItems().map((it) => { const m = rows[it.index]!; return <button key={m.key} type="button" className="model" data-model={m.key} aria-current={picked === m.key} style={{ transform: `translateY(${it.start}px)` }} title={m.path} onClick={() => onPick(m)}>
          <b>{m.card?.title || m.name}</b>
          <span>{m.folder} · {ago(m.at, now)} · {mb(m.size)}{m.stats?.clips ? ` · ${m.stats.clips} ${m.stats.clips === 1 ? "clip" : "clips"}` : ""}{m.ext === "blend" ? " · Blender" : ""}</span>
        </button>; })}
      </div>
    </div>
  </section>;
}
