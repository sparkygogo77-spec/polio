"use client";
/**
 * 🏠 HOMEFIX 3 (J, 17 Dec 2026): Home's Models tab. Every model a chat has made for him (each picture round's
 * take with a model file), cleanly categorized, searchable, and sortable (Newest, Top rated, Unrated, A–Z).
 * One press leaves Home and opens it in the sandbox: with its round while that is open, by itself once it closed (`openModel.ts`).
 */
import { constructs, showConstruct } from "./constructs";
import * as React from "react";
import { Box, RefreshCw, Search } from "lucide-react";
import { readLanes, useLive } from "@/features/agents/feed";
import { agoOf, pictureUrl, type Decision, type DecisionOption, type LanesFeed, type PictureRound, type RoundOption } from "@/features/agents/lanes";
import { modelTake } from "@/features/agents/shownOption";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { useDrafts } from "@/features/verdict/drafts";
import { useVerdicts } from "@/features/verdict/verdictStore";
import { scoreColour } from "@/features/verdict/verdictRules";
import { AskPic } from "@/features/rounds/AskPic";
import { an94Name } from "@/features/models/modelGrid";
import { categoryOf, type HomeCategory } from "./category";
import { openHomeModel } from "./openModel";
import { leaveHome } from "./store";
import { firstCards, namePieces, PAGE } from "./modelCards";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)", SANS = "Inter, system-ui, sans-serif";

export type HomeSort = "newest" | "top" | "unrated" | "az";
export type HomeModel = { id: string; round: string; lane: string; category: HomeCategory; key: string; name: string; picture: string; /** When it was posted; 0 when nothing says. */ at: number; option: RoundOption | DecisionOption };

const CATEGORIES: readonly ("All" | HomeCategory)[] = ["All", "Doom", "Guns", "Mobs", "Lanterns & Rings", "Other"];

/** What a card says: the file's name, but the two AN-94 sets say which they are (C127). `name` itself stays the file's. */
const shownName = (m: HomeModel) => an94Name(m.name, m.option.glb) ?? m.name;

function ModelName({ name }: { name: string }) {
  const { stem, ext } = namePieces(name);
  return <>{stem.map((p, i) => <React.Fragment key={i}>{i ? <wbr /> : null}{p}</React.Fragment>)}{ext ? <span style={{ whiteSpace: "nowrap" }}>{ext}</span> : null}</>;
}

/** Every take with a model file, from rounds and questions, newest first and the undated last. One per model file. */
export function modelsOf(rounds: readonly PictureRound[], questions: readonly Decision[] = []): HomeModel[] {
  const out: HomeModel[] = [], seen = new Set<string>();
  const sorted = [
    ...questions.map((d) => ({ id: d.id, lane: d.about, title: d.question, at: d.asked || d.askedAt, options: d.options })),
    ...rounds.map((r) => ({ id: r.id, lane: r.lane, title: r.title, at: r.at, options: r.options })),
  ]
    .filter((r) => r.id && r.options?.length)
    .map((r, i) => ({ r, i, t: Date.parse(r.at || "") || 0 }))
    .sort((a, b) => b.t - a.t || b.i - a.i);
  for (const { r, t } of sorted) for (const o of r.options) {
    const take = modelTake(o, HELPER_ORIGIN);
    if (!take || seen.has(take.url)) continue;
    seen.add(take.url);
    const name = take.name || o.label || o.key;
    out.push({
      id: `${r.id}:${o.key}`,
      round: r.id,
      lane: r.lane || "",
      category: categoryOf(r.id, r.lane || "", r.title || "", name, take.url),
      key: o.key,
      name,
      picture: o.picture,
      at: t,
      option: o,
    });
  }
  return out;
}

/** `term` from the start of a word, whatever joins its letters ("an-94" finds an94, AN_94). `whole`: a number at its end stops there (never 94 in 941). */
function wordTest(term: string, whole: boolean): RegExp | null {
  const chars = term.match(/[\p{L}\p{N}]/gu);
  if (!chars) return null;
  const digit = (c: string) => /\p{N}/u.test(c);
  return new RegExp(`(?<!${digit(chars[0]!) ? "\\p{N}" : "[\\p{L}\\p{N}]"})${chars.join("[^\\p{L}\\p{N}]*")}${whole && digit(chars[chars.length - 1]!) ? "(?!\\p{N})" : ""}`, "iu");
}

/** A name as it is compared whole: no file ending, no case, nothing between its letters ("AN-94.glb" is "an94"). */
const bareName = (s: string) => s.toLowerCase().replace(/\.(glb|gltf)$/, "").replace(/[^\p{L}\p{N}]/gu, "");

/** The hits, best first: the name itself, the words together in a name, any other way a name has them, then only a round or lane. Each keeps its order. */
function rankHits<T extends { names: readonly string[] }>(hits: readonly T[], q: string, phrase: RegExp | null, inName: (m: T) => boolean): T[] {
  const bare = bareName(q), tiers: T[][] = [[], [], [], []];
  for (const m of hits) tiers[bare && m.names.some((s) => bareName(s) === bare) ? 0 : phrase && m.names.some((s) => phrase.test(s)) ? 1 : inName(m) ? 2 : 3]!.push(m);
  return tiers.flat();
}

/**
 * The models a search finds, best first (`rankHits`). Letters and a number together ("an-94", "ak 47") name a thing, so they are read as words: the
 * number whole and in the name, not a piece of some id ("titan-94", "…941823"). Nothing that way, and it is any piece of
 * the name, round or lane, as every other search is; its words may also stand apart in the name ("red dot": "Dot sight, red").
 */
export function searchModels<T extends { names: readonly string[]; ids: readonly string[] }>(all: readonly T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...all];
  if (/\p{L}/u.test(q) && /\p{N}/u.test(q)) for (const whole of [true, false]) {
    const phrase = wordTest(q, whole), terms = q.split(/\s+/).flatMap((t) => wordTest(t, whole) ?? []);
    const inName = (m: T) => terms.every((t) => m.names.some((s) => t.test(s)));
    const hits = all.filter((m) => (phrase && [...m.names, ...m.ids].some((s) => phrase.test(s))) || inName(m));
    if (hits.length) return rankHits(hits, q, phrase, inName);
  }
  const has = (s: string) => s.toLowerCase().includes(q);
  const terms = q.split(/\s+/).flatMap((t) => wordTest(t, false) ?? []);
  const inName = (m: T) => m.names.some(has) || (terms.length > 0 && terms.every((t) => m.names.some((s) => t.test(s))));
  return rankHits(all.filter((m) => inName(m) || m.ids.some(has)), q, wordTest(q, false), inName);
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

export function ModelsPane() {
  const rounds = useLive((s) => s.lanes.feed?.rounds), questions = useLive((s) => s.lanes.feed?.questions), base = useLive((s) => s.lanes.base), reached = useLive((s) => s.lanes.reached);
  const all = React.useMemo(() => modelsOf(rounds ?? [], questions ?? []), [rounds, questions]);
  const scoreOf = useScore();
  const [sort, setSort] = React.useState<HomeSort>("newest");
  const [cat, setCat] = React.useState<"All" | HomeCategory>("All");
  const [grouped, setGrouped] = React.useState(true);
  const [query, setQuery] = React.useState("");
  React.useEffect(() => { void readLanes(); }, []);
  React.useEffect(() => {
    /* For the check (tests/homefix-3.mjs): what the tab lists, and a feed to list as if the chats had written it. */
    (window as unknown as { __homeModels?: unknown }).__homeModels = {
      list: () => modelsOf(useLive.getState().lanes.feed?.rounds ?? [], useLive.getState().lanes.feed?.questions ?? []).map((m) => ({ id: m.id, name: m.name, at: m.at })),
      feed: (f: LanesFeed) => useLive.setState((s) => ({ lanes: { ...s.lanes, feed: f, reached: true } })),
    };
  }, []);

  const counts = React.useMemo(() => {
    const map: Record<"All" | HomeCategory, number> = { All: all.length, Doom: 0, Guns: 0, Mobs: 0, "Lanterns & Rings": 0, Other: 0 };
    for (const m of all) map[m.category]++;
    return map;
  }, [all]);

  const sorted = React.useMemo(() => {
    const inCat = all.filter((m) => cat === "All" || m.category === cat);
    const copy = searchModels(inCat.map((m) => ({ m, names: [m.name, shownName(m)], ids: [m.round, m.lane] })), query).map((x) => x.m);
    if (sort === "newest") return copy;
    if (sort === "az") return copy.sort((a, b) => shownName(a).localeCompare(shownName(b)));
    if (sort === "top") return copy.sort((a, b) => (scoreOf(b) ?? -1) - (scoreOf(a) ?? -1) || b.at - a.at);
    return copy.sort((a, b) => ((scoreOf(a) === null ? 0 : 1) - (scoreOf(b) === null ? 0 : 1)) || b.at - a.at);
  }, [all, cat, query, sort, scoreOf]);

  const sections = React.useMemo(() => {
    if (!grouped || cat !== "All") return [{ label: cat === "All" ? "" : cat, items: sorted }];
    const buckets = new Map<HomeCategory, HomeModel[]>();
    for (const m of sorted) {
      const arr = buckets.get(m.category);
      if (arr) arr.push(m); else buckets.set(m.category, [m]);
    }
    return [...buckets.entries()].map(([label, items]) => ({ label, items }));
  }, [sorted, grouped, cat]);

  /* C123: more cards come as the foot of the list scrolls into view, or on a press; a new search or sort starts at the top again. */
  const view = `${cat}|${sort}|${grouped}|${query}`;
  const [more, setMore] = React.useState({ view, limit: PAGE });
  const limit = more.view === view ? more.limit : PAGE;
  const shown = React.useMemo(() => firstCards(sections, limit), [sections, limit]);
  const left = Math.max(0, sorted.length - limit);
  const showMore = React.useCallback(() => setMore({ view, limit: limit + PAGE }), [view, limit]);
  const foot = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = foot.current;
    if (!el || !left || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((seen) => { if (seen.some((e) => e.isIntersecting)) showMore(); }, { root: el.closest("[data-home-body]"), rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [left, showMore]);

  const go = (m: HomeModel) => leaveHome(() => void openHomeModel(m));
  const shelf = <div data-constructs="" className="flex flex-wrap items-center gap-2 rounded-xl p-2" style={{background:"#10251f", border:"1px solid #275845"}}>
    <strong className="min-w-0 break-words" style={{fontSize:12,color:"#b6f5d2"}}>Lantern constructs</strong>
    {constructs.map(([key, name]) => <button key={key} type="button" onClick={() => showConstruct(key)}
      className="rounded-md px-2 py-1 text-xs text-emerald-100 hover:bg-emerald-800 focus-visible:outline" style={{border:"1px solid #41715c"}}>{name}</button>)}
  </div>;
  if (!all.length) return <div data-home-models="0" style={{ padding: 12, color: DIM, font: `500 12px ${SANS}` }}>{shelf}{rounds || reached ? "No models yet: a chat's first model take shows here." : "Reading your models…"}</div>;

  const pill = (active: boolean): React.CSSProperties => ({
    padding: "4px 9px",
    borderRadius: 999,
    border: `1px solid ${active ? "rgba(176,124,255,0.75)" : EDGE}`,
    background: active ? "rgba(176,124,255,0.22)" : "rgba(255,255,255,0.04)",
    color: active ? "#fff" : DIM,
    font: `600 11px ${SANS}`,
    cursor: "pointer",
  });

  const renderTile = (m: HomeModel) => {
    const score = scoreOf(m);
    return (
      <button key={m.id} type="button" data-home-model={m.id} title={`Open ${shownName(m)} (${m.round}) in your sandbox`} onClick={() => go(m)}
        className="tactile will-change-auto appearance-none border-0 bg-transparent p-0 text-left [text-shadow:inherit] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent hover:brightness-110"
        style={{ cursor: "pointer", display: "flex", flexDirection: "column", gap: 5, padding: 6, borderRadius: 10, border: `1px solid ${score ? scoreColour(score) : EDGE}`, background: "rgba(10,8,26,0.58)", color: INK, font: `600 12px ${SANS}`, minWidth: 0 }}>
        <span style={{ position: "relative", display: "block" }}>
          {m.picture ? <AskPic src={pictureUrl(base, m.picture)} kind="model" style={{ width: "100%", aspectRatio: "4 / 3", borderRadius: 7 }} />
            : <span style={{ display: "grid", placeItems: "center", width: "100%", aspectRatio: "4 / 3", borderRadius: 7, background: "rgba(255,255,255,0.05)", color: "#ffb454" }}><Box size={26} /></span>}
          {score ? <span data-home-model-score={score} style={{ position: "absolute", top: 4, right: 4, minWidth: 20, height: 20, padding: "0 5px", borderRadius: 10, display: "grid", placeItems: "center", background: scoreColour(score), color: "#0b0616", font: `800 11px ${SANS}` }}>{score}</span> : null}
        </span>
        <span data-home-model-name="" style={{ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflow: "hidden", overflowWrap: "anywhere", lineHeight: 1.3 }}><ModelName name={shownName(m)} /></span>
        <span data-home-model-age="" title={m.at ? new Date(m.at).toLocaleString() : undefined} style={{ fontSize: 10, color: DIM }}>{agoOf(m.at || null, Date.now()) || "No date"}</span>
      </button>
    );
  };

  return (
    <div data-home-models={sorted.length} className="flex flex-col gap-3 p-3">
      {shelf}
      <div data-home-controls="" className="flex flex-wrap items-center gap-2 rounded-xl p-2" style={{ background: "rgba(10,8,26,0.7)", border: `1px solid ${EDGE}` }}>
        <div className="flex flex-wrap items-center gap-1">
          {CATEGORIES.filter((c) => c === "All" || counts[c] > 0).map((c) => (
            <button key={c} type="button" data-home-cat={c} onClick={() => setCat(c)} style={pill(cat === c)}>
              {c} <span style={{ opacity: 0.72 }}>{counts[c]}</span>
            </button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <label className="flex items-center gap-1 rounded-lg px-2 py-1" style={{ background: "rgba(255,255,255,0.05)", border: `1px solid ${EDGE}` }}>
            <Search className="size-3.5" style={{ color: DIM }} />
            <input data-home-search="" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter models…"
              style={{ background: "transparent", border: 0, outline: "none", color: INK, font: `500 11.5px ${SANS}`, width: 120 }} />
          </label>
          <select data-home-sort="" value={sort} onChange={(e) => setSort(e.target.value as HomeSort)} aria-label="Sort models"
            style={{ background: "rgba(16,14,34,0.9)", border: `1px solid ${EDGE}`, borderRadius: 8, padding: "4px 8px", color: INK, font: `600 11px ${SANS}` }}>
            <option value="newest">Sort: Newest</option>
            <option value="top">Sort: Top rated</option>
            <option value="unrated">Sort: Unrated first</option>
            <option value="az">Sort: A–Z</option>
          </select>
          <button type="button" data-home-refresh="" title="Reload latest models" onClick={() => void readLanes()} style={{ ...pill(false), display: "inline-flex", alignItems: "center", gap: 4 }}>
            <RefreshCw className="size-3" /> Refresh
          </button>
          {cat === "All" ? (
            <button type="button" data-home-group="" onClick={() => setGrouped((g) => !g)} style={pill(grouped)}>
              {grouped ? "Grouped" : "Flat"}
            </button>
          ) : null}
        </div>
      </div>
      {!sorted.length ? <div style={{ padding: 12, color: DIM, font: `500 12px ${SANS}` }}>No models match "{query}".</div> : null}
      {shown.map((sec) => (
        <section key={sec.label || "all"} className="flex flex-col gap-2">
          {sec.label ? (
            <div className="flex min-w-0 items-center gap-2 px-1">
              <b className="min-w-0 truncate" title={sec.label} style={{ font: `700 12px ${SANS}`, color: INK }}>{sec.label}</b>
              <span className="shrink-0 whitespace-nowrap" style={{ font: `600 11px ${SANS}`, color: DIM }}>({sec.total})</span>
            </div>
          ) : null}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 8 }}>
            {sec.items.map(renderTile)}
          </div>
        </section>
      ))}
      {left ? (
        <div ref={foot} style={{ display: "flex", justifyContent: "center" }}>
          <button type="button" data-home-more={left} onClick={showMore} className="tactile" style={{ ...pill(false), minHeight: 32, padding: "4px 14px" }}>Load more ({left} left)</button>
        </div>
      ) : null}
    </div>
  );
}
