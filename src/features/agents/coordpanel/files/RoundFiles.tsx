"use client";
/**
 * 💬 QHUB6 item 5 (J, 29 Nov ~11:15: "I need a better system to navigate files, the files should show me which roud im
 * in in the coordinator panel"): at the top of the C-Panel's files, every picture round's takes by chat, each chat's
 * rounds newest first, the round J is in marked ("you are here"). One press opens a take: a model take in the model
 * view, a picture take big on the board. Only the newest round of each chat is open; the older ones fold.
 * 🎛 ROUNDDESK 2 (J, 30 Nov: "why isnt the rounds in this list of projects"): every open round of every chat is listed
 * (rounds, and questions with picture or model options), open ones first and unfolded with an "open" mark; answered
 * ones fold and fade.
 */
import * as React from "react";
import { HELPER_ORIGIN } from "../../context";
import { roundInView, type FileRound, type RoundTake } from "../../askRow";
import { setAskOn, useAsks, useRoundFiles, wantAsk } from "../../askStore";
import { modelTake, wantOption } from "../../shownOption";
import { useFloatModels } from "@/features/models/float/store";

type FloatHook = { view?: (src: { name: string; url: string; ext?: "glb" }) => string | null };
const floats = () => (window as unknown as { __floatModels?: FloatHook }).__floatModels ?? null;

function openTakeOf(r: FileRound, t: RoundTake): string {
  const m = modelTake(t, HELPER_ORIGIN);
  if (m) {
    const f = floats();
    if (!f?.view) return "The model view is on the Builder's board.";
    f.view({ ...m, ext: "glb" });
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
  if (!groups.length) return null;
  const openCount = groups.reduce((n, g) => n + g.rounds.filter((r) => r.open === true).length, 0);
  return (
    <section data-cpanel-rounds={groups.length} data-cpanel-rounds-open={openCount} aria-label="Takes by round" style={{ padding: "8px 10px 2px", display: "flex", flexDirection: "column", gap: 6 }}>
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
            return (
              <div key={r.id} data-cpanel-round={r.id} data-cpanel-round-here={isHere ? "1" : "0"} data-cpanel-round-open={isOpen ? "1" : "0"}
                style={{ opacity: isOpen || isHere ? 1 : 0.6, borderRadius: 7, padding: "3px 6px", background: isHere ? `${g.tone}22` : "transparent", border: `1px solid ${isHere ? g.tone : "rgba(255,255,255,.1)"}` }}>
                <button type="button" data-cpanel-round-fold={r.id} aria-expanded={shown} title={r.title} onClick={() => setOpen((o) => ({ ...o, [r.id]: !shown }))}
                  style={{ all: "unset", cursor: "pointer", display: "flex", gap: 6, alignItems: "baseline", width: "100%", fontSize: 11.5, color: "#fff" }}>
                  <span aria-hidden style={{ color: "#a9b6c8" }}>{shown ? "▾" : "▸"}</span>
                  <b style={{ whiteSpace: "nowrap" }}>Round {r.n}</b>
                  {isHere ? <span data-cpanel-round-you="" style={{ fontSize: 10, fontWeight: 900, padding: "0 6px", borderRadius: 999, color: "#04121c", background: g.tone }}>you are here</span> : null}
                  {r.open === true ? <span data-cpanel-round-open-mark="" style={{ fontSize: 10, fontWeight: 900, color: "#3dffae" }}>open</span> : r.open === false ? <span style={{ fontSize: 10, color: "#a9b6c8" }}>answered</span> : i === 0 ? <span style={{ fontSize: 10, color: "#3dffae" }}>newest</span> : null}
                  <span style={{ marginLeft: "auto", fontSize: 10.5, color: "#a9b6c8" }}>{r.takes.length} {r.takes.length === 1 ? "take" : "takes"}</span>
                </button>
                {shown ? (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 3 }}>
                    {r.takes.map((t) => (
                      <button key={t.key} type="button" data-cpanel-round-take={`${r.id}:${t.key}`} title={`${t.label}${t.model ? ` (${t.model}): opens in the model view` : ": opens big on the board"}`}
                        onClick={() => onSaid(openTakeOf(r, t))}
                        style={{ padding: "2px 8px", borderRadius: 6, fontSize: 11, fontWeight: 800, color: "#fff", background: "rgba(255,255,255,.08)", border: `1px solid ${g.tone}88`, cursor: "pointer", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {t.model ? "▶ " : ""}{t.model || t.key.toUpperCase()}
                      </button>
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
