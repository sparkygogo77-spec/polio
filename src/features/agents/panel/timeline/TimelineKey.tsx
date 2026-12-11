"use client";
/**
 * 🎛 STUDIO, the Live pane (J, 10 Dec: "i need to see Why an gent is debugging my browser live form the builder, im too in
 * the dark and need a live pane option that gives me every new anything from the builder in sequential timeline feed order
 * in the coordinator part of the panel, i need to see every command ran by every chat shown there dynamically").
 *
 * A key in the coordinator's head; pressed, a pane opens in the coordinator part of the C-Panel, on its own line under the
 * head (it pushes the messages down, never covers them): every chat's steps, oldest at the top and the newest arriving at
 * the bottom as they happen. Each row: the time, the chat (emoji, code word, its colour), what kind of step, and its line:
 * a command's own description (why it runs), a file edited, a chat started, a message, or a browser or screen step, which
 * also says what that chat was doing just before (why it is in the browser). Filters: All, Commands, Browser, Edits,
 * Messages. It follows the newest while scrolled to the bottom; scroll up and it holds still.
 *
 * Cost: shut, nothing. Open and visible, one small question every 2 s for what is newer. Data: GET /lanes/timeline.
 * The open state stays after a reload (localStorage `polio.timeline.open`).
 */
import { ListOrdered } from "lucide-react";
import * as React from "react";
import { HELPER_ORIGIN } from "../../context";
import { useLive } from "../../feed";
import type { LaneChat, LanesFeed } from "../../lanes";
import { afterOf, clock, entriesOf, FILTERS, KIND_MARK, merge, POLL_OPEN_MS, shown, type TimelineFilter, type TimelineRow } from "./timelineRows";

const OPEN_KEY = "polio.timeline.open";
const RING: Record<string, string> = { green: "#22c55e", blue: "#3b82f6", yellow: "#eab308", red: "#ef4444", purple: "#a855f7", amber: "#f59e0b" };

function badgeOf(feed: LanesFeed | null): (id: string) => { label: string; colour: string } {
  const map = new Map<string, { label: string; colour: string }>();
  for (const c of feed?.coordinators ?? []) {
    const coordColour = (c as { colour?: string }).colour ?? "";
    for (const x of (c.chats ?? []) as (LaneChat & { colour?: string })[]) map.set(x.id, { label: `${x.emoji ?? "•"} ${x.code ?? x.name}`, colour: x.colour || coordColour });
  }
  return (id) => map.get(id) ?? { label: `• ${id.replace(/^local_/, "").slice(0, 8)}`, colour: "" };
}

export function TimelineKey({ lit, origin = HELPER_ORIGIN }: { lit: (on: boolean) => React.CSSProperties; origin?: string }) {
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => { try { setOpen(localStorage.getItem(OPEN_KEY) === "1"); } catch { /* storage blocked */ } }, []);
  const toggle = () => setOpen((o) => { try { localStorage.setItem(OPEN_KEY, o ? "0" : "1"); } catch { /* storage blocked */ } return !o; });
  return (
    <>
      <button type="button" data-panel-icon="timeline" data-timeline-key={open ? "on" : "off"} aria-pressed={open} style={lit(open)} onClick={toggle}
        title="Live: every chat's commands, edits, messages and browser steps as they happen, newest at the bottom" aria-label="Live timeline of every chat's steps">
        <ListOrdered style={{ width: 14, height: 14 }} />
      </button>
      {open ? <TimelinePane origin={origin} /> : null}
    </>
  );
}

function TimelinePane({ origin }: { origin: string }) {
  const [rows, setRows] = React.useState<TimelineRow[]>([]);
  const [state, setState] = React.useState<"asking" | "ok" | "old" | "off">("asking");
  const [filter, setFilter] = React.useState<TimelineFilter>("all");
  const feed = useLive((s) => s.lanes.feed);
  const badge = React.useMemo(() => badgeOf(feed), [feed]);
  const box = React.useRef<HTMLOListElement | null>(null);
  const follow = React.useRef(true);
  const rowsRef = React.useRef(rows);
  rowsRef.current = rows;

  React.useEffect(() => {
    let gone = false, timer: ReturnType<typeof setTimeout> | null = null;
    const step = async () => {
      if (gone) return;
      if (document.visibilityState !== "hidden") {
        try {
          const after = afterOf(rowsRef.current);
          const r = await fetch(`${origin}/lanes/timeline${after ? `?after=${after - 1000}` : ""}`, { cache: "no-store" });
          if (r.status === 404) setState("old");
          else if (r.ok) { const fresh = entriesOf(await r.json()); setState("ok"); if (fresh.length) setRows((have) => merge(have, fresh)); }
        } catch { setState((s) => (s === "ok" ? s : "off")); }
      }
      if (!gone) timer = setTimeout(step, POLL_OPEN_MS);
    };
    void step();
    return () => { gone = true; if (timer) clearTimeout(timer); };
  }, [origin]);

  const list = shown(rows, filter);
  React.useLayoutEffect(() => { const b = box.current; if (b && follow.current) b.scrollTop = b.scrollHeight; }, [list.length, filter]);

  return (
    <section data-timeline-pane="" style={{ flexBasis: "100%", width: "100%", marginTop: 4, border: "1px solid rgba(255,255,255,.12)", borderRadius: 10, background: "rgba(0,0,0,.35)", padding: 6, fontSize: 11.5 }}>
      <div className="flex flex-wrap items-center gap-1" style={{ marginBottom: 4 }}>
        <strong style={{ fontSize: 11.5, marginRight: 4 }}>Live</strong>
        {FILTERS.map((f) => (
          <button key={f.id} type="button" data-timeline-filter={f.id} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}
            style={{ fontSize: 10.5, padding: "1px 7px", borderRadius: 7, border: "1px solid rgba(255,255,255,.18)", background: filter === f.id ? "rgba(255,255,255,.16)" : "transparent", color: "inherit", cursor: "pointer" }}>{f.label}</button>
        ))}
        <span style={{ marginLeft: "auto", opacity: 0.55, fontSize: 10.5 }}>{state === "ok" ? `${list.length} steps` : state === "old" ? "" : ""}</span>
      </div>
      {state === "old" ? <p data-timeline-empty="" style={{ margin: 0, opacity: 0.6 }}>The Polio Helper on this PC is older than the Live pane: press Update Polio Helper.</p>
        : state === "off" ? <p data-timeline-empty="" style={{ margin: 0, opacity: 0.6 }}>The Polio Helper isn't answering, so the chats' steps can't be read.</p>
        : !list.length ? <p data-timeline-empty="" style={{ margin: 0, opacity: 0.6 }}>{state === "asking" ? "Asking the Polio Helper…" : "Nothing in the last 6 hours yet. Each chat's next step shows here as it happens."}</p>
        : (
          <ol ref={box} data-timeline-list="" onScroll={(e) => { const b = e.currentTarget; follow.current = b.scrollHeight - b.scrollTop - b.clientHeight < 24; }}
            style={{ margin: 0, padding: 0, listStyle: "none", maxHeight: 320, overflowY: "auto" }}>
            {list.map((r) => {
              const b = badge(r.chat);
              return (
                <li key={r.key} data-timeline-row={r.kind} className="flex items-baseline" style={{ gap: 6, padding: "2px 2px", borderBottom: "1px solid rgba(255,255,255,.05)", background: r.kind === "browser" ? "rgba(245,158,11,.10)" : undefined }}>
                  <span style={{ opacity: 0.5, fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>{clock(r.at)}</span>
                  <span data-timeline-chat={r.chat} style={{ flexShrink: 0, whiteSpace: "nowrap", color: RING[b.colour] ?? "inherit" }}>{b.label}</span>
                  <span aria-hidden style={{ flexShrink: 0, opacity: 0.7 }}>{KIND_MARK[r.kind]}</span>
                  <span style={{ overflowWrap: "anywhere", minWidth: 0 }}>
                    {r.text}
                    {r.why ? <span data-timeline-why="" style={{ display: "block", opacity: 0.6, fontSize: 10.5 }}>why: {r.why}</span> : null}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
    </section>
  );
}
