"use client";
import { useEffect, useState } from "react";
import { shownInterval } from "@/core/lib/atRest";
import {
  Anchor, Archive, Baby, Bandage, BellRing, BrainCircuit, Bug, Cable, Calculator, ClipboardCheck, Coins, DatabaseBackup, DoorOpen, Drum, EyeOff, Film, Fish,
  FlaskConical, Footprints, Gamepad2, Gauge, Gavel, GitCompare, Globe, Hand, HandCoins, Languages, Layers, Lightbulb, Link2Off, ListFilter, ListPlus,
  Lock, Microscope, Moon, Network, OctagonX, Package, Percent, Quote, Repeat, Rocket, RotateCw, Ruler, ScanEye, Scissors, ShieldCheck, Shirt,
  ShoppingCart, Shuffle, Sparkles, SunMoon, Swords, Timer, TrendingUp, Undo2, Video, VolumeX, Waves, Waypoints, Zap, type LucideIcon,
} from "lucide-react";
import type { ResearchDoc } from "./format";
import { fetchDoc } from "./live";
import type { ResearchRow } from "./disk";
import { ideasOf, KIND_NAMES, type Idea, type IdeaKind } from "./ideas/ideas";
import { toggle, useIdeas, wake } from "./ideas/store";
import { CableDown, SpiderLeg } from "./ideas/drawn";

const ICON_SET: Record<string, LucideIcon | typeof SpiderLeg> = {
  SpiderLeg, CableDown, Anchor, Archive, Baby, Bandage, BellRing, BrainCircuit, Bug, Cable, Calculator, ClipboardCheck, Coins, DatabaseBackup, DoorOpen, Drum, EyeOff, Film, Fish,
  FlaskConical, Footprints, Gamepad2, Gauge, Gavel, GitCompare, Globe, Hand, HandCoins, Languages, Layers, Lightbulb, Link2Off, ListFilter, ListPlus,
  Lock, Microscope, Moon, Network, OctagonX, Package, Percent, Quote, Repeat, Rocket, RotateCw, Ruler, ScanEye, Scissors, ShieldCheck, Shirt,
  ShoppingCart, Shuffle, Sparkles, SunMoon, Swords, Timer, TrendingUp, Undo2, Video, VolumeX, Waves, Waypoints, Zap,
};

const CSS = `
.rs-idea{position:relative;width:52px;height:52px;display:grid;place-items:center;border-radius:12px;border:1px solid var(--border);background:var(--elevated);color:var(--fg);cursor:pointer;transition:background .15s,box-shadow .15s,transform .08s}
.rs-idea:hover,.rs-idea:focus-visible{border-color:var(--accent);box-shadow:0 0 10px color-mix(in srgb,var(--accent) 45%,transparent)}
.rs-idea:active{transform:scale(.93)}
.rs-idea[aria-checked="true"]{background:#1f9d55;border-color:#7be0a0;color:#fff;box-shadow:0 0 12px #2fbf5f99}
.rs-idea[data-unsent]{border-style:dashed;border-color:#ffcf6a}
`;

/** One box per idea; the words of the one under the pointer or the focus show in a line below. */
function Tiles({ ideas }: { ideas: Idea[] }) {
  const checks = useIdeas((s) => s.checks);
  const [at, setAt] = useState<Idea | null>(null);
  const unsent = (i: Idea) => checks[i.key] && !checks[i.key]!.sent;
  return (
    <div onMouseLeave={() => setAt(null)}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {ideas.map((i) => {
          const Icon = ICON_SET[i.icon] ?? Lightbulb;
          const on = !!checks[i.key]?.on;
          return (
            <button key={i.key} type="button" role="checkbox" aria-checked={on} aria-label={`${i.text}${unsent(i) ? " (not sent yet)" : ""}`} className="rs-idea"
              data-idea={`${i.report}:${i.kind}:${i.index}`} data-icon={i.icon} data-unsent={unsent(i) ? "" : undefined}
              onClick={() => toggle(i)} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)}>
              <Icon size={24} aria-hidden />
              {unsent(i) && <span aria-hidden style={{ position: "absolute", bottom: -1, fontSize: 8, color: "#ffcf6a", whiteSpace: "nowrap" }}>not sent yet</span>}
            </button>
          );
        })}
      </div>
      <div data-idea-words="" style={{ fontSize: 12.5, minHeight: 36, marginTop: 4, color: "var(--fg-muted)" }}>{at?.text}</div>
    </div>
  );
}

function useWake() {
  useEffect(() => { wake(); const t = shownInterval(wake, 30_000); return () => clearInterval(t); }, []);
}

function Groups({ ideas }: { ideas: Idea[] }) {
  return (Object.keys(KIND_NAMES) as IdeaKind[]).map((k) => {
    const list = ideas.filter((i) => i.kind === k);
    return list.length ? <div key={k}><div style={{ fontSize: 12, fontWeight: 600 }}>{KIND_NAMES[k]}</div><Tiles ideas={list} /></div> : null;
  });
}

/** A report's own ideas. */
export function ReportIdeas({ doc }: { doc: ResearchDoc }) {
  useWake();
  const ideas = ideasOf(doc);
  if (!ideas.length) return null;
  return <section data-ideas="report" style={{ margin: "6px 0 10px" }}><style>{CSS}</style><Groups ideas={ideas} /></section>;
}

/** Research home: every idea of every report, grouped by report, queued ones first. */
export function IdeaGrid({ rows }: { rows: ResearchRow[] }) {
  useWake();
  const checks = useIdeas((s) => s.checks);
  const [docs, setDocs] = useState<ResearchDoc[]>([]);
  const ids = rows.map((r) => r.id).join(" ");
  useEffect(() => {
    let live = true;
    /* A report whose read timed out is asked again; a good copy is never dropped. */
    const kept = new Map<string, ResearchDoc>();
    const read = async () => {
      /* 🧺 SWEEPUP (NEONRESEARCH): a finished report is kept, not asked again every 15 s (shownInterval already skips hidden tabs). */
      const got = await Promise.all(ids.split(" ").filter((id) => id && kept.get(id)?.status !== "done").map((id) => fetchDoc(id)));
      for (const d of got) if (d) kept.set(d.id, d);
      if (live) setDocs(ids.split(" ").flatMap((id) => kept.get(id) ?? []));
    };
    void read();
    const t = shownInterval(() => void read(), 15_000);
    return () => { live = false; clearInterval(t); };
  }, [ids]);
  /* Queued first. The order is taken from what he had queued when the page opened, so a tile never jumps from under his finger. */
  const [first, setFirst] = useState<Set<string> | null>(null);
  useEffect(() => { if (!first && docs.length) setFirst(new Set(Object.entries(useIdeas.getState().checks).filter(([, c]) => c.on).map(([k]) => k))); }, [first, docs.length]);
  const queued = (i: Idea) => Number(!!first?.has(i.key));
  const groups = docs.map((d) => ({ doc: d, ideas: ideasOf(d).sort((a, b) => queued(b) - queued(a)) }))
    .filter((g) => g.ideas.length)
    .sort((a, b) => Math.max(...b.ideas.map(queued)) - Math.max(...a.ideas.map(queued)));
  if (!groups.length) return null;
  const count = Object.values(checks).filter((c) => c.on).length;
  return (
    <section data-ideas="all" style={{ marginTop: 20 }}>
      <style>{CSS}</style>
      <div className="rs-h" style={{ fontSize: 20, marginBottom: 8 }}>Ideas <span style={{ fontSize: 12.5, color: "var(--fg-muted)" }}>{count} queued</span></div>
      <div style={{ display: "grid", gap: 10 }}>
        {groups.map((g) => (
          <div key={g.doc.id} data-idea-report={g.doc.id} className="rs-pane" style={{ padding: "8px 12px 2px" }}>
            <a href={`/research/${g.doc.id}`} style={{ color: "var(--accent)", fontWeight: 600, display: "block", marginBottom: 6 }}>{g.doc.title}</a>
            <Tiles ideas={g.ideas} />
          </div>
        ))}
      </div>
    </section>
  );
}
