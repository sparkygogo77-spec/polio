"use client";
/**
 * 📥 DOWNLOAD (J, 21 Nov: "I want a one click download file ... it should always ask as a builder when downloading
 * something to system"): a chat's finished files (`files` on its row) as a card under its message in the coordinator
 * panel. One card per file name (its `label`), the newest version on it: name, size, version. Pressing it asks first,
 * the Builder's own ask (Save / Cancel); only Save downloads, through the browser. Expanded, the card lists every
 * version, newest first; a model the Models page can show (.glb, .gltf) opens there with its Turntable and Mark up.
 */
import * as React from "react";
import { useUi } from "@/core/ui-state/store";
import { useLive } from "../feed";
import type { FinishedFile } from "../lanes";
import { FileKind } from "../kinds";
import { openModel as openWorkspaceModel } from "@/features/models/float/open";

/** Bytes as J reads them. */
export function sizeWords(n: number | null): string {
  if (n === null) return "size not known";
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB"];
  let v = n / 1024, u = 0;
  while (v >= 1024 && u < units.length - 1) { v /= 1024; u++; }
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[u]}`;
}
export const nameOf = (f: FinishedFile) => f.path.slice(f.path.lastIndexOf("/") + 1);
/** The files grouped by label, each group newest first (highest version, then the later entry), groups by their newest. */
export function groupFiles(files: FinishedFile[]): { label: string; versions: FinishedFile[] }[] {
  const by = new Map<string, { f: FinishedFile; at: number }[]>();
  files.forEach((f, at) => { const g = by.get(f.label) ?? []; g.push({ f, at }); by.set(f.label, g); });
  return [...by.entries()].map(([label, g]) => ({ label, versions: g.sort((a, b) => (b.f.version ?? 0) - (a.f.version ?? 0) || b.at - a.at).map((x) => x.f) }));
}
/** Where a file downloads from: beside the pictures' base (`…/lanes/file` → `…/lanes/download`). */
export function downloadUrl(base: string, f: FinishedFile): string {
  return `${base.replace(/\/file$/, "/download")}/${f.path.split("/").map(encodeURIComponent).join("/")}`;
}
const MODEL_VIEW = /\.(glb|gltf)$/i;

export function DownloadCard({ files, from }: { files: FinishedFile[]; from: string }) {
  const base = useLive((s) => s.lanes.base);
  const ask = useUi((s) => s.requestConfirm);
  const [open, setOpen] = React.useState<Record<string, boolean>>({});
  const [said, setSaid] = React.useState<Record<string, string>>({});
  const groups = React.useMemo(() => groupFiles(files), [files]);
  if (!groups.length) return null;

  const save = async (f: FinishedFile) => {
    const name = nameOf(f);
    const ok = await ask({ title: `Save ${name} (${sizeWords(f.size)}) to your computer?`, body: `${f.label}${f.version !== null ? `, version ${f.version}` : ""}, from ${from}. It goes to your browser's downloads.`, confirmLabel: "Save", cancelLabel: "Cancel" });
    if (!ok) { setSaid((m) => ({ ...m, [f.path]: "Not saved" })); return; }
    setSaid((m) => ({ ...m, [f.path]: "Saving…" }));
    try {
      const r = await fetch(downloadUrl(base, f), { cache: "no-store" });
      if (!r.ok) throw new Error(r.status === 404 ? "the file isn't there any more" : `the Helper said ${r.status}`);
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = url; a.download = name; a.rel = "noopener"; a.style.display = "none";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setSaid((m) => ({ ...m, [f.path]: "Saved" }));
    } catch (e) { setSaid((m) => ({ ...m, [f.path]: `Not saved: ${(e as Error).message}` })); }
  };

  return (
    <div data-download-cards="" className="flex flex-col gap-1" onClick={(e) => e.stopPropagation()}>
      {groups.map((g) => {
        const top = g.versions[0]!, more = g.versions.length > 1, isOpen = !!open[g.label];
        return (
          <div key={g.label} data-download-card={g.label} className="flex flex-col gap-1" style={{ background: "rgba(0,0,0,.32)", border: "1px solid rgba(61,255,174,.45)", borderRadius: 8, padding: "5px 8px" }}>
            <div className="flex items-center gap-2">
              <button type="button" data-download-save={top.path} title={`Download ${nameOf(top)} (asks first)`} onClick={() => void save(top)}
                className="flex min-w-0 flex-1 items-center gap-2 text-left" style={{ color: "#fff" }}>
                <span aria-hidden style={{ fontSize: 15 }}>📥</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold" style={{ fontSize: 12.5 }}>{g.label}</span>
                  <span data-download-meta="" className="block" style={{ fontSize: 11, color: "#b9c6d8" }}>{nameOf(top)} · {sizeWords(top.size)}{top.version !== null ? ` · v${top.version}` : ""}</span>
                </span>
              </button>
              {more ? (
                <button type="button" data-download-expand={g.label} aria-expanded={isOpen} onClick={() => setOpen((m) => ({ ...m, [g.label]: !isOpen }))}
                  className="font-bold" style={{ fontSize: 11, color: "#9fe3ff", whiteSpace: "nowrap" }}>{isOpen ? "▾" : "▸"} Versions · {g.versions.length}</button>
              ) : null}
            </div>
            {said[top.path] ? <span data-download-said="" style={{ fontSize: 11, color: "#b9c6d8" }}>{said[top.path]}</span> : null}
            <FileKind file={top} />
            {isOpen || (!more && MODEL_VIEW.test(top.path)) ? (
              <ol data-download-versions="" className="m-0 flex list-none flex-col gap-1 p-0">
                {(isOpen ? g.versions : [top]).map((f: FinishedFile) => (
                  <li key={f.path} data-download-version={f.version ?? ""} className="flex flex-wrap items-center gap-2" style={{ fontSize: 11.5, color: "#dfe7f2" }}>
                    <span className="min-w-0 flex-1 truncate">{f.version !== null ? `v${f.version} · ` : ""}{nameOf(f)} · {sizeWords(f.size)}</span>
                    {MODEL_VIEW.test(f.path) ? (
                      <a data-download-model={f.path} href={`/models?model=${encodeURIComponent(downloadUrl(base, f))}`} onClick={(e) => { e.preventDefault(); openWorkspaceModel({ name: nameOf(f), url: downloadUrl(base, f) }); }} title="Open it in your workspace: Turntable to rotate, Mark up for the modeller" style={{ color: "#9fe3ff", fontWeight: 700 }}>Rotate · Mark up</a>
                    ) : null}
                    {isOpen ? <button type="button" data-download-save={f.path} onClick={() => void save(f)} className="font-bold" style={{ color: "#3dffae" }}>Download</button> : null}
                    {isOpen && f !== top && said[f.path] ? <span style={{ color: "#b9c6d8" }}>{said[f.path]}</span> : null}
                  </li>
                ))}
              </ol>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
