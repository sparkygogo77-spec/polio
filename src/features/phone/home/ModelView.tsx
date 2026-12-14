"use client";
/**
 * 📱 PHONEBUILD: one model in the Builder's own viewer, filling its room: one finger turns, two move and zoom. The next
 * model of the same round keeps the place and zoom of the camera, so takes are judged from the same spot.
 */
import * as React from "react";
import type { ModelStage } from "../../models/viewer";
import { groupClips } from "../../models/clipGroups";

export type Shown = { url: string; name: string; clip?: string };
export function ModelView({ show, keep, onReady }: { show: Shown; /** The same word keeps the camera from model to model. */ keep?: string; onReady?: (moves: string[], stage: ModelStage | null) => void }) {
  const host = React.useRef<HTMLDivElement>(null), stage = React.useRef<ModelStage | null>(null), held = React.useRef("");
  const [words, setWords] = React.useState("Loading…");
  const ready = React.useRef(onReady);
  ready.current = onReady;
  React.useEffect(() => () => { stage.current?.dispose(); stage.current = null; }, []);
  React.useEffect(() => {
    let gone = false;
    setWords("Loading…");
    ready.current?.([], null);
    void Promise.all([import("../../models/viewer"), import("./light")]).then(async ([{ ModelStage }, { lighten }]) => {
      if (gone || !host.current) return;
      if (!stage.current) { stage.current = new ModelStage(host.current, { floating: true }); stage.current.controls.enableZoom = true; lighten(stage.current); }
      const s = stage.current, same = !!keep && held.current === keep;
      const p = s.camera.position.toArray(), t = s.controls.target.toArray();
      try { await s.load(show.url, show.name); } catch { if (!gone) setWords("This model did not open. Is your PC on?"); return; }
      if (gone) return;
      if (same) s.setViewAt(p, t);
      held.current = keep ?? "";
      const moves = groupClips(s.clipList()).map((g) => g.key);
      const first = show.clip ? moves.find((m) => m === show.clip) ?? moves.find((m) => m.includes(show.clip!)) : moves.length > 1 ? moves[0] : undefined;
      if (first) s.playGroup(first);
      s.dirty = true;
      setWords("");
      ready.current?.(moves, s);
      (window as unknown as { __phone?: ModelStage }).__phone = s;
    });
    return () => { gone = true; };
  }, [show.url, show.name, show.clip, keep]);
  return (
    <div className="ph-stage" data-ph-stage={words ? "wait" : "ready"} data-ph-shown={show.name}>
      <div ref={host} className="host" />
      {words ? <p style={{ position: "absolute", left: 12, top: 4, margin: 0 }}>{words}</p> : null}
    </div>
  );
}

/** Play or pause, and every move as a big key. */
export function Moves({ moves, stage }: { moves: string[]; stage: ModelStage | null }) {
  const [on, setOn] = React.useState(""), [held, setHeld] = React.useState(false);
  React.useEffect(() => { setOn(""); setHeld(!!stage?.paused); }, [stage, moves]);
  if (!stage || !moves.length) return null;
  const now = on || groupClips(stage.clipList()).find((g) => g.running)?.key || "";
  const hold = () => { stage.paused = !stage.paused; stage.dirty = true; setHeld(stage.paused); };
  return (
    <div className="ph-row" data-ph-moves={moves.length}>
      <button type="button" className="go" data-ph-play={held ? "paused" : "playing"} aria-label={held ? "Play" : "Pause"} onClick={hold} style={{ flex: "0 0 64px", fontSize: 20 }}>{held ? "▶" : "❚❚"}</button>
      <div className="ph-scroll">
        {moves.map((m) => <button key={m} type="button" data-ph-move={m} aria-pressed={now === m} onClick={() => { stage.playGroup(m); setOn(m); setHeld(false); }}>{m.replace(/^g_/, "").replace(/[_|.]+/g, " ")}</button>)}
      </div>
    </div>
  );
}
