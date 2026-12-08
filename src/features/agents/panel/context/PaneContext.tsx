"use client";
/**
 * 📋 PANECONTEXT (J, 7 Dec 2026, picture 5 and his drawing: "the context information … in its own small distinct pane
 * I drew"): a small key at the right of a chat pane's head (where he drew it: a thin bar and the % used); pressed, a
 * small pane opens under it, laid out as Claude desktop's panel: Context (the bar in its parts, each part's size),
 * Environment, Connectors and Outputs, each option with its own icon and every file written shown. Its foot opens
 * "Picture → interface" (`features/pasteup/vector`).
 *
 * Numbers come from the chat's row at once; the parts, folder, branch, connectors and files written come from the
 * Helper's `GET /lanes/context?id=` door when it answers (spec: handovers/open/panecontext.md). Until then the pane
 * says so in one line rather than guessing.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { BookOpen, Box, Braces, Brain, Cloud, Cpu, File, FileCode, FileText, Folder, FolderOpen, GitBranch, Globe, Image as ImageIcon, Laptop, MessagesSquare, MousePointer2, PanelsTopLeft, Plug, ScanLine, Sparkles, Terminal } from "lucide-react";
import { HELPER_ORIGIN } from "@/features/agents/context";
import type { LaneChat } from "../../lanes";
import { PictureToInterface } from "@/features/pasteup/vector/PictureToInterface";
import { barOf, fromRow, merge, pctWords, tokenWords, type ConnectorIcon, type EnvKey, type OutputType, type PaneContext as Ctx } from "./model";

const INK = "#ece9f5", DIM = "#9a96a8", LINE = "rgba(255,255,255,.1)";
const ICON = { width: 14, height: 14, strokeWidth: 1.7 } as const;

const ENV_ICON: Record<EnvKey, React.ComponentType<typeof ICON>> = { computer: Laptop, folder: Folder, branch: GitBranch, model: Cpu, kit: Sparkles, instructions: BookOpen, memory: Brain };
const CONNECTOR_ICON: Record<ConnectorIcon, React.ComponentType<typeof ICON>> = { browser: Globe, terminal: Terminal, computer: MousePointer2, sessions: MessagesSquare, pages: PanelsTopLeft, files: FolderOpen, plug: Plug };
const OUTPUT_ICON: Record<OutputType, React.ComponentType<typeof ICON>> = { md: FileText, py: FileCode, code: Braces, picture: ImageIcon, model: Box, data: Braces, page: Globe, other: File };

type DoorSays = { state: "idle" | "reading" | "read" | "missing"; ctx: Ctx | null };
/** The door, this PC's Builder first, then the Helper. A 404 or no answer is "missing". */
async function readDoor(id: string): Promise<Ctx | null> {
  for (const url of [`/api/lanes/context?id=${encodeURIComponent(id)}`, `${HELPER_ORIGIN}/lanes/context?id=${encodeURIComponent(id)}`]) {
    try {
      const r = await fetch(url, { cache: "no-store" });
      if (!r.ok) continue;
      const j = (await r.json().catch(() => null)) as { ok?: boolean; context?: Ctx } | null;
      if (j?.ok && j.context && Array.isArray(j.context.parts)) return j.context;
    } catch { /* not here: the next door */ }
  }
  return null;
}

function Bar({ c, height = 4, width }: { c: Ctx; height?: number; width?: number | string }) {
  const bits = barOf(c);
  return (
    <span data-pane-context-bar="" className="flex overflow-hidden" style={{ width: width ?? "100%", height, borderRadius: height, background: "rgba(255,255,255,.14)" }}>
      {bits.map((b) => <span key={b.key} style={{ width: `${b.pct}%`, background: b.colour }} />)}
    </span>
  );
}

/** The key in the head, where J drew: a thin bar and the % used. Press: the small pane. */
export function PaneContextKey({ chat, priv = false }: { chat: LaneChat; priv?: boolean }) {
  const row = React.useMemo(() => fromRow(chat), [chat]);
  const [open, setOpen] = React.useState<{ x: number; y: number } | null>(null);
  const [door, setDoor] = React.useState<DoorSays>({ state: "idle", ctx: null });
  const c = React.useMemo(() => merge(row, door.ctx), [row, door.ctx]);
  React.useEffect(() => {
    if (!open || door.state !== "idle") return;
    setDoor({ state: "reading", ctx: null });
    void readDoor(chat.id).then((ctx) => setDoor({ state: ctx ? "read" : "missing", ctx }));
  }, [open, door.state, chat.id]);
  const pct = c.used !== null && c.window ? Math.round((c.used / c.window) * 100) : null;
  return (
    <>
      <button type="button" data-pane-context-key={chat.id} aria-expanded={!!open} title={pct !== null ? `Context: ${pct}% used (${tokenWords(c.used)} of ${tokenWords(c.window)}). Press for its parts, environment, connectors and outputs.` : "Context, environment, connectors and outputs"}
        onClick={(e) => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); setOpen(open ? null : { x: Math.max(8, Math.min(r.right - 280, window.innerWidth - 290)), y: r.bottom + 4 }); }}
        className="inline-flex shrink-0 items-center gap-1 rounded" style={{ height: 18, padding: "0 5px", fontSize: 10.5, fontWeight: 700, color: INK, background: open ? "rgba(255,255,255,.16)" : "rgba(0,0,0,.35)", border: "1px solid rgba(255,255,255,.22)" }}>
        <Bar c={c} height={4} width={22} />
        <span data-pane-context-pct={pct ?? ""}>{pct !== null ? `${pct}%` : "ctx"}</span>
      </button>
      {open && typeof document !== "undefined" ? createPortal(<ContextPane c={c} door={door.state} at={open} priv={priv} onClose={() => setOpen(null)} />, document.body) : null}
    </>
  );
}

function Head({ children }: { children: React.ReactNode }) {
  return <div className="font-bold" style={{ fontSize: 11.5, color: INK, margin: "8px 0 3px" }}>{children}</div>;
}

export function ContextPane({ c, door, at, priv, onClose }: { c: Ctx; door: DoorSays["state"]; at: { x: number; y: number }; priv: boolean; onClose: () => void }) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const [picture, setPicture] = React.useState(false);
  React.useEffect(() => {
    const away = (e: PointerEvent) => { if (!picture && ref.current && !ref.current.contains(e.target as Node) && !(e.target as Element)?.closest?.("[data-pane-context-key]")) onClose(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("pointerdown", away); window.addEventListener("keydown", key);
    return () => { window.removeEventListener("pointerdown", away); window.removeEventListener("keydown", key); };
  }, [onClose, picture]);
  const used = c.parts.filter((p) => p.key !== "free"), free = c.parts.find((p) => p.key === "free");
  return (
    <div ref={ref} data-pane-context="" data-pane-context-source={c.source} role="dialog" aria-label="Context" onClick={(e) => e.stopPropagation()}
      className="fixed z-[85] flex flex-col" style={{ left: at.x, top: at.y, width: 280, maxHeight: "70vh", overflowY: "auto", background: "#262624", border: "1px solid rgba(255,255,255,.16)", borderRadius: 8, padding: "8px 11px 10px", color: INK, fontSize: 11.5, lineHeight: 1.35, boxShadow: "0 8px 28px rgba(0,0,0,.55)", textShadow: "none" }}>
      <div className="font-bold" style={{ fontSize: 12 }}>Context</div>
      <div className="flex items-baseline justify-between" style={{ marginTop: 4 }}>
        <span>{c.used !== null && c.window ? `${Math.round((c.used / c.window) * 100)}% used` : "Not measured yet"}</span>
        <span style={{ color: DIM }}>{tokenWords(c.used)} / {tokenWords(c.window)}</span>
      </div>
      <div style={{ margin: "4px 0 6px" }}><Bar c={c} height={5} /></div>
      {used.map((p) => (
        <div key={p.key} data-pane-context-part={p.key} className="flex items-center gap-2" style={{ padding: "1px 0" }}>
          <span aria-hidden style={{ width: 8, height: 8, borderRadius: 2, background: p.colour, flex: "0 0 auto" }} />
          <span className="min-w-0 flex-1 truncate">{p.label}</span>
          <span style={{ width: 44, textAlign: "right", color: DIM }}>{tokenWords(p.tokens)}</span>
          <span style={{ width: 40, textAlign: "right" }}>{pctWords(p.tokens, c.window)}</span>
        </div>
      ))}
      {free ? (
        <div data-pane-context-part="free" className="flex items-center gap-2" style={{ padding: "1px 0", marginTop: used.length ? 6 : 0 }}>
          <span aria-hidden style={{ width: 8, height: 8, borderRadius: 2, background: free.colour, border: "1px solid #555", flex: "0 0 auto" }} />
          <span className="min-w-0 flex-1">{free.label}</span>
          <span style={{ width: 44, textAlign: "right", color: DIM }}>{tokenWords(free.tokens)}</span>
          <span style={{ width: 40, textAlign: "right" }}>{pctWords(free.tokens, c.window)}</span>
        </div>
      ) : null}
      {door === "missing" && c.source !== "transcript" ? <p data-pane-context-door="missing" className="m-0" style={{ color: DIM, fontSize: 10.5, marginTop: 4 }}>Its parts, folder, connectors and files written need the Helper&apos;s context door (not built yet); the total is from its row.</p> : null}
      {door === "reading" ? <p className="m-0" style={{ color: DIM, fontSize: 10.5, marginTop: 4 }}>Reading its transcript…</p> : null}

      <div style={{ borderTop: `1px solid ${LINE}`, marginTop: 8 }} />
      <Head>Environment</Head>
      {c.env.map((e) => {
        const I = e.key === "computer" && e.label === "Cloud" ? Cloud : ENV_ICON[e.key];
        return (
          <div key={e.key} data-pane-context-env={e.key} className="flex items-center gap-2" style={{ padding: "2px 0" }}>
            <I {...ICON} aria-hidden />
            <span className="min-w-0 flex-1 truncate">{e.label}{e.value && !(priv && e.key === "folder") ? <span style={{ color: DIM }}> · {e.value}</span> : null}</span>
          </div>
        );
      })}

      <div style={{ borderTop: `1px solid ${LINE}`, marginTop: 8 }} />
      <Head>Connectors</Head>
      {c.connectors.length ? c.connectors.map((k) => {
        const I = CONNECTOR_ICON[k.icon];
        return (
          <div key={k.name} data-pane-context-connector={k.name} className="flex items-center gap-2" style={{ padding: "2px 0" }}>
            <I {...ICON} aria-hidden />
            <span className="min-w-0 flex-1 truncate">{k.name}</span>
            <span style={{ color: DIM }}>{k.tools}</span>
          </div>
        );
      }) : <span data-pane-context-connector="" style={{ color: DIM }}>{c.source === "transcript" ? "None used" : "Known once the door reads it"}</span>}

      <div style={{ borderTop: `1px solid ${LINE}`, marginTop: 8 }} />
      <Head>Outputs{c.outputs.length ? <span style={{ color: DIM, fontWeight: 400 }}> · {c.outputs.length}</span> : null}</Head>
      {c.outputs.length ? c.outputs.map((o) => {
        const I = OUTPUT_ICON[o.type];
        return (
          <div key={o.path} data-pane-context-output={o.type} title={priv ? o.name : o.path} className="flex items-center gap-2" style={{ padding: "2px 0" }}>
            <I {...ICON} aria-hidden />
            <span className="min-w-0 flex-1 truncate">{o.name}</span>
          </div>
        );
      }) : <span data-pane-context-output="" style={{ color: DIM }}>No files yet</span>}

      <div style={{ borderTop: `1px solid ${LINE}`, marginTop: 8 }} />
      <button type="button" data-pane-context-picture="" onClick={() => setPicture(true)} className="mt-2 inline-flex items-center gap-2 self-start font-bold" style={{ color: "#9fe3ff" }}>
        <ScanLine {...ICON} aria-hidden /> Picture → interface
      </button>
      {picture ? createPortal(<PictureToInterface onClose={() => setPicture(false)} />, document.body) : null}
    </div>
  );
}
