"use client";
/** 📄 DOCOPEN (J, 12 Dec: "interfaces i open should be the official ones in the home under projects"): Home's Documents project: the same editor a chat's document opens in, its look, and every document opened. */
import * as React from "react";
import { openDoc } from "@/features/agents/coordpanel/files/DocOver";
import { LookBar, useDocFace } from "./LookBar";
import { useDocs } from "./store";

export function DocsList() {
  const docs = useDocs((s) => s.docs), face = useDocFace();
  const list = Object.entries(docs).sort((a, b) => b[1].at - a[1].at);
  return (
    <div data-docs-page={list.length} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <LookBar />
      {list.length ? (
        <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 10 }}>
          {list.map(([id, d]) => (
            <li key={id}>
              <button type="button" data-docs-open={id} title={d.file} onClick={() => openDoc(d, d.text)}
                style={{ ...face, width: "100%", height: 92, padding: "10px 12px", borderRadius: 6, border: "1px solid rgba(190,200,255,.3)", textAlign: "left", cursor: "pointer", overflow: "hidden", display: "flex", flexDirection: "column", gap: 4, fontSize: 13, lineHeight: 1.35 }}>
                <b style={{ overflowWrap: "anywhere" }}>{d.file.split("/").pop()}</b>
                <span style={{ opacity: 0.75, fontSize: 11 }}>{d.edited ? "Changed by you" : d.folder || d.file.split("/").slice(0, -1).join("/")}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p style={{ margin: 0, fontSize: 13 }}>Nothing opened yet. Press a document in a chat pane and it opens here too.</p>}
    </div>
  );
}
