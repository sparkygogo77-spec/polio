"use client";
/**
 * 🔊 SOUNDMAP page (`/sound?view=map`): every model of the Lanterns project, each animation step and state, and the
 * sound it plays (which, at what frame, how loud, made / borrowed from Minecraft / missing); then the gaps with what
 * would fit; then Save, which downloads `soundmap.json` (what the mod reads, `assets/lanternring/soundmap.json`) with J's
 * track edits in it. `?view=track` shows the thin track alone over 🎞 ANIMMAP's queue.
 */
import * as React from "react";
import { Download } from "lucide-react";
import { useAnimMap } from "@/features/animmap/AnimMap";
import { gaps, modFile, shortName, soundMap, soundsJsonAdds, type MapRow } from "./soundmap.ts";
import { SoundTrack, useSoundMap } from "./SoundTrack";
import { download } from "./player";
import { SoundStudio } from "./SoundStudio";
import { EveryEar } from "@/features/soundear/EveryEar";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)", RED = "#ff6b7a", TINT = "#9fb6ff";
const SANS = "Inter, system-ui, sans-serif";
const SRC: Record<MapRow["source"], { label: string; colour: string }> = {
  made: { label: "made", colour: "#3ddc84" }, minecraft: { label: "Minecraft", colour: TINT }, missing: { label: "missing", colour: RED },
};

export function SoundMapPage({ view }: { view: "map" | "track" }) {
  const am = useAnimMap();
  const sm = useSoundMap();
  React.useEffect(() => { am.load(); sm.load(); }, [am, sm]);
  const save = () => {
    const file = modFile(sm.edits);
    const enc = new TextEncoder();
    download("soundmap.json", enc.encode(JSON.stringify(file, null, 2)), "application/json");
    const adds = soundsJsonAdds(file);
    if (Object.keys(adds).length) download("sounds.json-additions.json", enc.encode(JSON.stringify(adds, null, 2)), "application/json");
  };
  const head = (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
      <h1 style={{ margin: 0, font: `700 18px ${SANS}`, color: INK }}>Sound map</h1>
      <span style={{ color: DIM, font: `500 12px ${SANS}` }}>Lanterns: every animation and state, and its sound</span>
      <span style={{ flex: 1 }} />
      <a href="/sound?view=all" style={{ color: DIM, font: `600 12px ${SANS}` }}>Every sound</a>
      <a href="/sound?view=track" style={{ color: DIM, font: `600 12px ${SANS}` }}>Track</a>
      <a href="/sound?view=map" style={{ color: DIM, font: `600 12px ${SANS}` }}>Map</a>
      <button type="button" data-soundmap-save="" onClick={save} title="Download soundmap.json for the mod (assets/lanternring/soundmap.json)"
        style={{ display: "flex", alignItems: "center", gap: 6, height: 30, padding: "0 12px", borderRadius: 8, border: `1px solid ${TINT}`, background: `${TINT}22`, color: INK, font: `600 12px ${SANS}`, cursor: "pointer" }}>
        <Download size={13} /> Save for the mod
      </button>
    </div>
  );
  const wrap = (body: React.ReactNode) => <div style={{ minHeight: "100vh", padding: 20, background: "#0b0a1a", color: INK, font: `500 12px ${SANS}` }}>{head}{body}</div>;

  if (view === "track") {
    return wrap(
      <div style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: 900 }}>
        <span style={{ color: DIM }}>{am.queue.length ? `${am.queue.length} queued in the animation map` : "Queue animations in the animation map (Lanterns → Animations) and their sounds show here."}</span>
        <SoundTrack queue={am.queue} />
      </div>,
    );
  }

  const map = soundMap();
  const g = gaps();
  const cell: React.CSSProperties = { padding: "4px 8px", borderBottom: `1px solid ${EDGE}`, textAlign: "left", verticalAlign: "top" };
  return wrap(
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 340px", gap: 18, alignItems: "start" }}>
      <table data-soundmap-table="" style={{ borderCollapse: "collapse", width: "100%" }}>
        <thead><tr style={{ color: DIM }}>{["Step", "Sound", "Frame", "Volume", "Pitch", "Kind", "From"].map((h) => <th key={h} style={{ ...cell, fontWeight: 600 }}>{h}</th>)}</tr></thead>
        <tbody>
          {map.map((m) => (
            <React.Fragment key={m.model}>
              <tr><td colSpan={7} style={{ ...cell, paddingTop: 14, color: INK, font: `700 13px ${SANS}` }}>{m.label}</td></tr>
              {m.rows.map((r, i) => {
                const e = sm.edits[`${r.step}~${m.rows.filter((x, j) => x.step === r.step && j < i).length}`];
                const s = SRC[e?.sound ? "minecraft" : r.source];
                return (
                  <tr key={i} data-soundmap-row={r.step} data-source={r.source}>
                    <td style={cell}>{r.label}</td>
                    <td style={{ ...cell, color: r.source === "missing" && !e?.sound ? RED : INK }} title={e?.sound ?? r.sound}>{e?.mute ? "muted" : r.source === "missing" && !e?.sound ? "missing" : shortName(e?.sound ?? r.sound)}{e ? " (edited)" : ""}</td>
                    <td style={cell}>{r.source === "missing" ? "" : `${e?.tick ?? r.tick}${r.guessed ? "?" : ""}`}</td>
                    <td style={cell}>{r.source === "missing" ? "" : `${Math.round((e?.volume ?? r.volume) * 100)}%`}</td>
                    <td style={cell}>{r.source === "missing" ? "" : r.pitch}</td>
                    <td style={{ ...cell, color: s.colour }}>{s.label}</td>
                    <td style={{ ...cell, color: DIM }}>{r.where}</td>
                  </tr>
                );
              })}
            </React.Fragment>
          ))}
        </tbody>
      </table>
      <aside data-soundmap-gaps="" style={{ position: "sticky", top: 20, display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ font: `700 13px ${SANS}` }}>Gaps: {g.length} with no sound</div>
        {g.map((r) => (
          <div key={r.step} data-soundmap-gap={r.step} style={{ padding: "6px 8px", borderRadius: 8, border: `1px dashed ${RED}88`, background: "rgba(255,107,122,.06)" }}>
            <div style={{ fontWeight: 600 }}>{r.label} <span style={{ color: DIM, fontWeight: 500 }}>({r.model})</span></div>
            <div style={{ color: DIM, marginTop: 2 }}>{r.suggest}</div>
          </div>
        ))}
        <div style={{ color: DIM, marginTop: 6 }}>Frames are game ticks from the step's start (20 a second); "?" is a guess. Nothing here is downloaded or made: the suggestions say which sound fits or what to make.</div>
      </aside>
    </div>,
  );
}

/** `/sound`: the studio, or with `?view=map` / `?view=track` the sound map. */
export function SoundRoute() {
  const view = React.useMemo(() => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("view")), []);
  if (view === "all") return <EveryEar links={[["/sound", "Studio"], ["/sound?view=map", "Map"]].map(([h, w]) => <a key={h} href={h} style={{ color: DIM, font: `600 12px ${SANS}` }}>{w}</a>)} />;
  return view === "map" || view === "track" ? <SoundMapPage view={view} /> : <SoundStudio />;
}
