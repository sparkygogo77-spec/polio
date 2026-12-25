"use client";
/**
 * 💬 QHUB6 item 5 (J, 29 Nov ~11:15: "I need a better system to navigate files, the files should show me which roud im
 * in in the coordinator panel"): at the top of the C-Panel's files, every picture round's takes by chat, each chat's
 * rounds newest first, the round J is in marked ("you are here"). One press opens a take: a model take in the model
 * view, a picture take big on the board. Only the newest round of each chat is open; the older ones fold.
 * 🎛 ROUNDDESK 2 (J, 30 Nov: "why isnt the rounds in this list of projects"): every open round of every chat is listed
 * (rounds, and questions with picture or model options), open ones first and unfolded with an "open" mark; answered
 * ones fold and fade.
 * 🔠 QBOARD (J, 1 Dec ~19:50: seven "megalodon_r2_t1" in MOBS round 6, "all the same thing … this is the simulation"):
 * a round lists its MODELS, one entry each ("Megalodon, take 1"), its clips as chips inside it (`takeGroups.ts`); a
 * round that shows clips of a model in a world is marked Scene, a round of different models Models.
 */
import * as React from "react";
import { HELPER_ORIGIN } from "../../context";
import { roundInView, type FileRound, type RoundTake } from "../../askRow";
import { setAskOn, useAsks, useRoundFiles, wantAsk } from "../../askStore";
import { modelTake, wantOption } from "../../shownOption";
import { useFloatModels } from "@/features/models/float/store";
import { openModel } from "@/features/models/float/open";
import { groupTakes, isScene } from "./takeGroups";
import { DeleteQuestion } from "../../inbox/DeleteQuestion";
import { useTextZoom } from "../../inbox/BoardLookBar";


function openTakeOf(r: FileRound, t: RoundTake): string {
  const m = modelTake(t, HELPER_ORIGIN);
  if (m) {
    /* 🗃 ANIMGROUP 2: opens the viewer from any page, sandbox open or not. */
    openModel({ ...m, ext: "glb" });
    setAskOn(r.id);
    return "";
  }
  wantAsk(r.id);
  wantOption(r.id, t.key);
  return "";
}

export function RoundFiles({ onSaid }: { onSaid: (s: string) => void }) {
  const groups = useRoundFiles((s) => s.groups);
  const on = useAsks((s) => s.on);
  const names = useFloatModels((s) => s.models.map((m) => m.name).join("\n"));
  const here = React.useMemo(() => roundInView(groups, on, names ? names.split("\n") : []), [groups, on, names]);
  const [open, setOpen] = React.useState<Record<string, boolean>>({});
  /* 🔠 QBOARD 2: J's text size from the Questions board. */
  const zoom = useTextZoom();
  if (!groups.length) return null;
  const openCount = groups.reduce((n, g) => n + g.rounds.filter((r) => r.open === true).length, 0);
  return (
    <section data-cpanel-rounds={groups.length} data-cpanel-rounds-open={openCount} aria-label="Takes by round" data-text-zoom={zoom} style={{ zoom, padding: "8px 10px 2px", display: "flex", flexDirection: "column", gap: 6 }}>
      <b style={{ fontSize: 12, color: "#d9d0ee", letterSpacing: ".04em" }}>TAKES BY ROUND{openCount ? <span data-cpanel-rounds-open-count="" style={{ fontWeight: 800, color: "#3dffae" }}> · {openCount} open</span> : null}{here ? <span style={{ fontWeight: 600, color: "#a9b6c8" }}> · you are in {(() => { for (const g of groups) { const r = g.rounds.find((x) => x.id === here); if (r) return `${g.code} round ${r.n}`; } return ""; })()}</span> : null}</b>
      {groups.map((g) => (
        <div key={g.lane} data-cpanel-rounds-chat={g.code} style={{ borderLeft: `3px solid ${g.tone}`, paddingLeft: 7, display: "flex", flexDirection: "column", gap: 3 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 800, color: g.tone }}>
            <span aria-hidden style={{ fontSize: 12, padding: "0 2px", borderRadius: 4, background: "rgba(255,255,255,.86)" }}>{g.icon}</span>{g.code}
            <span style={{ fontWeight: 600, color: "#a9b6c8" }}>· {g.rounds.length} {g.rounds.length === 1 ? "round" : "rounds"}</span>
          </span>
          {g.rounds.map((r, i) => {
            const isHere = r.id === here;
            const isOpen = r.open !== false;
            const shown = open[r.id] ?? (r.open === true || isHere || (i === 0 && r.open === undefined));
            const models = groupTakes(r.takes), scene = isScene(r.takes);
            return (
              <div key={r.id} data-cpanel-round={r.id} data-cpanel-round-here={isHere ? "1" : "0"} data-cpanel-round-open={isOpen ? "1" : "0"}
                style={{ opacity: isOpen || isHere ? 1 : 0.6, borderRadius: 7, padding: "3px 6px", background: isHere ? `${g.tone}22` : "transparent", border: `1px solid ${isHere ? g.tone : "rgba(255,255,255,.1)"}` }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <button type="button" data-cpanel-round-fold={r.id} aria-expanded={shown} title={r.title} onClick={() => setOpen((o) => ({ ...o, [r.id]: !shown }))}
                  className="appearance-none border-0 bg-transparent p-0 text-left [text-shadow:inherit] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                  style={{ cursor: "pointer", display: "flex", gap: 6, alignItems: "baseline", flex: 1, minWidth: 0, fontSize: 11.5, color: "#fff" }}>
                  <span aria-hidden style={{ color: "#a9b6c8" }}>{shown ? "▾" : "▸"}</span>
                  <b style={{ whiteSpace: "nowrap" }}>Round {r.n}</b>
                  <span data-cpanel-round-kind={scene ? "scene" : "models"} title={scene ? "A simulation: models placed in a world, doing things" : "Different models to pick from"} style={{ fontSize: 10, fontWeight: 800, padding: "0 6px", borderRadius: 999, color: scene ? "#04121c" : "#fff", background: scene ? "#ffd166" : "rgba(255,255,255,.14)" }}>{scene ? "Scene" : "Models"}</span>
                  {isHere ? <span data-cpanel-round-you="" style={{ fontSize: 10, fontWeight: 900, padding: "0 6px", borderRadius: 999, color: "#04121c", background: g.tone }}>you are here</span> : null}
                  {r.open === true ? <span data-cpanel-round-open-mark="" style={{ fontSize: 10, fontWeight: 900, color: "#3dffae" }}>open</span> : r.open === false ? <span style={{ fontSize: 10, color: "#a9b6c8" }}>answered</span> : i === 0 ? <span style={{ fontSize: 10, color: "#3dffae" }}>newest</span> : null}
                  <span style={{ marginLeft: "auto", fontSize: 10.5, color: "#a9b6c8" }}>{scene ? `${models.length} ${models.length === 1 ? "model" : "models"} · ${r.takes.length} clips` : `${models.length} ${models.length === 1 ? "model" : "models"}`}</span>
                </button>
                <DeleteQuestion id={r.id} title={r.title} what="round" style={{ height: 18, minWidth: 18, fontSize: 10 }} />
                </div>
                {shown ? (
                  <div style={{ display: "flex", flexDirection: scene ? "column" : "row", flexWrap: "wrap", gap: 4, marginTop: 3 }}>
                    {models.map((m) => (
                      <div key={m.id} data-cpanel-round-model={m.id} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 4 }}>
                        <button type="button" data-cpanel-round-take={`${r.id}:${m.first.key}`} title={`${m.name}${m.first.model ? ": opens in the model view" : ": opens big on the board"}`}
                          onClick={() => onSaid(openTakeOf(r, m.first))} style={{ padding: "2px 8px", borderRadius: 6, fontSize: 11, fontWeight: 800, color: "#fff", background: "rgba(255,255,255,.08)", border: `1px solid ${g.tone}88`, cursor: "pointer", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {m.first.model || m.first.glb ? "▶ " : ""}{m.name}{m.note ? <span style={{ fontWeight: 600, color: "#a9b6c8" }}> · {m.note}</span> : null}
                        </button>
                        {m.clips.map((c) => (
                          <button key={c.take.key} type="button" data-cpanel-round-clip={c.take.clip || c.take.key} title={`${m.name}: ${c.label}`} onClick={() => onSaid(openTakeOf(r, c.take))}
                            style={{ padding: "1px 7px", borderRadius: 999, fontSize: 10.5, fontWeight: 700, color: "#d9d0ee", background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.2)", cursor: "pointer", whiteSpace: "nowrap" }}>{c.label}</button>
                        ))}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ))}
    </section>
  );
}
