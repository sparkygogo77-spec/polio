/** 📏 SIZECHART: the size chart page alone, and the sandbox's own stage under it for the pair (what FloatModels does round it). */
import "@/core/registry"; // first, as in the Builder: the pages list and the features import each other
import * as React from "react";
import { createRoot } from "react-dom/client";
import { SizeChart } from "@/features/sizechart/SizeChart";
import { useChartLive } from "@/features/sizechart/live";
import { useSandbox } from "@/features/creatures/sandbox";
import { simFor } from "@/features/hub/hubData";
import { ModelStage } from "@/features/models/viewer";

type Src = { name: string; url: string };
let show: (s: Src) => void = () => {};
let stage: ModelStage | null = null;
const getStage = () => stage;

function Sandbox() {
  const [src, setSrc] = React.useState<Src | null>(null), [ready, setReady] = React.useState(false), host = React.useRef<HTMLDivElement>(null);
  const guests = useSandbox((s) => s.guests);
  show = setSrc;
  React.useEffect(() => {
    if (!src || !host.current) return;
    const st = new ModelStage(host.current, { floating: true });
    void (async () => { await st.load(src.url, src.name); const sim = simFor(src.url); if (sim) await st.setWorld(sim.world); stage = st; useSandbox.getState().bind("light", src.url, src.name); setReady(true); })();
    return () => { stage = null; st.dispose(); };
  }, [src]);
  useChartLive(getStage, ready && src ? src.url : undefined);
  React.useEffect(() => { if (ready) void stage?.setGuests(guests.map((g) => { const w = simFor(g.url)?.world; return { ...g, floor: w ? w.floor : true, y: 0, water: !!w?.water }; })); }, [ready, guests]);
  return <div ref={host} data-light-sandbox="" style={{ position: "fixed", inset: 0, display: src ? "block" : "none", background: "#06030c" }} />;
}
(window as unknown as { __floatModels: unknown }).__floatModels = {
  sandbox: (l: Src[]) => { useSandbox.getState().open(l[0]!.url, l.slice(1)); show(l[0]!); return "light"; },
  sceneNow: () => ({ view: useSandbox.getState().view, scene: useSandbox.getState().scene() }),
  sandboxState: () => (stage ? { main: useSandbox.getState().main, mainAt: stage.whereIs("main"), mainRadius: stage.mainRadius(), mainSize: stage.sizeNow(), guests: stage.guestsState() } : null),
};
createRoot(document.getElementById("root")!).render(<><SizeChart /><Sandbox /></>);
