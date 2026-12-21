"use client";

import { useMemo, useRef, useState } from "react";
import { Check, Copy, Download, GripVertical, PackageOpen, X } from "lucide-react";
import { useActions } from "@/core/actions";
import { Button } from "@/core/ui";
import { buildUnrealBundle, validateUnrealSpecs } from "./unrealConverter";

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], {
    type: name.endsWith(".json") ? "application/json" : "text/plain",
  }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function UnrealBundlePanel({ onClose }: { onClose?: () => void }) {
  const { copy } = useActions();
  const panel = useRef<HTMLElement>(null);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const [position, move] = useState<{ left: number; top: number }>();
  const { rows, bundle } = useMemo(() => {
    const rows = validateUnrealSpecs();
    return { rows, bundle: rows.every(r => r.valid) ? buildUnrealBundle() : null };
  }, []);
  const totals = {
    DataAssets: bundle?.dataAssets.length, "Niagara FX": bundle?.niagara.length,
    AnimStates: bundle?.animStates.length, Replicated: bundle?.replicatedFields,
  };
  const files = [
    { label: "Bundle JSON", name: "UE5Bundle.json", content: () => JSON.stringify(bundle, null, 2) },
    { label: "C++ header", name: "MpSyncState.h", content: () => bundle?.header ?? "" },
  ];
  return (
    <aside ref={panel} aria-label="UE5 bundle exporter"
      style={position ? {
        left: `min(${position.left}px, max(0px, 100vw - 21rem))`,
        top: `min(${position.top}px, 100dvh - 3rem)`,
        maxHeight: `calc(100dvh - min(${position.top}px, 100dvh - 3rem))`,
      } : { right: "1rem", top: "4rem", maxHeight: "calc(100dvh - 5rem)" }}
      className="fixed z-50 w-[21rem] max-w-[calc(100vw-2rem)] overflow-auto rounded-lg border border-border bg-panel text-plain text-fg shadow-xl">
      <header className="sticky top-0 flex items-center gap-2 border-b border-border bg-panel px-2">
        <div className="flex flex-1 cursor-grab touch-none items-center gap-2 py-3 select-none active:cursor-grabbing"
          onPointerDown={e => {
            if (e.button !== 0 || !e.isPrimary || !panel.current) return;
            const rect = panel.current.getBoundingClientRect();
            drag.current = { id: e.pointerId, x: e.clientX - rect.left, y: e.clientY - rect.top };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onLostPointerCapture={() => { drag.current = null; }}
          onPointerMove={e => {
            const start = drag.current;
            if (!start || start.id !== e.pointerId || !panel.current) return;
            move({
              left: Math.max(0, Math.min(innerWidth - panel.current.offsetWidth, e.clientX - start.x)),
              top: Math.max(0, Math.min(innerHeight - panel.current.offsetHeight, e.clientY - start.y)),
            });
          }}>
          <GripVertical size={14} className="text-fg-muted" />
          <PackageOpen size={16} className="text-accent" />
          <strong className="text-large">UE5 Bundle</strong>
          <span className="ml-auto text-fg-muted">
            {rows.filter(row => row.valid).length}/{rows.length} specs · {bundle?.gameplayTags.length ?? "—"} tags
          </span>
        </div>
        {onClose && <Button size="iconXs" variant="ghost" aria-label="Close exporter" onClick={onClose}><X /></Button>}
      </header>
      <dl className="grid grid-cols-4 bg-elevated py-2 text-center">
        {Object.entries(totals).map(([label, count]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-small text-fg-muted">{label}</dt>
            <dd className="text-base font-semibold tabular-nums">{count ?? "—"}</dd>
          </div>
        ))}
      </dl>
      <ul className="space-y-1 p-3">
        {rows.map(row => (
          <li key={row.id}>
            <div className="flex items-center justify-between gap-1">
              <code className="break-all text-small">{row.id}{row.nested && " (nested)"}</code>
              <span className={`flex items-center gap-1 rounded px-1.5 text-small ${row.valid ? "bg-up/10 text-up" : "bg-down/10 text-down"}`}>
                {row.valid ? <><Check size={11} />Pass</> : "Fail"}
              </span>
            </div>
            {!row.valid && <p className="break-all text-down">Missing or invalid {row.missing.join(", ")}</p>}
          </li>
        ))}
      </ul>
      <footer className="space-y-2 border-t border-border p-3">
        {files.map(file => (
          <div key={file.name} className="flex items-center gap-1">
            <span className="flex-1 font-medium">{file.label}</span>
            <Button size="xs" variant="primary" disabled={!bundle} aria-label={`Download ${file.label}`}
              onClick={() => download(file.name, file.content())}><Download />Download</Button>
            <Button size="xs" disabled={!bundle} aria-label={`Copy ${file.label}`}
              onClick={() => void copy(file.content(), file.label)}><Copy />Copy</Button>
          </div>
        ))}
        <p className="text-small text-fg-muted">JSON includes the header stub. Asset references need matching UE5 project assets.</p>
      </footer>
    </aside>
  );
}

export default UnrealBundlePanel;
