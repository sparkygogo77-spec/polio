"use client";
/**
 * 🎬 SESSIONS item 4: one session on one screen (J, 6 Dec: "a nice summary session infographic that displays everything
 * new created animated learned etc in one nice screen or page (this is a prototype so i want is a workspace like
 * anything else in the builder so it can be revised)"). A workspace page: it opens as a tab, closable, Mark up on it.
 *
 * Top: the session's name, span and counts (they count up). Then every chat as a bar on the session's timeline, in its
 * project's colour. Then the projects as one row of tabs, and what is new in three columns: created, animated, learned,
 * each card with its picture or its model (hover plays the model's clip, looping). Foot: the merges, the picks J made,
 * and what is carried to the next session (folded; a press opens a kind in place).
 */
import * as React from "react";
import { Clapperboard } from "lucide-react";
import type { RouteProps } from "@/core/types";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { useWorkspaceOwner } from "@/core/shell/workspacePages";
import { CardPlayer, playOnCard, stopCard, useCardPlay } from "@/features/hub/CardPlayer";
import { PROJECT_COLOUR, barOf, spanWords, type Project, type SessionCarried, type SessionDoc, type SessionItem, type Who } from "./format";
import { useSession } from "./live";
import { forgetSession, useSessionRun } from "./start";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)", GOLD = "#ffcf6a";
const SANS = "Inter, system-ui, sans-serif";
const PANE: React.CSSProperties = { border: `1px solid ${EDGE}`, borderRadius: 12, background: "rgba(10,8,26,0.42)", minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" };
const fileUrl = (p: string) => `${HELPER_ORIGIN}/lanes/file/${p.split("/").map(encodeURIComponent).join("/")}`;
const modelUrl = (project: string, path: string) => `${HELPER_ORIGIN}/projects/model?project=${encodeURIComponent(project)}&path=${encodeURIComponent(path)}`;
const previewUrl = (project: string, path: string) => `${HELPER_ORIGIN}/projects/preview?project=${encodeURIComponent(project)}&path=${encodeURIComponent(path)}`;
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const whoWords = (w: Who | null) => (w ? `${w.emoji} ${w.code}`.trim() : "");

const CSS = `
@keyframes ss-rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@keyframes ss-grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
[data-session-page] .ss-rise { animation: ss-rise 420ms cubic-bezier(.2,.8,.2,1) both; }
[data-session-page] .ss-bar { transform-origin: left center; animation: ss-grow 700ms cubic-bezier(.2,.8,.2,1) both; }
[data-session-page] .ss-scroll { overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(190,200,255,0.25) transparent; }
[data-session-page] .ss-press { cursor: pointer; transition: transform 90ms ease, border-color 120ms ease, background 120ms ease; }
[data-session-page] .ss-press:active { transform: scale(0.97); }
[data-session-page] .ss-card:hover { border-color: rgba(255,255,255,0.4) !important; }
[data-session-page] .ss-clamp2 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
@media (prefers-reduced-motion: reduce) { [data-session-page] .ss-rise, [data-session-page] .ss-bar { animation: none; } }
`;

/** A number that counts up to its value once, when the page opens. */
function CountUp({ to }: { to: number }) {
  const [n, setN] = React.useState(0);
  React.useEffect(() => {
    let raf = 0;
    const t0 = performance.now(), dur = 900;
    const step = (t: number) => { const k = Math.min(1, (t - t0) / dur); setN(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{n}</>;
}

const Title = ({ children, n }: { children: React.ReactNode; n?: number }) => (
  <div style={{ display: "flex", alignItems: "baseline", gap: 8, padding: "10px 12px 6px", color: DIM, font: `700 11px ${SANS}`, letterSpacing: 1.2, textTransform: "uppercase" }}>
    <span>{children}</span>{n !== undefined ? <span style={{ color: INK, letterSpacing: 0 }}>{n}</span> : null}
  </div>
);

function Stat({ label, n, sub, colour, i }: { label: string; n: number; sub?: string; colour: string; i: number }) {
  return (
    <div className="ss-rise" data-session-stat={label} style={{ animationDelay: `${i * 50}ms`, display: "flex", flexDirection: "column", gap: 2, padding: "8px 12px", minWidth: 78, borderRadius: 10, border: `1px solid ${EDGE}`, boxShadow: `inset 0 -2px 0 ${colour}88`, background: "rgba(10,8,26,0.5)" }}>
      <span style={{ color: INK, font: `800 24px ${SANS}`, lineHeight: 1 }}><CountUp to={n} /></span>
      <span style={{ color: DIM, font: `600 11px ${SANS}` }}>{label}{sub ? <span style={{ color: colour }}> · {sub}</span> : null}</span>
    </div>
  );
}

/** Every chat of the session as a bar from its start to its end (or now), packed into as few rows as fit. */
function Timeline({ doc }: { doc: SessionDoc }) {
  const rows = React.useMemo(() => {
    const sorted = [...doc.chats].sort((a, b) => Date.parse(a.started) - Date.parse(b.started));
    const lanes: { end: number; bars: { c: (typeof sorted)[number]; left: number; width: number }[] }[] = [];
    for (const c of sorted) {
      const b = barOf(c, doc);
      let lane = lanes.find((l) => l.end <= b.left - 0.004);
      if (!lane) { lane = { end: 0, bars: [] }; lanes.push(lane); }
      lane.bars.push({ c, ...b });
      lane.end = b.left + b.width;
    }
    return lanes;
  }, [doc]);
  const end = doc.closedAt ?? new Date(Math.max(Date.now(), ...doc.chats.map((c) => Date.parse(c.ended ?? c.started)))).toISOString();
  return (
    <div data-session-timeline="" style={{ ...PANE, padding: "8px 12px 6px", gap: 3 }}>
      <div className="ss-scroll" style={{ display: "flex", flexDirection: "column", gap: 3, maxHeight: 118 }}>
        {rows.map((l, r) => (
          <div key={r} style={{ position: "relative", height: 9, flex: "none" }}>
            {l.bars.map(({ c, left, width }, i) => (
              <span key={c.id} className="ss-bar" data-session-bar={c.code} title={`${c.emoji} ${c.code}: ${c.title}\n${hhmm(c.started)} → ${c.ended ? hhmm(c.ended) : "still going"}${c.model ? ` · ${c.model}` : ""}`}
                style={{ position: "absolute", left: `${left * 100}%`, width: `${width * 100}%`, top: 0, bottom: 0, borderRadius: 5, animationDelay: `${(r * 3 + i) * 25}ms`, background: PROJECT_COLOUR[c.project], opacity: c.finished ? 0.95 : 0.55, boxShadow: c.finished ? `0 0 8px ${PROJECT_COLOUR[c.project]}55` : undefined }} />
            ))}
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", color: DIM, font: `600 10px ${SANS}` }}>
        <span>{hhmm(doc.startedAt)}</span>
        <span style={{ display: "flex", gap: 10 }}>{(Object.keys(PROJECT_COLOUR) as (Project | "Coordinator")[]).filter((p) => doc.chats.some((c) => c.project === p)).map((p) => (
          <span key={p} style={{ display: "flex", alignItems: "center", gap: 4 }}><span style={{ width: 8, height: 8, borderRadius: 4, background: PROJECT_COLOUR[p] }} />{p}</span>
        ))}</span>
        <span>{doc.closedAt ? hhmm(end) : "now"}</span>
      </div>
    </div>
  );
}

/** A card's face: its picture, its model (a loop on hover), or its chat's emoji in its project's colour. */
function Face({ item, card }: { item: SessionItem; card: string }) {
  const playing = useCardPlay((s) => s.card === card);
  const clip = useCardPlay((s) => (s.card === card ? s.clip : null));
  const url = item.model ? modelUrl(item.model.project, item.model.path) : null;
  const [broken, setBroken] = React.useState(false);
  const pic = item.picture ? fileUrl(item.picture) : item.model ? previewUrl(item.model.project, item.model.path) : null;
  const colour = PROJECT_COLOUR[item.project];
  if (playing && url) return <CardPlayer url={url} clip={clip} />;
  return (
    <span style={{ position: "relative", display: "grid", placeItems: "center", width: "100%", aspectRatio: "1 / 1", borderRadius: 10, overflow: "hidden", background: `radial-gradient(circle at 50% 40%, ${colour}33, rgba(10,12,24,0.9) 72%)` }}>
      {pic && !broken ? <img src={pic} alt="" loading="lazy" onError={() => setBroken(true)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        : <span style={{ font: `400 34px ${SANS}`, filter: "saturate(1.2)" }}>{item.by?.emoji || (item.model ? "🧊" : "✨")}</span>}
      {url ? <span style={{ position: "absolute", right: 6, bottom: 6, padding: "1px 6px", borderRadius: 6, background: "rgba(0,0,0,0.55)", color: GOLD, font: `700 10px ${SANS}` }}>3D</span> : null}
    </span>
  );
}

function Card({ item, i }: { item: SessionItem; i: number }) {
  const card = `session:${item.what}:${i}`;
  const clips = item.clips ?? item.model?.clips ?? [];
  const play = (clip: string | null) => { if (item.model) playOnCard(card, modelUrl(item.model.project, item.model.path), clip ?? clips[0] ?? null); };
  return (
    <div className="ss-rise ss-card" data-session-card={item.what} data-project={item.project} title={`${item.title}${item.by ? `\n${whoWords(item.by)}` : ""}`}
      onMouseEnter={() => play(null)} onMouseLeave={() => { if (useCardPlay.getState().card === card) stopCard(); }}
      style={{ animationDelay: `${Math.min(i, 16) * 35}ms`, display: "flex", flexDirection: "column", gap: 6, padding: 6, borderRadius: 12, border: `1px solid ${EDGE}`, boxShadow: `inset 0 2px 0 ${PROJECT_COLOUR[item.project]}`, background: "rgba(8,6,20,0.55)", minWidth: 0 }}>
      <Face item={item} card={card} />
      <span className="ss-clamp2" style={{ color: INK, font: `600 12px/1.3 ${SANS}` }}>{item.title}</span>
      <span style={{ display: "flex", alignItems: "center", gap: 6, color: DIM, font: `600 10px ${SANS}` }}>
        <span style={{ width: 7, height: 7, borderRadius: 4, background: item.done === false ? "transparent" : PROJECT_COLOUR[item.project], border: `1px solid ${PROJECT_COLOUR[item.project]}` }} title={item.done === false ? "still going" : "finished"} />
        <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{whoWords(item.by) || item.project}</span>
      </span>
      {item.what === "animated" && clips.length ? (
        <span style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          {clips.slice(0, 8).map((c) => (
            <button key={c} type="button" className="ss-press" data-session-clip={c} onClick={() => play(c)} title={`Play ${c}, looping`}
              style={{ padding: "1px 6px", borderRadius: 6, border: `1px solid ${EDGE}`, background: "transparent", color: DIM, font: `600 10px ${SANS}`, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c}</button>
          ))}
          {clips.length > 8 ? <span style={{ color: DIM, font: `600 10px ${SANS}` }}>+{clips.length - 8}</span> : null}
        </span>
      ) : null}
    </div>
  );
}

function Column({ title, items, what }: { title: string; items: SessionItem[]; what: SessionItem["what"] }) {
  const mine = items.filter((x) => x.what === what);
  return (
    <section data-session-column={what} style={PANE}>
      <Title n={mine.length}>{title}</Title>
      <div className="ss-scroll" style={{ flex: 1, padding: "0 10px 10px" }}>
        {what === "learned" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {mine.map((x, i) => (
              <div key={i} className="ss-rise" data-session-lesson="" style={{ animationDelay: `${Math.min(i, 16) * 30}ms`, display: "flex", gap: 8, padding: "7px 9px", borderRadius: 9, border: `1px solid ${EDGE}`, boxShadow: `inset 3px 0 0 ${PROJECT_COLOUR[x.project]}`, background: "rgba(8,6,20,0.5)" }}>
                <span style={{ flex: "none", color: DIM, font: `700 10px ${SANS}`, width: 74, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={whoWords(x.by)}>{whoWords(x.by)}</span>
                <span style={{ color: INK, font: `500 12px/1.35 ${SANS}` }}>{x.title}</span>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(128px, 1fr))", gap: 8 }}>
            {mine.map((x, i) => <Card key={`${x.title}:${i}`} item={x} i={i} />)}
          </div>
        )}
        {!mine.length ? <div style={{ color: DIM, font: `500 12px ${SANS}`, padding: "4px 2px" }}>Nothing {what} here.</div> : null}
      </div>
    </section>
  );
}

const MERGE_COLOUR = { sent: "#ffcf6a", merged: "#38d6ff", live: "#7dff8a" } as const;
const CARRIED_WORDS: Record<SessionCarried["kind"], string> = { chat: "chats still going", prepared: "chats prepared", question: "questions open", round: "rounds unpicked", check: "checks to look at" };

function Carried({ doc }: { doc: SessionDoc }) {
  const [open, setOpen] = React.useState<SessionCarried["kind"] | null>(null);
  const kinds = (Object.keys(CARRIED_WORDS) as SessionCarried["kind"][]).map((k) => ({ k, list: doc.carried.filter((c) => c.kind === k) })).filter((x) => x.list.length);
  return (
    <section data-session-carried="" style={PANE}>
      <Title n={doc.carried.length}>Carried to the next session</Title>
      <div className="ss-scroll" style={{ flex: 1, padding: "0 10px 10px", display: "flex", flexDirection: "column", gap: 6 }}>
        {kinds.map(({ k, list }) => (
          <div key={k} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <button type="button" className="ss-press" data-session-carried-kind={k} aria-expanded={open === k} onClick={() => setOpen(open === k ? null : k)}
              style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 9px", borderRadius: 9, border: `1px solid ${open === k ? GOLD : EDGE}`, background: "rgba(8,6,20,0.5)", color: INK, font: `600 12px ${SANS}`, textAlign: "left" }}>
              <span style={{ color: GOLD, font: `800 14px ${SANS}`, minWidth: 22 }}>{list.length}</span>{CARRIED_WORDS[k]}
              <span style={{ marginLeft: "auto", color: DIM }}>{open === k ? "−" : "+"}</span>
            </button>
            {open === k ? list.map((c) => (
              <div key={`${c.kind}:${c.id}`} data-session-carried-row={c.id} style={{ display: "flex", gap: 8, padding: "3px 9px 3px 12px", boxShadow: `inset 2px 0 0 ${PROJECT_COLOUR[c.project]}`, color: INK, font: `500 11.5px/1.35 ${SANS}` }}>
                <span style={{ flex: "none", color: DIM, width: 72, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{`${c.emoji} ${c.code}`.trim()}</span>
                <span className="ss-clamp2">{c.title}</span>
              </div>
            )) : null}
          </div>
        ))}
        {!kinds.length ? <div style={{ color: DIM, font: `500 12px ${SANS}` }}>Nothing left open.</div> : null}
      </div>
    </section>
  );
}

export function SessionPage({ params }: RouteProps) {
  const id = params.id && params.id !== "last" ? params.id : null;
  const running = useSessionRun((s) => s.running);
  const { doc, sample, reached } = useSession(id ?? running?.id ?? null);
  const [project, setProject] = React.useState<Project | "All">("All");
  useWorkspaceOwner(undefined, `🎬 ${doc.name}`);
  /* Home's Start session comes back once the coordinator has closed the session J started there. */
  React.useEffect(() => { if (!sample && running && doc.id === running.id && doc.status === "closed") forgetSession(); }, [sample, running, doc]);
  React.useEffect(() => () => stopCard(), []);
  const items = project === "All" ? doc.items : doc.items.filter((x) => x.project === project);
  const c = doc.counts;
  const wanted = id ?? running?.id ?? null;

  return (
    <div data-session-page={doc.id} data-sample={sample ? "" : undefined} data-status={doc.status} className="ss-scroll"
      style={{ position: "absolute", inset: 0, padding: "18px 24px 16px", display: "grid", gridTemplateRows: "auto auto auto minmax(260px, 1fr) minmax(170px, 0.62fr)", gap: 10, color: INK, fontFamily: SANS }}>
      <style>{CSS}</style>
      <header style={{ display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 260, flex: 1 }}>
          <span style={{ display: "grid", placeItems: "center", width: 40, height: 40, borderRadius: 12, border: `1px solid ${GOLD}88`, color: GOLD, boxShadow: `0 0 18px ${GOLD}33` }}><Clapperboard size={20} /></span>
          <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
            <span data-session-name="" style={{ font: `800 22px ${SANS}`, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{doc.name}</span>
            <span style={{ color: DIM, font: `600 12px ${SANS}` }}>
              {day(doc.startedAt)} · {hhmm(doc.startedAt)} → {doc.closedAt ? hhmm(doc.closedAt) : "now"} · {spanWords(doc.startedAt, doc.closedAt ?? doc.updatedAt)} ·{" "}
              <span style={{ color: doc.status === "closed" ? "#7dff8a" : GOLD }}>{doc.status === "closed" ? "closed" : "recording"}</span>
            </span>
            {sample && reached ? <span data-session-sample="" style={{ color: GOLD, font: `600 11px ${SANS}` }}>{wanted ? `Session ${wanted}'s page is written when the coordinator closes it; this is 6 Dec's, as a sample.` : "The Helper has no session yet; this is 6 Dec's, as a sample."}</span> : null}
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Stat i={0} label="chats" n={c.chats} sub={`${c.finished} done`} colour="#38d6ff" />
          <Stat i={1} label="merges" n={c.merges} colour="#7dff8a" />
          <Stat i={2} label="picks" n={c.picks} colour={GOLD} />
          <Stat i={3} label="models" n={c.models} sub={`${c.clips} clips`} colour="#ffb454" />
          <Stat i={4} label="learned" n={c.learned} colour="#c58bff" />
          <Stat i={5} label="carried" n={c.carried} colour="#ff7ab6" />
        </div>
      </header>

      <Timeline doc={doc} />

      <nav data-session-projects="" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {(["All", ...doc.projects.map((p) => p.name)] as (Project | "All")[]).map((p) => {
          const on = p === project, n = p === "All" ? doc.items.length : doc.items.filter((x) => x.project === p).length;
          const colour = p === "All" ? INK : PROJECT_COLOUR[p];
          return (
            <button key={p} type="button" className="ss-press" data-session-project={p} aria-pressed={on} onClick={() => setProject(p)}
              style={{ display: "flex", alignItems: "center", gap: 7, padding: "5px 11px", borderRadius: 9, border: `1px solid ${on ? colour : EDGE}`, boxShadow: on ? `0 0 12px ${colour}44` : undefined, background: on ? "rgba(255,255,255,0.05)" : "transparent", color: INK, font: `700 12px ${SANS}` }}>
              {p !== "All" ? <span style={{ width: 8, height: 8, borderRadius: 4, background: colour }} /> : null}{p}<span style={{ color: DIM }}>{n}</span>
            </button>
          );
        })}
      </nav>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.5fr) minmax(0, 1fr) minmax(0, 1.1fr)", gap: 10, minHeight: 0 }}>
        <Column title="Created" items={items} what="created" />
        <Column title="Animated" items={items} what="animated" />
        <Column title="Learned" items={items} what="learned" />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1.2fr) minmax(0, 1fr)", gap: 10, minHeight: 0 }}>
        <section data-session-merges="" style={PANE}>
          <Title n={doc.merges.length}>Merges</Title>
          <div className="ss-scroll" style={{ flex: 1, padding: "0 10px 10px", display: "flex", flexDirection: "column", gap: 4 }}>
            {doc.merges.map((m, i) => (
              <div key={i} className="ss-rise" data-session-merge={m.code} title={`${m.title}${m.level ? `\n${m.level}` : ""}\n${m.state === "sent" ? "sent, waiting to merge" : m.state}`}
                style={{ animationDelay: `${Math.min(i, 16) * 30}ms`, display: "flex", alignItems: "center", gap: 8, padding: "4px 8px", borderRadius: 8, border: `1px solid ${EDGE}`, background: "rgba(8,6,20,0.45)", font: `500 12px ${SANS}` }}>
                <span style={{ width: 8, height: 8, flex: "none", borderRadius: 4, background: MERGE_COLOUR[m.state] }} />
                <span style={{ flex: "none", color: DIM, font: `700 11px ${SANS}`, width: 92, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{`${m.emoji} ${m.code}`.trim()}</span>
                <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{m.title}</span>
              </div>
            ))}
            {!doc.merges.length ? <div style={{ color: DIM, font: `500 12px ${SANS}` }}>No merges.</div> : null}
          </div>
        </section>
        <section data-session-picks="" style={PANE}>
          <Title n={doc.picks.length}>Your picks</Title>
          <div className="ss-scroll" style={{ flex: 1, padding: "0 10px 10px", display: "flex", flexDirection: "column", gap: 6 }}>
            {doc.picks.map((p, i) => (
              <div key={`${p.id}:${i}`} className="ss-rise" data-session-pick={p.id} style={{ animationDelay: `${i * 40}ms`, display: "flex", gap: 10, alignItems: "center", padding: 6, borderRadius: 10, border: `1px solid ${EDGE}`, background: "rgba(8,6,20,0.45)" }}>
                {p.picture ? <img src={fileUrl(p.picture)} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} style={{ width: 56, height: 56, flex: "none", objectFit: "cover", borderRadius: 8 }} /> : null}
                <span style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
                  <span className="ss-clamp2" style={{ color: DIM, font: `500 11px/1.3 ${SANS}` }}>{p.title}</span>
                  <span style={{ color: GOLD, font: `700 12px ${SANS}` }}>{p.picked.join(", ")}</span>
                  <span style={{ color: DIM, font: `600 10px ${SANS}` }}>{whoWords(p.by)}</span>
                </span>
              </div>
            ))}
            {!doc.picks.length ? <div style={{ color: DIM, font: `500 12px ${SANS}` }}>No picks.</div> : null}
          </div>
        </section>
        <Carried doc={doc} />
      </div>
    </div>
  );
}
