"use client";
import * as React from "react";
import type { LaneChat } from "../lanes";

const colors = { Ready: "#8df4b8", Working: "#96dcff", Test: "#ffdc8a", Open: "#ffac9a" };
export function workEntries(rows: LaneChat["history"]) {
  return (rows ?? []).flatMap(({ text, at }) => {
    const match = /^\[Work\] ([^|]{1,40}) \| (Ready|Working|Test|Open) \| (.+)$/.exec(text);
    if (!match || !Number.isFinite(Date.parse(at))) return [];
    return [{ at, area: match[1]!, status: match[2]! as keyof typeof colors, detail: match[3]! }];
  }).reverse();
}

export function WorkLog({ chat, scrub }: { chat: LaneChat; scrub: (s: string) => string }) {
  const entries = workEntries(chat.history);
  const [show, setShow] = React.useState<"closed" | "latest" | "all">("closed");
  const recent = entries[0];
  if (!recent) return null;
  const latest = Array.from(new Map(entries.slice().reverse().map(e => [e.area, e])).values());
  const count = latest.filter(e => e.status === "Ready").length;
  const time = (at: string) => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const key: React.CSSProperties = { border: 0, color: "inherit", cursor: "pointer", background: "transparent", fontWeight: 750 };
  return <section data-work-log="" aria-label="Coordinator work log" onClick={e => e.stopPropagation()} style={{ background: "rgba(4,12,20,.9)", color: "#effaff", borderRadius: 8, marginTop: 6, fontSize: 12, lineHeight: "16px", overflow: "hidden" }}>
    <button type="button" aria-expanded={show !== "closed"} onClick={() => setShow(show === "closed" ? "latest" : "closed")} title={scrub(recent.detail)} style={{ ...key, width: "100%", display: "flex", alignItems: "center", padding: "5px 8px", gap: 7, textAlign: "left" }}>
      <span style={{ flexShrink: 0 }}>{show === "closed" ? "▸" : "▾"} Work {count}/{latest.length}</span>
      <span aria-live="polite" style={{ color: colors[recent.status], flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{scrub(recent.area)} · {recent.status}</span>
      <time dateTime={recent.at} style={{ fontSize: 10, color: "#bdd1df", flexShrink: 0 }}>{time(recent.at)}</time>
    </button>
    {show !== "closed" && <div style={{ maxHeight: 180, overflowY: "auto", overscrollBehavior: "contain", scrollbarWidth: "thin", padding: "0 8px 6px" }}>
      <button type="button" style={{ ...key, padding: "2px 0", color: "#ade0ff" }} onClick={() => setShow(show === "latest" ? "all" : "latest")}>{show === "latest" ? "Show update history" : "Show latest per task"}</button>
      {(show === "all" ? entries : latest).map((e, i) => <div key={e.at + i} style={{ padding: "5px 0", borderTop: "1px solid #ffffff24", overflowWrap: "anywhere" }}>
        <b>{scrub(e.area)}</b> <span style={{ color: colors[e.status] }}>{e.status}</span> <time style={{ color: "#bdd1df", fontSize: 10 }} dateTime={e.at}>{time(e.at)}</time>
        <div style={{ color: "#d8e4ed" }}>{scrub(e.detail)}</div>
      </div>)}
    </div>}
  </section>;
}
