"use client";
/**
 * 🎞 GENFEED in a chat's pane: what the chat asked to have generated, the Iterations button that queues N samples of
 * it, the sample box (J's words round the chat's prompt, the chat's part highlighted), Run (the only press that
 * spends, with what it will cost), and the results as a feed: pictures and animations in a strip, 3D models as a
 * floating grid he can turn (ModelGrid.tsx).
 *
 * Reads the chat's request file through the Helper every 10 s while the tab is visible (404: nothing asked, nothing
 * drawn). Mounted in AgentsManager.tsx beside the download card.
 */
import * as React from "react";
import { HELPER_ORIGIN } from "../context";
import { ITERATIONS, asksOf, costOf, dollars, laneOk, modelOf, requestPath, type GenAsk, type GenKind } from "./genCore";
import { blobs, pump, useGen, type Sample } from "./genStore";
import { MAP_WORD, mapFileName, type MapName } from "./falModels";

/* three.js loads only when a pane has a finished 3D model to turn. */
const ModelGrid = React.lazy(() => import("./ModelGrid").then((m) => ({ default: m.ModelGrid })));

const LOOK_MS = 10_000;
const INK = "#e9e2ff", SOFT = "#b9c6d8", HI = "#ffd34d";
const KIND_WORD: Record<GenKind, string> = { picture: "picture", animation: "animation", model: "3D model", material: "material" };

function useAsks(lane: string, origin: string): GenAsk[] {
  const [asks, setAsks] = React.useState<GenAsk[]>([]);
  React.useEffect(() => {
    if (!laneOk(lane)) return;
    let gone = false, timer: ReturnType<typeof setTimeout> | null = null;
    const look = async () => {
      if (gone) return;
      if (document.visibilityState !== "hidden") {
        try {
          const r = await fetch(`${origin}/lanes/file/${requestPath(lane)}`, { cache: "no-store" });
          if (!gone) setAsks(r.ok ? asksOf(await r.json()) : []);
        } catch { /* no Helper: keep what we had */ }
      }
      if (!gone) timer = setTimeout(look, LOOK_MS);
    };
    void look();
    return () => { gone = true; if (timer) clearTimeout(timer); };
  }, [lane, origin]);
  return asks;
}

function useFileUrl(s: Sample): string | null {
  const [url, setUrl] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (s.state !== "done") return;
    let made: string | null = null, gone = false;
    void blobs.get(s.id).then((b) => { if (b && !gone) { made = URL.createObjectURL(b); setUrl(made); } });
    return () => { gone = true; if (made) URL.revokeObjectURL(made); };
  }, [s.id, s.state]);
  return url;
}

function Flat({ s }: { s: Sample }) {
  const url = useFileUrl(s);
  const pick = useGen((g) => g.pick), drop = useGen((g) => g.drop);
  const m = modelOf(s.model);
  return (
    <figure data-gen-sample={s.id} data-gen-state={s.state} data-gen-file={s.file ?? ""} title={`${m?.name ?? s.model}\n${s.prompt}${s.error ? `\n${s.error}` : ""}`}
      style={{ position: "relative", margin: 0, borderRadius: 7, overflow: "hidden", background: "#05040a", border: `1.5px solid ${s.picked ? HI : "rgba(255,255,255,.2)"}` }}>
      <div style={{ aspectRatio: "1", display: "flex", alignItems: "center", justifyContent: "center" }}>
        {url && s.file === "video" ? <video src={url} autoPlay loop muted playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          : url ? <img src={url} alt={s.prompt} draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          : <span style={{ fontSize: 10, color: s.state === "failed" ? "#ffc9c9" : SOFT, padding: 4, textAlign: "center" }}>{s.state === "failed" ? "not made" : s.state === "queued" ? "queued" : s.state === "waiting" ? "waiting" : s.step === "mesh" ? "making 3D…" : "making…"}</span>}
      </div>
      <figcaption style={{ display: "flex", alignItems: "center", gap: 3, padding: "1px 4px", fontSize: 9, color: SOFT, whiteSpace: "nowrap", overflow: "hidden" }}>
        <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}>{m?.name ?? s.model}</span>
        {s.state === "done" ? <button type="button" data-gen-pick="" aria-pressed={!!s.picked} onClick={() => pick(s.id)} title={s.picked ? "Picked: press to unpick" : "Pick this one"} style={{ color: s.picked ? HI : SOFT, fontWeight: 800 }}>{s.picked ? "★" : "☆"}</button> : null}
        {s.state !== "running" ? <button type="button" data-gen-drop="" onClick={() => drop(s.id)} title="Take it out of the feed" style={{ color: SOFT }}>×</button> : null}
      </figcaption>
    </figure>
  );
}

/** Each map of a finished material as an address, while the card is on screen. */
function useMapUrls(s: Sample): Partial<Record<MapName, string>> {
  const [urls, setUrls] = React.useState<Partial<Record<MapName, string>>>({});
  const key = (s.maps ?? []).join();
  React.useEffect(() => {
    if (s.state !== "done" || !s.maps?.length) return;
    const made: string[] = [];
    let gone = false;
    void Promise.all(s.maps.map(async (k) => [k, await blobs.get(`${s.id}.${k}`)] as const)).then((got) => {
      if (gone) return;
      const out: Partial<Record<MapName, string>> = {};
      for (const [k, b] of got) if (b) { const u = URL.createObjectURL(b); made.push(u); out[k] = u; }
      setUrls(out);
    });
    return () => { gone = true; made.forEach((u) => URL.revokeObjectURL(u)); };
  }, [s.id, s.state, key]);
  return urls;
}

/**
 * 🧱 FALPATINA: one finished material. The base colour tiled 3×3 (so a seam would show), the five maps as small
 * squares, each with its own download (`<name>_basecolor.png` and so on).
 */
function Material({ s }: { s: Sample }) {
  const urls = useMapUrls(s);
  const pick = useGen((g) => g.pick), drop = useGen((g) => g.drop);
  const base = urls.basecolor;
  return (
    <figure data-gen-material={s.id} data-gen-state={s.state} title={s.prompt}
      style={{ margin: 0, display: "flex", flexDirection: "column", gap: 4, padding: 5, borderRadius: 7, background: "#05040a", border: `1.5px solid ${s.picked ? HI : "rgba(255,255,255,.2)"}` }}>
      <div className="flex items-start gap-1.5">
        <div data-gen-tile="" aria-label="The base colour tiled three by three" role="img"
          style={{ width: 96, height: 96, flex: "none", borderRadius: 5, backgroundColor: "#111", backgroundImage: base ? `url(${base})` : undefined, backgroundSize: "33.3333% 33.3333%", backgroundRepeat: "repeat" }} />
        <div data-gen-maps={(s.maps ?? []).length} style={{ flex: 1, minWidth: 0, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(44px, 1fr))", gap: 4 }}>
          {(s.maps ?? []).map((k) => (
            <a key={k} data-gen-map={k} href={urls[k]} download={mapFileName(s.prompt, k)} title={`Download the ${MAP_WORD[k]} map (${mapFileName(s.prompt, k)})`}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1, fontSize: 9, color: SOFT, textDecoration: "none", minWidth: 0 }}>
              {urls[k] ? <img src={urls[k]} alt={`${MAP_WORD[k]} map`} draggable={false} style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 4, border: "1px solid rgba(255,255,255,.18)" }} />
                : <span style={{ width: "100%", aspectRatio: "1", borderRadius: 4, background: "#111" }} />}
              <span style={{ maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>⬇ {MAP_WORD[k]}</span>
            </a>
          ))}
        </div>
      </div>
      <figcaption style={{ display: "flex", alignItems: "center", gap: 3, fontSize: 9.5, color: SOFT, minWidth: 0 }}>
        <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>PATINA · {s.prompt}</span>
        <button type="button" data-gen-pick="" aria-pressed={!!s.picked} onClick={() => pick(s.id)} title={s.picked ? "Picked: press to unpick" : "Pick this one"} style={{ color: s.picked ? HI : SOFT, fontWeight: 800 }}>{s.picked ? "★" : "☆"}</button>
        <button type="button" data-gen-drop="" onClick={() => drop(s.id)} title="Take it out of the feed" style={{ color: SOFT }}>×</button>
      </figcaption>
    </figure>
  );
}

/** The sample box: J's words before and after, the chat's prompt in the highlighted box between them. */
function Box({ kind, prompt }: { kind: GenKind; prompt: string }) {
  const box = useGen((g) => g.box[kind]);
  const setBox = useGen((g) => g.setBox);
  const field: React.CSSProperties = { width: "100%", fontSize: 11, color: INK, background: "rgba(0,0,0,.35)", border: "1px solid rgba(255,255,255,.18)", borderRadius: 5, padding: "2px 5px" };
  return (
    <div data-gen-box={kind} style={{ display: "flex", flexDirection: "column", gap: 3 }} title="Your words go round every prompt this chat asks for, before it is sent">
      <input data-gen-box-before="" aria-label="Words before the chat's prompt" placeholder="your words before…" value={box.before} onChange={(e) => setBox(kind, { ...box, before: e.target.value })} style={field} />
      <span data-gen-box-prompt="" style={{ fontSize: 11, color: "#1a1200", background: HI, borderRadius: 5, padding: "2px 6px", boxShadow: `0 0 8px ${HI}88`, overflowWrap: "anywhere" }}>{prompt}</span>
      <input data-gen-box-after="" aria-label="Words after the chat's prompt" placeholder="…your words after" value={box.after} onChange={(e) => setBox(kind, { ...box, after: e.target.value })} style={field} />
    </div>
  );
}

/** The feed in one chat's pane; nothing at all when the chat has asked for nothing. */
export function GenFeed({ lane, origin = HELPER_ORIGIN }: { lane: string; origin?: string }) {
  const asks = useAsks(lane, origin);
  const all = useGen((g) => g.samples);
  const n = useGen((g) => g.n), setN = useGen((g) => g.setN), queue = useGen((g) => g.queue), run = useGen((g) => g.run);
  const [boxOpen, setBoxOpen] = React.useState<string | null>(null);
  const mine = React.useMemo(() => all.filter((s) => s.lane === lane), [all, lane]);
  React.useEffect(() => { if (mine.some((s) => s.state === "waiting")) pump(); }, [mine]);
  if (!asks.length && !mine.length) return null;
  const queued = mine.filter((s) => s.state === "queued");
  const flat = mine.filter((s) => !((s.kind === "model" || s.kind === "material") && s.state === "done"));
  const materials = mine.filter((s) => s.kind === "material" && s.state === "done");
  const models = mine.filter((s) => s.kind === "model" && s.state === "done");
  const nextN = ITERATIONS[(ITERATIONS.indexOf(n as (typeof ITERATIONS)[number]) + 1) % ITERATIONS.length]!;
  return (
    <section data-gen-feed={lane} onClick={(e) => e.stopPropagation()} className="flex flex-col gap-1.5"
      style={{ background: "rgba(0,0,0,.32)", border: "1px solid rgba(255,211,77,.4)", borderRadius: 8, padding: 6, color: INK }}>
      <span style={{ fontSize: 11, fontWeight: 800 }}>🎞 Generate</span>
      {asks.map((a) => {
        const made = mine.filter((s) => s.askId === a.id).length;
        return (
          <div key={a.id} data-gen-ask={a.id} className="flex flex-col gap-1">
            <span style={{ fontSize: 11.5, lineHeight: 1.3, overflowWrap: "anywhere" }}>
              <b>{KIND_WORD[a.kind]}</b> · {a.prompt} <span style={{ color: SOFT }}>· {a.models.map((s) => modelOf(s)?.name ?? s).join(", ")}{made ? ` · ${made} queued or made` : ""}</span>
            </span>
            <span className="flex flex-wrap items-center gap-1">
              <span className="inline-flex overflow-hidden rounded-md" style={{ border: "1px solid rgba(255,211,77,.6)" }}>
                <button type="button" data-gen-iterations={a.id} onClick={() => queue(lane, a)} title={`Queue ${n} samples of this, each its own (nothing is spent until Run)`}
                  className="tactile" style={{ fontSize: 11, fontWeight: 800, padding: "2px 8px", background: "rgba(255,211,77,.16)", color: INK }}>Iterations ×{n}</button>
                <button type="button" data-gen-n="" onClick={() => setN(nextN)} title={`How many per press: ${ITERATIONS.join(", ")}`} aria-label={`Make it ${nextN}`}
                  style={{ fontSize: 10, padding: "2px 6px", borderLeft: "1px solid rgba(255,211,77,.6)", color: SOFT }}>{n}→{nextN}</button>
              </span>
              <button type="button" data-gen-box-open={a.id} aria-expanded={boxOpen === a.id} onClick={() => setBoxOpen(boxOpen === a.id ? null : a.id)} style={{ fontSize: 10.5, color: SOFT, textDecoration: "underline" }}>Sample box</button>
            </span>
            {boxOpen === a.id ? <Box kind={a.kind} prompt={a.prompt} /> : null}
          </div>
        );
      })}
      {queued.length ? (
        <button type="button" data-gen-run="" onClick={() => run(lane)} className="tactile self-start" title={queued.some((s) => s.kind === "material") ? "Spends on your Replicate or fal key (Keys), from this Builder" : "Spends on your Replicate key, from this Builder"}
          style={{ fontSize: 11.5, fontWeight: 800, padding: "3px 10px", borderRadius: 6, background: HI, color: "#1a1200" }}>
          Run {queued.length} · {dollars(costOf(queued))}
        </button>
      ) : null}
      {flat.length ? <div data-gen-strip={flat.length} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(72px, 1fr))", gap: 5 }}>{flat.slice(-24).map((s) => <Flat key={s.id} s={s} />)}</div> : null}
      {materials.length ? <div data-gen-materials={materials.length} className="flex flex-col gap-1.5">{materials.slice(-8).map((s) => <Material key={s.id} s={s} />)}</div> : null}
      {models.length ? <React.Suspense fallback={<span style={{ fontSize: 10.5, color: SOFT }}>opening the models…</span>}><ModelGrid samples={models} /></React.Suspense> : null}
    </section>
  );
}
