"use client";
/**
 * 🎛 LIVETUNE: the World button (settings of the whole sandbox) in the sandbox's control row and the panel it opens. Every registered setting
 * (`registry.ts`), searchable, folded by group; a change moves the sandbox at once; a changed setting is lit green with
 * its own reset; Undo / Redo / Reset all at the top; the last changes with who made them (J or a chat) at the foot.
 *
 * Mounting the button also ties the settings to this sandbox (`bindScope`, `bindStage`) and opens the chats' door
 * (`window.__tune`), so a chat can change a setting while the panel is shut.
 */
import * as React from "react";
import { Redo2, RotateCcw, SlidersHorizontal, Undo2 } from "lucide-react";
import type { ModelStage } from "@/features/models/viewer";
import { bindScope, canRedo, canUndo, change, changed, groups, history, read, redo, reset, resetAll, search, subscribe, undo, versionNow, type Setting, type TuneValue } from "./registry";
import { bindStage, registerStageSettings } from "./stageSettings";
import { installDoor } from "./door";
import { listenForChats } from "./remote";

const chip: React.CSSProperties = { height: 24, color: "#fff", background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.2)", fontSize: 11.5, fontWeight: 600, borderRadius: 6, padding: "0 6px", display: "inline-flex", alignItems: "center", gap: 4 };
const on = (v: boolean): React.CSSProperties => (v ? { ...chip, background: "rgba(63,182,255,.3)", border: "1px solid #3fb6ff" } : chip);
const GREEN = "#4ff08f";
const CHAT = "#7fd4ff";

const useVersion = () => React.useSyncExternalStore(subscribe, versionNow, () => 0);

/** The button (and the binding). `id` is the sandbox view's id: its changes are kept under it. */
export function TuneButton({ stage, id }: { stage: () => ModelStage | null; id: string }) {
  const [open, setOpen] = React.useState(false);
  const box = React.useRef<HTMLDivElement>(null);
  useVersion();
  React.useEffect(() => {
    registerStageSettings();
    installDoor();
    const off = bindStage(stage);
    const deaf = listenForChats();
    bindScope(id);
    /* The model loads after the row shows: put this sandbox's kept values on once it is there. */
    let tries = 0;
    const t = setInterval(() => { tries++; if (stage()) { bindScope(id); clearInterval(t); } else if (tries > 60) clearInterval(t); }, 500);
    return () => { clearInterval(t); off(); deaf(); };
  }, [stage, id]);
  React.useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("pointerdown", away, true); window.removeEventListener("keydown", esc); };
  }, [open]);
  const n = changed().length;
  return (
    <div ref={box} data-tune-root={open ? "open" : "shut"} className="relative shrink-0">
      <button type="button" data-tune-toggle="" aria-expanded={open} title="World: settings for the whole sandbox, live, undoable" className="tactile" style={on(open)} onClick={() => setOpen((v) => !v)}>
        <SlidersHorizontal className="size-3.5" />World{n ? <b data-tune-count={n} style={{ color: GREEN }}>{n}</b> : null}
      </button>
      {open ? <TunePanel /> : null}
    </div>
  );
}

export function TunePanel() {
  useVersion();
  const [q, setQ] = React.useState("");
  const [openGroups, setOpenGroups] = React.useState<Record<string, boolean>>({});
  const [said, setSaid] = React.useState("");
  const hits = search(q);
  const n = changed().length;
  const say = (r: { ok: boolean; error?: string } | null) => setSaid(r && !r.ok && "error" in r ? String(r.error) : "");
  const last = history().slice(-4).reverse();
  return (
    <div role="dialog" aria-labelledby="tune-world-heading" data-tune-panel="" className="absolute flex flex-col gap-2 rounded-lg p-2"
      style={{ bottom: 32, left: 0, width: 330, maxHeight: "min(70vh, 560px)", zIndex: 31, background: "rgba(10,6,20,.95)", border: "1px solid rgba(255,255,255,.2)", color: "#fff", fontFamily: "Inter, system-ui, sans-serif", fontSize: 12 }}>
      <h3 id="tune-world-heading" className="flex items-baseline gap-2 font-bold" style={{ margin: 0, fontSize: 13 }}>
        World<span style={{ color: "#a9b6c8", fontSize: 11, fontWeight: 500 }}>Applies to the whole sandbox</span>
      </h3>
      <div className="flex items-center gap-1">
        <input data-tune-search="" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a setting" aria-label="Find a setting"
          className="min-w-0 flex-1 rounded-md px-2 outline-none" style={{ height: 24, background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.2)", color: "#fff" }} />
        <button type="button" data-tune-undo="" disabled={!canUndo()} title="Undo the last change" aria-label="Undo" className="tactile" style={{ ...chip, opacity: canUndo() ? 1 : 0.4 }} onClick={() => say(undo("J"))}><Undo2 className="size-3.5" /></button>
        <button type="button" data-tune-redo="" disabled={!canRedo()} title="Redo" aria-label="Redo" className="tactile" style={{ ...chip, opacity: canRedo() ? 1 : 0.4 }} onClick={() => say(redo("J"))}><Redo2 className="size-3.5" /></button>
        <button type="button" data-tune-reset-all="" disabled={!n} title={n ? `Put all ${n} changed back` : "Nothing changed"} className="tactile" style={{ ...chip, opacity: n ? 1 : 0.4 }} onClick={() => resetAll("J")}><RotateCcw className="size-3.5" />All</button>
      </div>
      {said ? <div data-tune-said="" style={{ color: "#ffd479" }}>{said}</div> : null}
      <div className="flex min-h-0 flex-col gap-1 overflow-y-auto pr-0.5">
        {groups().map((g) => {
          const rows = hits.filter((s) => s.group === g);
          if (!rows.length) return null;
          const lit = rows.filter((s) => isChanged(s)).length;
          const unfolded = !!q.trim() || !!openGroups[g];
          return (
            <section key={g} data-tune-group={g} data-open={unfolded ? "1" : "0"}>
              <button type="button" data-tune-group-toggle={g} aria-expanded={unfolded} className="tactile flex w-full items-center justify-between rounded-md px-1.5 text-left font-bold"
                style={{ height: 24, background: "rgba(255,255,255,.04)", color: "#9fd8ff" }} onClick={() => setOpenGroups((o) => ({ ...o, [g]: !unfolded }))}>
                <span>{g}</span><span style={{ color: lit ? GREEN : "#a9b6c8", fontWeight: 600 }}>{lit ? `${lit} changed` : rows.length}</span>
              </button>
              {unfolded ? <div className="flex flex-col gap-1 px-1 pt-1">{rows.map((s) => <Row key={s.key} s={s} onSay={say} />)}</div> : null}
            </section>
          );
        })}
        {!hits.length ? <div style={{ color: "#a9b6c8" }}>No setting has those words.</div> : null}
      </div>
      {last.length ? (
        <div data-tune-log="" className="flex flex-col gap-0.5 pt-1" style={{ borderTop: "1px solid rgba(255,255,255,.12)", color: "#c9d3e3", fontSize: 11 }}>
          {last.map((c, i) => (
            <div key={`${c.at}-${i}`} data-tune-log-row={c.key} data-who={c.who} className="truncate">
              <b style={{ color: c.who === "J" ? "#fff" : CHAT }}>{c.who}</b> · {labelOf(c.key)} {show(c.from)} → <b style={{ color: GREEN }}>{show(c.to)}</b>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

const labelOf = (key: string) => search("").find((s) => s.key === key)?.label ?? key;
const show = (v: TuneValue | null) => (v === null ? "–" : typeof v === "boolean" ? (v ? "on" : "off") : typeof v === "number" ? String(Math.round(v * 100) / 100) : v);
function isChanged(s: Setting) {
  const v = read(s.key);
  if (v === null) return false;
  return typeof v === "number" && typeof s.def === "number" ? Math.abs(v - s.def) > 1e-9 : v !== s.def;
}

function Row({ s, onSay }: { s: Setting; onSay: (r: { ok: boolean; error?: string } | null) => void }) {
  const v = read(s.key);
  const lit = isChanged(s);
  const off = v === null;
  return (
    <div data-tune-row={s.key} data-changed={lit ? "1" : "0"} title={`${s.hint ?? ""}${s.hint ? "\n" : ""}Default ${show(s.def)} · ${s.owner}`} className="flex items-center gap-1.5" style={{ minHeight: 24, opacity: off ? 0.45 : 1 }}>
      <span className="w-[104px] shrink-0 truncate" style={{ color: lit ? GREEN : "#fff", fontWeight: lit ? 700 : 500 }}>{s.label}</span>
      <span className="flex min-w-0 flex-1 items-center gap-1">
        {s.kind === "number" ? (
          <>
            <input type="range" data-tune-input={s.key} disabled={off} min={s.min} max={s.max} step={s.step ?? "any"} value={typeof v === "number" ? v : Number(s.def)}
              onChange={(e) => onSay(change(s.key, Number(e.target.value), "J"))} className="min-w-0 flex-1" style={{ accentColor: lit ? GREEN : "#3fb6ff" }} />
            <span data-tune-value={s.key} className="w-[46px] shrink-0 text-right tabular-nums">{show(v)}{s.unit && s.unit.length <= 2 ? s.unit : ""}</span>
          </>
        ) : s.kind === "toggle" ? (
          <button type="button" data-tune-input={s.key} disabled={off} aria-pressed={v === true} className="tactile" style={on(v === true)} onClick={() => onSay(change(s.key, !(v === true), "J"))}>{v === true ? "On" : "Off"}</button>
        ) : (
          <span className="flex flex-wrap gap-1">
            {s.choices?.map((c) => (
              <button key={c.value} type="button" data-tune-input={s.key} data-choice={c.value} disabled={off} aria-pressed={v === c.value} className="tactile" style={on(v === c.value)} onClick={() => onSay(change(s.key, c.value, "J"))}>{c.label}</button>
            ))}
          </span>
        )}
      </span>
      <button type="button" data-tune-reset={s.key} aria-label={`Reset ${s.label}`} title={`Back to ${show(s.def)}`} disabled={!lit} className="tactile inline-flex size-5 shrink-0 items-center justify-center rounded" style={{ opacity: lit ? 1 : 0.2, color: GREEN }} onClick={() => onSay(reset(s.key, "J"))}>
        <RotateCcw className="size-3" />
      </button>
    </div>
  );
}
