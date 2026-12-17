"use client";
/**
 * 🏠 HOMEFIX 3 (J, 17 Dec 2026: "questions adn the sandbox shouldnbt be the only way for me to get to the models well,
 * our home ise messed up"): Home's Models tab. Every model a chat has made for him (each picture round's take with a
 * model file), newest first, each with its picture and his score. One press leaves Home and opens it in the sandbox,
 * on the anvil, the way a round's ▶ Sandbox does.
 */
import * as React from "react";
import { Box } from "lucide-react";
import { readLanes, useLive } from "@/features/agents/feed";
import { pictureUrl, type LanesFeed, type PictureRound, type RoundOption } from "@/features/agents/lanes";
import { modelTake } from "@/features/agents/shownOption";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { askRoundFor } from "@/features/sandrounds/store";
import { useDrafts } from "@/features/verdict/drafts";
import { useVerdicts } from "@/features/verdict/verdictStore";
import { scoreColour } from "@/features/verdict/verdictRules";
import { AskPic } from "@/features/rounds/AskPic";
import { leaveHome } from "./store";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)", SANS = "Inter, system-ui, sans-serif";

export type HomeModel = { id: string; round: string; key: string; name: string; picture: string; at: number; option: RoundOption };

/** Every take with a model file, newest round first (a round's own order inside it). One per model file. */
export function modelsOf(rounds: readonly PictureRound[]): HomeModel[] {
  const out: HomeModel[] = [], seen = new Set<string>();
  const sorted = rounds.filter((r) => r?.id && r.options?.length).map((r, i) => ({ r, i, t: Date.parse(r.at || "") || 0 })).sort((a, b) => b.t - a.t || b.i - a.i);
  for (const { r, t } of sorted) for (const o of r.options) {
    const take = modelTake(o, HELPER_ORIGIN);
    if (!take || seen.has(take.url)) continue;
    seen.add(take.url);
    out.push({ id: `${r.id}:${o.key}`, round: r.id, key: o.key, name: take.name || o.label || o.key, picture: o.picture, at: t, option: o });
  }
  return out;
}

/** His score for a take: the draft he is giving, else the saved one, under the round or any of its sets. */
function useScore(): (m: HomeModel) => number | null {
  const drafts = useDrafts((s) => s.all), went = useVerdicts((s) => s.all);
  return React.useCallback((m: HomeModel) => {
    const pick = (all: Record<string, Record<string, { score?: number } | undefined> | undefined>) => {
      const own = all[m.round]?.[m.key]?.score; if (own) return own;
      for (const q of Object.keys(all)) if (q.startsWith(`${m.round}/`)) { const s = all[q]?.[m.key]?.score; if (s) return s; }
      return null;
    };
    return pick(drafts as never) ?? pick(went as never);
  }, [drafts, went]);
}

/** Opens one take the way a round's ▶ Sandbox does: the round in the sandbox, this one on the anvil. */
async function openModel(m: HomeModel) {
  const { openAllTakes } = await import("@/features/agents/RoundSwap");
  const said = openAllTakes([m.option as never]);
  if (!said) askRoundFor(m.round, m.key);
  return said;
}

export function ModelsPane() {
  const rounds = useLive((s) => s.lanes.feed?.rounds), base = useLive((s) => s.lanes.base), reached = useLive((s) => s.lanes.reached);
  const list = React.useMemo(() => modelsOf(rounds ?? []), [rounds]);
  const scoreOf = useScore();
  const [said, setSaid] = React.useState("");
  React.useEffect(() => { if (!rounds) void readLanes(); }, [rounds]);
  React.useEffect(() => {
    /* For the check (tests/homefix-3.mjs): what the tab lists, and a feed to list as if the chats had written it. */
    (window as unknown as { __homeModels?: unknown }).__homeModels = {
      list: () => modelsOf(useLive.getState().lanes.feed?.rounds ?? []).map((m) => ({ id: m.id, name: m.name, at: m.at })),
      feed: (f: LanesFeed) => useLive.setState((s) => ({ lanes: { ...s.lanes, feed: f, reached: true } })),
    };
  }, []);
  const go = (m: HomeModel) => leaveHome(() => { void openModel(m).then((r) => { if (r) setSaid(r); }); });
  if (!list.length) return <div data-home-models="0" style={{ padding: 12, color: DIM, font: `500 12px ${SANS}` }}>{rounds || reached ? "No models yet: a chat's first model take shows here." : "Reading your models…"}</div>;
  return (
    <div data-home-models={list.length} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 8, padding: 12 }}>
      {said ? <div role="status" style={{ gridColumn: "1 / -1", color: "#ffd86b", font: `500 12px ${SANS}` }}>{said}</div> : null}
      {list.map((m) => {
        const score = scoreOf(m);
        return (
          <button key={m.id} type="button" data-home-model={m.id} title={`Open ${m.name} in your sandbox`} onClick={() => go(m)}
            style={{ all: "unset", cursor: "pointer", display: "flex", flexDirection: "column", gap: 5, padding: 6, borderRadius: 10, border: `1px solid ${score ? scoreColour(score) : EDGE}`, background: "rgba(10,8,26,0.55)", color: INK, font: `600 12px ${SANS}`, minWidth: 0 }}>
            <span style={{ position: "relative", display: "block" }}>
              {m.picture ? <AskPic src={pictureUrl(base, m.picture)} kind="model" style={{ width: "100%", aspectRatio: "4 / 3", borderRadius: 7 }} />
                : <span style={{ display: "grid", placeItems: "center", width: "100%", aspectRatio: "4 / 3", borderRadius: 7, background: "rgba(255,255,255,0.05)", color: "#ffb454" }}><Box size={26} /></span>}
              {score ? <span data-home-model-score={score} style={{ position: "absolute", top: 4, right: 4, minWidth: 20, height: 20, padding: "0 5px", borderRadius: 10, display: "grid", placeItems: "center", background: scoreColour(score), color: "#0b0616", font: `800 11px ${SANS}` }}>{score}</span> : null}
            </span>
            <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{m.name}</span>
          </button>
        );
      })}
    </div>
  );
}
