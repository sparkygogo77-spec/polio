"use client";
/**
 * 🅿️ PARK: the tray of parked prompts, above the coordinator's message box. One card each (first line, picture
 * thumbs, the chat it is for; Edit puts it back in the box, Send sends it alone, × deletes it), and one plain line of
 * advice from `advise`. The cards of a suggested group share a colour and a frame, with one button that sends the
 * group as one message.
 */
import * as React from "react";
import { advise, firstLine, loadPark, picSrc, sizeOf, unpark, usePark, type ChatLoad, type Parked } from "./park";

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const INK = "#f6f1ff", DIM = "#9aa6b8";
/** One colour per suggested group (the first is "send together" green). */
const GROUP = ["#7dffb0", "#9fe3ff", "#ffd166", "#ff9fd6", "#c9b6ff", "#ffb38a"];
const TONE: Record<string, string> = { together: "#7dffb0", split: "#ffd166", wait: DIM, none: DIM };

export function ParkTray({ chatOf, busy, onEdit, onSend }: {
  chatOf: (id: string) => ChatLoad | null;
  busy: boolean;
  /** Put a parked prompt back in the box. */
  onEdit: (p: Parked) => void;
  /** Send these as one message; resolves true when it went (the tray drops them then). */
  onSend: (items: Parked[]) => Promise<boolean>;
}) {
  React.useEffect(() => loadPark(), []);
  const items = usePark((s) => s.items);
  const [open, setOpen] = React.useState(() => typeof window === "undefined" || window.innerHeight > 560);
  const advice = React.useMemo(() => advise(items, chatOf), [items, chatOf]);
  if (!items.length) return null;
  const byId = new Map(items.map((p) => [p.id, p]));
  const send = async (list: Parked[]) => { if (!busy && list.length && (await onSend(list))) unpark(list.map((p) => p.id)); };
  const key: React.CSSProperties = { height: 20, padding: "0 7px", borderRadius: 5, fontSize: 10, fontWeight: 800, color: INK, background: "transparent", border: "1px solid rgba(255,255,255,.25)", fontFamily: mono, cursor: "pointer" };
  return (
    <div data-park-tray={items.length} data-park-tone={advice.tone} data-park-groups={advice.groups.length}
      style={{ display: "flex", flexDirection: "column", gap: 5, padding: "6px 7px", borderRadius: 9, border: "1px solid rgba(255,255,255,.18)", background: "rgba(8,6,14,.82)", fontFamily: mono }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 7 }}>
        <button type="button" data-park-toggle={open ? "open" : "shut"} aria-expanded={open} onClick={() => setOpen((v) => !v)} title={open ? "Fold the parked prompts" : "Show the parked prompts"}
          style={{ ...key, flex: "0 0 auto", height: 22, color: "#04121c", background: "#9fe3ff", border: "1px solid #9fe3ff" }}>
          Parked · {items.length} {open ? "▾" : "▸"}
        </button>
        <span data-park-advice="" role="status" style={{ minWidth: 0, fontSize: 11, lineHeight: 1.35, fontWeight: 700, color: TONE[advice.tone] }}>{advice.line}</span>
      </div>
      {open ? (
        <div data-park-cards="" style={{ display: "flex", flexDirection: "column", gap: 5, maxHeight: 190, overflowY: "auto", scrollbarWidth: "thin" }}>
          {advice.groups.map((g, gi) => {
            const list = g.ids.map((id) => byId.get(id)).filter((p): p is Parked => !!p);
            const hue = GROUP[gi % GROUP.length]!;
            const many = list.length > 1;
            return (
              <div key={g.ids.join("+")} data-park-group={gi + 1} data-park-group-size={list.length}
                style={{ display: "flex", flexDirection: "column", gap: 4, padding: many ? 4 : 0, borderRadius: 8, border: many ? `1px solid ${hue}` : "none", boxShadow: many ? `0 0 8px ${hue}55` : "none" }}>
                {list.map((p) => {
                  const s = sizeOf(p);
                  return (
                    <div key={p.id} data-park-card={p.id} data-park-line={p.line ? "" : undefined} data-park-in-group={gi + 1}
                      style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6, padding: "4px 6px", borderRadius: 6, borderLeft: `3px solid ${hue}`, background: "rgba(255,255,255,.06)" }}>
                      <span style={{ minWidth: 0, flex: "1 1 144px", display: "flex", flexDirection: "column", gap: 2 }}>
                        <span data-park-first="" title={p.text} style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 11.5, color: INK }}>{firstLine(p)}</span>
                        <span style={{ display: "flex", alignItems: "center", flexWrap: "wrap", overflowWrap: "anywhere", gap: 5, fontSize: 9.5, color: DIM }}>
                          <span data-park-target="">for {p.targetName || "the coordinator"}</span>
                          <span data-park-size="">· {s.words} words{s.marks ? ` · ${s.marks} mark${s.marks === 1 ? "" : "s"}` : ""}{g.alone ? " · goes alone" : ""}</span>
                          {p.pictures.map((pic, i) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img key={i} data-park-thumb="" src={picSrc(pic)} alt="" draggable={false} style={{ width: 22, height: 16, objectFit: "cover", borderRadius: 3, border: "1px solid rgba(255,255,255,.3)" }} />
                          ))}
                          {p.edits.map((e) => (p.pics[e.id]?.chip ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img key={`e${e.id}`} data-park-thumb="mark" src={p.pics[e.id]!.chip!} alt="" draggable={false} style={{ width: 22, height: 16, objectFit: "cover", borderRadius: 3, border: "1px solid #9fe3ff88" }} />
                          ) : null))}
                        </span>
                      </span>
                      <span style={{ display: "flex", flexWrap: "wrap", gap: 5, marginLeft: "auto" }}>
                        <button type="button" data-park-edit={p.id} disabled={busy} onClick={() => onEdit(p)} title="Put it back in the box to change it" style={key}>Edit</button>
                        <button type="button" data-park-send={p.id} disabled={busy} onClick={() => void send([p])} title="Send this one alone" style={key}>Send</button>
                        <button type="button" data-park-delete={p.id} aria-label="Delete this parked prompt" title="Delete it" onClick={() => unpark([p.id])} style={{ ...key, padding: "0 6px" }}>×</button>
                      </span>
                    </div>
                  );
                })}
                {many ? (
                  <button type="button" data-park-send-group={gi + 1} disabled={busy} onClick={() => void send(list)}
                    style={{ ...key, alignSelf: "flex-end", height: 22, color: "#04121c", background: hue, border: `1px solid ${hue}`, opacity: busy ? 0.5 : 1 }}>
                    Send these {list.length} as one message
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
