"use client";
/**
 * 🔊 SOUNDEAR: every sound there is (`/sound?view=all`), on the Builder's own sound page: each creature and gun of the
 * sandbox with its moments, there or missing, a press plays it (and a second press on the row's name plays them one after
 * the other); what it is made of and where it came from; then everything in the mod that makes a noise, own or borrowed.
 * Scoring happens on the moving model, in the sound rounds.
 */
import * as React from "react";
import { Play as PlayIcon } from "lucide-react";
import { MADE, hear, load, type Voice } from "./ear";
import { GUNS, THINGS, type Thing } from "./earRules";
import modList from "./mod.json";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)", RED = "#ff6b7a", GREEN = "#4ff08f";
const SANS = "Inter, system-ui, sans-serif";
interface ModRow { name: string; group: string; has: string[]; missing: string[]; borrowed: string[]; own: string[]; fits?: string }
const MOD = modList as unknown as ModRow[];
const WORD: Record<string, string> = { shot_1: "near 1", shot_2: "near 2", shot_3: "near 3", silenced_1: "silenced 1", silenced_2: "silenced 2", dry_click: "empty click", mag_release: "magazine catch", mag_out: "magazine out", mag_in: "magazine in", slide_back: "slide back", slide_release: "slide let go", slide_home: "slide home", slide_lock: "slide locks open", case_eject: "case on the floor", attack: "attack", beam: "beam" };
const word = (m: string) => WORD[m] ?? m.replace(/_/g, " ");
/** What each creature must have at least, and each gun. */
export const NEED = { creature: ["idle", "attack", "hurt", "death"], gun: ["shot_1", "far", "indoors", "silenced_1", "dry_click", "mag_release", "mag_out", "mag_in", "slide_back", "slide_home"] };
const ORDER = ["idle", "howl", "roar", "call", "attack", "claw", "beam", "hurt", "death", "step"];
/** A thing's moments: what is there in a sensible order, then what is missing. */
export function momentsOf(t: Thing): { m: string; there: boolean }[] {
  const there = Object.keys(MADE).filter((k) => k.startsWith(`${t.id}/`)).map((k) => k.split("/")[1]!), need = t.id.startsWith("gun_") ? NEED.gun : NEED.creature;
  const at = (m: string) => { const i = (t.id.startsWith("gun_") ? Object.keys(WORD) : ORDER).indexOf(m); return i < 0 ? 50 : i; };
  return [...there.sort((a, b) => at(a) - at(b)).map((m) => ({ m, there: true })), ...need.filter((m) => !there.includes(m)).map((m) => ({ m, there: false }))];
}

export function EveryEar({ links }: { links: React.ReactNode }) {
  /* the last one heard keeps its line up to read; `going` is whether it still sounds */
  const [now, setNow] = React.useState<string>(""), [going, setGoing] = React.useState(false);
  const line = React.useRef<{ timer: number; voice: Voice | null }>({ timer: 0, voice: null });
  const play = React.useCallback((ids: string[]) => {
    window.clearTimeout(line.current.timer);
    const id = ids[0];
    if (!id) { setGoing(false); return; }
    setNow(id); setGoing(true); void load(id);
    line.current.voice = hear(id, { solo: true });
    line.current.timer = window.setTimeout(() => play(ids.slice(1)), (MADE[id]?.s ?? 1) * 1000 + 250);
  }, []);
  React.useEffect(() => { const l = line.current; return () => { window.clearTimeout(l.timer); l.voice?.stop(); }; }, []);
  const all = [...THINGS, ...GUNS].map((t) => ({ t, ms: momentsOf(t) })), missing = all.reduce((n, x) => n + x.ms.filter((m) => !m.there).length, 0), n = Object.keys(MADE).length;
  const row = ({ t, ms }: { t: Thing; ms: { m: string; there: boolean }[] }) => {
    const mine = now.startsWith(`${t.id}/`) ? MADE[now] : null;
    return (
      <section key={t.id} data-ear-thing={t.id} style={{ padding: "8px 0", borderBottom: `1px solid ${EDGE}`, display: "grid", gridTemplateColumns: "170px minmax(0, 1fr)", gap: 10, alignItems: "start" }}>
        <button type="button" data-ear-all={t.id} onClick={() => play(ms.filter((x) => x.there).map((x) => `${t.id}/${x.m}`))} title={`Hear all of ${t.name}, one after the other`} className="tactile" style={{ display: "flex", alignItems: "center", gap: 6, height: 28, padding: "0 8px", border: 0, background: "none", color: INK, font: `700 13px ${SANS}`, cursor: "pointer", textAlign: "left" }}><span aria-hidden>{t.emoji}</span>{t.name}</button>
        <div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
            {ms.map(({ m, there }) => { const id = `${t.id}/${m}`, on = going && now === id; return there
              ? <button key={m} type="button" data-ear-play={id} aria-pressed={on} onClick={() => play([id])} title={MADE[id]!.layers.join("; ")} className="tactile" style={{ display: "inline-flex", alignItems: "center", gap: 5, height: 28, padding: "0 10px", borderRadius: 8, border: `1px solid ${on ? GREEN : EDGE}`, background: on ? `${GREEN}2e` : "rgba(255,255,255,.05)", color: INK, font: `600 12px ${SANS}`, cursor: "pointer" }}><PlayIcon size={10} color={GREEN} fill={GREEN} />{word(m)}</button>
              : <span key={m} data-ear-missing={id} style={{ height: 28, padding: "6px 10px", borderRadius: 8, border: `1px dashed ${RED}`, color: RED }}>{word(m)}: missing</span>; })}
          </div>
          {mine ? <div data-ear-made="" style={{ marginTop: 6, color: DIM }}><b style={{ color: INK }}>{word(now.split("/")[1]!)}</b> · {mine.s} s · {mine.layers.join("; ")}</div> : null}
        </div>
      </section>
    );
  };
  return (
    <div data-ear-page="" style={{ minHeight: "100vh", padding: 20, background: "#0b0a1a", color: INK, font: `500 12px ${SANS}` }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginBottom: 8 }}>
        <h1 style={{ margin: 0, font: `700 18px ${SANS}` }}>Every sound</h1>
        <span style={{ color: DIM }}>{n} in the sandbox, <span style={{ color: missing ? RED : GREEN }}>{missing ? `${missing} missing` : "none missing"}</span></span>
        <span style={{ flex: 1 }} />
        {links}
      </div>
      <p style={{ margin: "0 0 8px", color: DIM, maxWidth: 760 }}>Press one to hear it; press a name to hear all of its sounds in a row. Every one was worked out here from layers of tones and noise: no recordings, so there is no licence on any of them.</p>
      {all.map(row)}
      <h2 style={{ margin: "22px 0 4px", font: `700 15px ${SANS}` }}>In the mod today</h2>
      <p style={{ margin: "0 0 8px", color: DIM, maxWidth: 760 }}>{MOD.length} things in the game make a noise. Most borrow Minecraft's. These files are .ogg already, so the mod can take them as they are.</p>
      <table data-ear-mod="" style={{ borderCollapse: "collapse", width: "100%" }}>
        <thead><tr style={{ color: DIM }}>{["What", "Kind", "Its own", "Borrowed from Minecraft", "No sound set for", "Ready here"].map((h) => <th key={h} style={{ padding: "4px 8px", textAlign: "left", fontWeight: 600, borderBottom: `1px solid ${EDGE}` }}>{h}</th>)}</tr></thead>
        <tbody>{MOD.map((r) => (
          <tr key={r.name}>
            {[<b key="n">{r.name}</b>, r.group, r.own.join(", ").replace(/_/g, " "), r.borrowed.slice(0, 6).join(", ").replace(/_/g, " ") + (r.borrowed.length > 6 ? ` and ${r.borrowed.length - 6} more` : ""), <span key="m" style={{ color: RED }}>{r.missing.join(", ")}</span>, r.fits ? <button key="f" type="button" className="tactile" onClick={() => document.querySelector(`[data-ear-thing="${r.fits}"]`)?.scrollIntoView({ block: "center" })} style={{ border: 0, background: "none", color: GREEN, font: `600 12px ${SANS}`, cursor: "pointer", padding: 0 }}>{[...THINGS, ...GUNS].find((t) => t.id === r.fits)?.name}</button> : ""].map((c, i) => <td key={i} style={{ padding: "4px 8px", borderBottom: `1px solid ${EDGE}`, verticalAlign: "top" }}>{c}</td>)}
          </tr>))}</tbody>
      </table>
    </div>
  );
}
