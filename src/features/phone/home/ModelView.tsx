"use client";
/**
 * 📱 PHONEBUILD: one model in the Builder's own viewer, filling its room: one finger turns, two move and zoom. The next
 * model of the same round keeps the place and zoom of the camera, so takes are judged from the same spot.
 */
import * as React from "react";
import type { ModelStage } from "../../models/viewer";
import { groupClips } from "../../models/clipGroups";

export type Shown = { url: string; name: string; clip?: string };
/** A load this old no longer holds the line (the phone's own give-up, home/data.ts): the next model gets its turn. */
const WAIT_MS = 15_000;
type View = { p: number[]; t: number[] };
const viewOf = (s: ModelStage): View => ({ p: s.camera.position.toArray(), t: s.controls.target.toArray() });
export function ModelView({ show, keep, onReady }: { show: Shown; /** The same word keeps the camera from model to model. */ keep?: string; onReady?: (moves: string[], stage: ModelStage | null) => void }) {
  const host = React.useRef<HTMLDivElement>(null), stage = React.useRef<ModelStage | null>(null), held = React.useRef("");
  const [words, setWords] = React.useState("Loading…");
  const ready = React.useRef(onReady);
  ready.current = onReady;
  /** One load at a time on the one stage, each for WAIT_MS at most: a stuck one never blocks the models after it. */
  const line = React.useRef<Promise<void>>(Promise.resolve());
  /** The newest pick, and whether a load of it is still waiting or going. */
  const want = React.useRef<{ again: () => void } | null>(null), due = React.useRef(false);
  /** The model last put on top in its turn, and the camera he has on it: a late old model changes neither. */
  const shown = React.useRef<object | null>(null), view = React.useRef<View | null>(null);
  React.useEffect(() => () => {
    const s = stage.current, w = window as unknown as { __phone?: ModelStage };
    if (s && w.__phone === s) delete w.__phone;
    s?.dispose();
    stage.current = null;
  }, []);
  React.useEffect(() => {
    let gone = false, landed = false, mods: [typeof import("../../models/viewer"), typeof import("./light")] | null = null;
    setWords("Loading…");
    ready.current?.([], null);
    /** `turn.late`: its wait ran out, so the models after it may have started. `back`: the same model again, so his view of it comes back. */
    const open = async (turn: { late: boolean }, back: boolean) => {
      if (gone || !host.current || !mods) return;
      const [{ ModelStage }, { lighten }] = mods;
      if (!stage.current) {
        const made = (stage.current = new ModelStage(host.current, { floating: true }));
        made.controls.enableZoom = true;
        lighten(made);
        made.controls.addEventListener("change", () => { if (made.root === shown.current) view.current = viewOf(made); });
      }
      const s = stage.current, same = back || (!!keep && held.current === keep);
      /* the camera to keep is his own, never the one a late old model came in with */
      const at = s.root === shown.current ? viewOf(s) : view.current ?? viewOf(s);
      let failed = false;
      try { await s.load(show.url, show.name); } catch { failed = true; }
      if (want.current === me) due.current = false;
      if (failed) { if (!gone) setWords("This model did not open. Is your PC on?"); return; }
      if (stage.current !== s) return;
      if (turn.late && want.current !== me) {
        /* A late old model is on top now. The wanted one goes on again, unless it is still on its way (it lands on top). */
        if (!due.current) want.current?.again();
        return;
      }
      /* before the `gone` check: a model skipped past must still hand its camera on to the next one */
      const to = turn.late ? view.current ?? at : at;
      if (same) s.setViewAt(to.p, to.t);
      shown.current = s.root;
      view.current = viewOf(s);
      held.current = keep ?? "";
      if (gone) return;
      landed = true;
      const moves = groupClips(s.clipList()).map((g) => g.key);
      const first = show.clip ? moves.find((m) => m === show.clip) ?? moves.find((m) => m.includes(show.clip!)) : moves.length > 1 ? moves[0] : undefined;
      if (first) s.playGroup(first);
      s.dirty = true;
      setWords("");
      ready.current?.(moves, s);
      (window as unknown as { __phone?: ModelStage }).__phone = s;
    };
    const broke = () => { if (!gone) setWords("The viewer did not open. Check your connection, then load this page again."); };
    const queue = (back: boolean) => {
      line.current = line.current.then(() => new Promise<void>((next) => {
        /* The slow load is not stopped: still the wanted model, it lands as usual. Only the line moves on. */
        const turn = { late: false }, timer = setTimeout(() => { turn.late = true; next(); }, WAIT_MS);
        void open(turn, back).catch(broke).finally(() => { clearTimeout(timer); next(); });
      }));
    };
    const me = { again: () => { if (gone) return; due.current = true; setWords("Loading…"); ready.current?.([], null); queue(landed); } };
    want.current = me;
    due.current = true;
    Promise.all([import("../../models/viewer"), import("./light")]).then((m) => { mods = m; queue(false); }).catch(broke);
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
