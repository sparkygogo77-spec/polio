"use client";
/**
 * 📖 LANTERN_STORY_CAMPAIGN: the floating, draggable story box. It drives the real server-side campaign (lanternStory.ts):
 * a 5-act stepper (Earth → Moon → Doom), the live objective checklist for the current act (do / help buttons, progress bars,
 * co-op hands needed), the Act 3 ascent toggle (Lantern Flight vs Apollo Lander), simulate a co-op partner joining or
 * dropping, checkpoint rewind, the victory card (New Game+ / Boss Replay), and copies of the snapshot + Unreal/Fabric spec.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { Check, Copy, GripVertical, Lock, RotateCcw, UserMinus, UserPlus, X } from "lucide-react";
import { Button } from "@/core/ui";
import {
  ACTS, MAX_PLAYERS, OBJECTIVES, STORY_CAMPAIGN_SIM_SPEC, StoryCampaign, exportStorySnapshot,
  type AscentRoute, type StoryEvent, type StoryResult,
} from "./lanternStory";

const ME = "J";
const PARTNERS = ["Partner", "Rae", "Kit"];
const EMERALD = "#3dff7a";

const FAIL_WORDS: Record<string, string> = {
  locked: "do the earlier step first", other_route: "that's the other ascent route", group_closed: "already handled the other way",
  no_route: "pick Lantern Flight or Apollo Lander first", route_locked: "route is locked in now", full: "lobby is full (4 max)",
  not_host: "only the host can do that", cutscene: "cutscene playing — press Continue", already_done: "already done",
  wrong_act: "not in this act", not_victorious: "beat Doom first", bad_checkpoint: "that checkpoint is gone",
};

const say = (e: StoryEvent): string | null => {
  switch (e.type) {
    case "done": return `✓ ${OBJECTIVES.find((d) => d.id === e.id)?.label ?? e.id}`;
    case "act_complete": return `Act ${e.act} complete — ${e.name}`;
    case "checkpoint": return `Checkpoint: ${e.label}`;
    case "join": return `${e.id} ${e.rejoin ? "rejoined" : "joined"} in Act ${e.act}${(e.caughtUp as string[]).length ? ` (+${(e.caughtUp as string[]).length} catch-up items)` : ""}`;
    case "leave": return `${e.id} dropped out`;
    case "host": return `${e.id} is host now`;
    case "route": return `Ascent: ${e.route === "flight" ? "Lantern Flight" : "Apollo Lander"}`;
    case "rewind": return `Rewound to ${e.label}`;
    case "victory": return "🏆 The Iron Sovereign falls! New Game+ and Boss Replay unlocked";
    case "cutscene_end": return e.timedOut ? "Cutscene skipped (timeout)" : null;
    default: return null;
  }
};

export function LanternStoryPanel({ onClose }: { onClose: () => void }) {
  const camp = React.useRef<StoryCampaign>(null as unknown as StoryCampaign);
  if (!camp.current) camp.current = new StoryCampaign({ host: ME });
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  const [at, setAt] = React.useState({ x: 0, y: 0 });
  const [log, setLog] = React.useState<string[]>([]);
  const [note, setNote] = React.useState("");

  const take = (r: StoryResult | StoryEvent[], what = "") => {
    const events = Array.isArray(r) ? r : r.events;
    if (!Array.isArray(r) && !r.ok) setNote(`${what ? `${what}: ` : ""}${FAIL_WORDS[r.reason ?? ""] ?? r.reason}`);
    else setNote("");
    const lines = events.map(say).filter((x): x is string => !!x);
    if (lines.length) setLog((l) => [...lines.reverse(), ...l].slice(0, 8));
    redraw();
  };
  const drag = (e: React.PointerEvent) => {
    const sx = e.clientX - at.x, sy = e.clientY - at.y;
    const move = (m: PointerEvent) => setAt({ x: m.clientX - sx, y: m.clientY - sy });
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };
  const copy = async (what: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setNote(`${what} copied.`); } catch { setNote("Couldn't reach the clipboard (browser blocked it)."); }
  };

  const c = camp.current, s = c.s, act = s.core.act;
  const present = c.connected();
  const others = present.filter((p) => p.id !== ME);
  const host = present.find((p) => p.host);
  const restart = () => { camp.current = new StoryCampaign({ host: ME }); setLog([]); setNote(""); redraw(); };

  /** "Do it": me first, then partners lend a hand on co-op steps. */
  const doStep = (id: string) => {
    const d = OBJECTIVES.find((x) => x.id === id);
    if (!d) return;
    const r = c.contribute(ME, id);
    const ev = [...r.events];
    if (r.ok && d.coop && !c.isDone(id)) for (const p of others) { ev.push(...c.contribute(p.id, id, 0).events); if (c.isDone(id)) break; }
    take({ ...r, events: ev }, d.label);
  };
  const nudge = (id: string, amount: number) => take(c.contribute(ME, id, amount), OBJECTIVES.find((x) => x.id === id)?.label);
  const route = (r: AscentRoute) => take(c.chooseAscent(ME, r), "Ascent");
  const addPartner = () => {
    const name = PARTNERS.find((n) => !c.player(n)?.connected);
    if (!name) { setNote(FAIL_WORDS.full ?? ""); return; }
    take(c.join(name), name);
  };
  const dropPartner = () => { const p = others[others.length - 1]; if (p) take(c.leave(p.id), p.id); };
  const continueCutscene = () => { const ev: StoryEvent[] = []; for (const p of present) ev.push(...c.ackCutscene(p.id).events); take(ev); };

  const ascent = s.core.choices.ascent;
  const actSteps = OBJECTIVES.filter((d) => d.act === act);

  const box = <div role="dialog" aria-label="Lantern story campaign" data-lantern-story onWheel={(ev) => ev.stopPropagation()}
    onPointerDown={(ev) => ev.stopPropagation()}
    style={{ transform: `translate(${at.x}px, ${at.y}px)` }}
    className="fixed right-4 top-20 z-[60] flex max-h-[85vh] w-[440px] max-w-[95vw] flex-col overflow-hidden rounded-xl border border-white/10 bg-black/75 text-small text-white shadow-2xl backdrop-blur-md">
    <div className="flex cursor-grab items-center gap-1 border-b border-white/10 px-2 py-1.5" onPointerDown={drag}>
      <GripVertical className="size-3.5 opacity-60" />
      <span className="font-bold" style={{ color: EMERALD }}>📖 Lantern story</span>
      <span className="ml-2 text-[11px] opacity-70" data-story-players={present.length}>
        {present.length} player{present.length === 1 ? "" : "s"}{s.mode === "boss_replay" ? " · Boss Replay" : s.meta.ngPlus ? ` · NG+${s.meta.ngPlus}` : ""}
      </span>
      <button aria-label="Restart" className="ml-auto rounded p-0.5 hover:bg-white/10" onClick={restart}><RotateCcw className="size-3.5" /></button>
      <button aria-label="Close" className="rounded p-0.5 hover:bg-white/10" onClick={onClose}><X className="size-3.5" /></button>
    </div>

    <div className="space-y-2 overflow-y-auto p-2">
      {/* act stepper */}
      <ol className="flex gap-1" data-story-act={act}>
        {ACTS.map((a) => {
          const done = s.victory || a.id < act, now = a.id === act && !s.victory;
          return (
            <li key={a.id} title={`${a.name} · ${a.place}`} data-story-step={a.id} data-state={done ? "done" : now ? "now" : "later"}
              className="flex-1 rounded border px-1 py-0.5 text-center text-[10px] leading-tight"
              style={{ borderColor: done || now ? EMERALD : "rgba(255,255,255,.12)", background: done ? `${EMERALD}22` : now ? "rgba(255,255,255,.08)" : "transparent", opacity: done || now ? 1 : 0.55 }}>
              <div className="font-semibold">{done ? <Check className="inline size-3" /> : `Act ${a.id}`}</div>
              <div className="truncate opacity-80">{a.name}</div>
            </li>
          );
        })}
      </ol>

      {s.victory ? (
        <div className="space-y-1 rounded border p-2 text-[11px]" style={{ borderColor: EMERALD }} data-story-victory="">
          <div className="text-[13px] font-bold" style={{ color: EMERALD }}>🏆 Campaign complete</div>
          <div>The Iron Sovereign is down. Route taken: {s.core.done.includes("a3_lander_burn") ? "Apollo Lander" : "Lantern Flight"} · MIB handled by {s.core.done.includes("a2_ally") ? `${s.core.choices.ally === "wizard" ? "the Wizard" : "the Loyal Knight"}` : "exposing the agents"}.</div>
          <div className="opacity-75">Clears: {s.meta.clears} · Lantern synergy {c.flags().synergyLevel} · {s.checkpoints.length} checkpoints</div>
          <div className="flex gap-1 pt-1">
            <Button size="xs" data-story-ngplus="" onClick={() => { const r = c.startNewGamePlus(ME); take(r, "New Game+"); }}>New Game+</Button>
            <Button size="xs" variant="ghost" data-story-boss-replay="" onClick={() => { const r = c.startBossReplay(ME); take(r, "Boss Replay"); }}>Boss Replay</Button>
          </div>
        </div>
      ) : (
        <>
          <div className="text-[11px] opacity-80">
            <span className="font-semibold">Act {act} — {ACTS[act - 1]?.name}</span> · {ACTS[act - 1]?.place}
            {act >= 3 && " · 0.22G"}
          </div>

          {s.cutscene && (
            <div className="flex items-center gap-2 rounded bg-white/10 p-1.5 text-[11px]" data-story-cutscene={s.cutscene.id}>
              <span>🎬 Cutscene: {s.cutscene.id.replace(/^cs_/, "").replace(/_/g, " ")} ({s.cutscene.acks.length}/{present.length} watched)</span>
              <Button size="xs" className="ml-auto" onClick={continueCutscene}>Continue</Button>
            </div>
          )}

          {act === 3 && (
            <div className="flex items-center gap-1 text-[11px]" data-story-ascent={ascent ?? ""}>
              <span className="opacity-80">Ascent:</span>
              {(["flight", "lander"] as AscentRoute[]).map((r) => (
                <button key={r} type="button" disabled={c.routeLocked() && ascent !== r} onClick={() => route(r)}
                  className="rounded border px-2 py-0.5 transition active:scale-95 disabled:opacity-40"
                  style={{ borderColor: ascent === r ? EMERALD : "rgba(255,255,255,.2)", background: ascent === r ? `${EMERALD}22` : "transparent" }}>
                  {r === "flight" ? "🟢 Lantern Flight" : "🚀 Apollo Lander"}
                </button>
              ))}
              {c.routeLocked() && <Lock className="size-3 opacity-60" aria-label="route locked" />}
              {ascent === "lander" && <span className="ml-auto opacity-70">seats: {c.landerSeats().join(" + ")}</span>}
            </div>
          )}

          {/* objectives */}
          <ul className="space-y-1" data-story-objectives="">
            {actSteps.map((d) => {
              const st = c.status(d.id), pr = s.core.progress[d.id];
              if (st === "other_route" && d.route && d.route !== ascent) return null;
              const pct = pr ? Math.min(100, (pr.amount / d.target) * 100) : st === "done" ? 100 : 0;
              const open = st === "available" && !s.cutscene;
              const hands = d.coop ? `${pr?.by.length ?? 0}/${c.coopNeed()} hands` : "";
              return (
                <li key={d.id} data-story-objective={d.id} data-state={st}
                  className="rounded bg-white/5 p-1.5 text-[11px]" style={{ opacity: st === "locked" || st === "group_closed" ? 0.5 : 1 }}>
                  <div className="flex items-center gap-1">
                    {st === "done" ? <Check className="size-3.5" style={{ color: EMERALD }} /> : st === "available" ? <span className="inline-block size-2 rounded-full" style={{ background: EMERALD }} /> : <Lock className="size-3 opacity-60" />}
                    <span className={st === "done" ? "line-through opacity-70" : ""}>{d.label}</span>
                    {d.coop && <span className="rounded bg-white/10 px-1 text-[10px]">co-op {hands}</span>}
                    {st === "group_closed" && <span className="text-[10px] opacity-70">(handled the other way)</span>}
                    {open && d.id === "a2_ally" && <>
                      <Button size="xs" variant="ghost" className="ml-auto" onClick={() => take(c.chooseAlly(ME, "knight"), "Knight")}>Knight</Button>
                      <Button size="xs" variant="ghost" onClick={() => take(c.chooseAlly(ME, "wizard"), "Wizard")}>Wizard</Button>
                    </>}
                    {open && d.id !== "a2_ally" && d.id !== "a3_choose" && <>
                      {d.target > 1 && <Button size="xs" variant="ghost" className="ml-auto" onClick={() => nudge(d.id, Math.max(1, d.target / 4))}>+{d.target > 10 ? "25%" : "1"}</Button>}
                      <Button size="xs" className={d.target > 1 ? "" : "ml-auto"} data-story-do={d.id} onClick={() => doStep(d.id)}>{d.coop && others.length ? "Do it together" : "Complete"}</Button>
                    </>}
                  </div>
                  {d.target > 1 && st !== "group_closed" && (
                    <div className="mt-1 h-1.5 overflow-hidden rounded bg-white/10"><div className="h-full" style={{ width: `${pct}%`, background: EMERALD }} /></div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      {/* co-op */}
      <div className="flex flex-wrap items-center gap-1 rounded bg-white/5 p-1.5 text-[11px]" data-story-coop="">
        <span className="opacity-80">Team:</span>
        {present.map((p) => <span key={p.id} className="rounded bg-white/10 px-1" title={p.caughtUp.join(", ")}>{p.host ? "★ " : ""}{p.id}{p.joinedAct > 1 ? ` (in at Act ${p.joinedAct})` : ""}</span>)}
        <Button size="xs" variant="ghost" className="ml-auto" disabled={present.length >= MAX_PLAYERS} data-story-join="" onClick={addPartner}><UserPlus className="size-3" />Simulate co-op join</Button>
        <Button size="xs" variant="ghost" disabled={!others.length} onClick={dropPartner}><UserMinus className="size-3" />Drop</Button>
      </div>

      {/* checkpoints */}
      <details className="rounded bg-white/5 p-1.5 text-[11px]">
        <summary className="cursor-pointer select-none opacity-80">Checkpoints ({s.checkpoints.length})</summary>
        <ul className="mt-1 space-y-0.5">
          {s.checkpoints.map((k) => (
            <li key={k.idx} className="flex items-center gap-1">
              <span className="truncate">{k.label}</span>
              <Button size="xs" variant="ghost" className="ml-auto" disabled={host?.id !== ME} data-story-rewind={k.idx} onClick={() => take(c.rewind(ME, k.idx), "Rewind")}>Rewind</Button>
            </li>
          ))}
        </ul>
      </details>

      {/* export */}
      <div className="grid grid-cols-2 gap-1">
        <Button size="xs" variant="ghost" data-story-copy-snapshot="" onClick={() => copy("Snapshot", JSON.stringify(exportStorySnapshot(c)))}><Copy className="size-3" />Snapshot JSON</Button>
        <Button size="xs" variant="ghost" data-story-copy-spec="" onClick={() => copy("Unreal / Fabric spec", JSON.stringify(STORY_CAMPAIGN_SIM_SPEC, null, 2))}><Copy className="size-3" />Unreal / Fabric spec</Button>
      </div>
      {note && <p role="status" className="text-[11px] opacity-80">{note}</p>}
      {log.length > 0 && <ul className="space-y-0.5 border-t border-white/10 pt-1 text-[11px] opacity-80" data-story-log="">
        {log.map((l, i) => <li key={`${i}-${l}`}>{l}</li>)}
      </ul>}
    </div>
  </div>;
  return typeof document === "undefined" ? box : createPortal(box, document.body);
}
