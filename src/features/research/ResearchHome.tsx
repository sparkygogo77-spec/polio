"use client";
import type { RouteProps } from "@/core/types";
import { AskPaper } from "./AskPaper";
import { IdeaGrid } from "./IdeaTiles";
import { useResearchList } from "./live";
import { Ring, Styles } from "./parts";

/** Every report and timeline the research and timeline chats have written, newest first; a press opens it. */
export function ResearchHome(_: RouteProps) {
  const rows = useResearchList();
  return (
    <div className="rs-page rs-desk">
      <Styles />
      <div className="rs-sheet" data-paper="" style={{ padding: 20 }}>
      <div className="rs-two">
      <AskPaper rows={rows} />
      <div style={{ minWidth: 0 }}>
      <div className="rs-h" style={{ fontSize: 20, marginBottom: 12 }}>Library</div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8 }}>
        {rows.map((r) => (
          <a key={r.id} data-row={r.id} href={`/${r.kind === "timeline" ? "timeline" : "research"}/${r.id}`} className="rs-pane" style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 14px", color: "var(--fg)", textDecoration: "none" }}>
            <Ring p={r.progress} size={36} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600 }}>{r.title}</div>
              {r.question && <div style={{ fontSize: 13 }}>{r.question}</div>}
              {r.thesis && <div style={{ fontSize: 12.5, color: "var(--fg-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.thesis}</div>}
              <div style={{ fontSize: 12, color: "var(--fg-muted)" }}>{r.kind === "timeline" ? "Timeline" : "Report"} · {r.by?.emoji} {r.by?.code} · {r.status === "done" ? "finished" : "compiling now"}{r.updatedAt ? ` · ${new Date(r.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` : ""}</div>
            </div>
          </a>
        ))}
        {!rows.length && <div style={{ color: "var(--fg-muted)" }}>Reading…</div>}
      </div>
      </div>
      </div>
      <IdeaGrid rows={rows} />
      </div>
    </div>
  );
}
