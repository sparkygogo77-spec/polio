"use client";
/**
 * 📐 PANECONTEXT item 3: paste, drop or pick a screenshot; it is cut into sections and rows (`dissect.ts`), drawn over
 * the picture, and listed for J to edit: each row's kind, its icon (cut from the picture), its words and its value.
 * "Copy list" puts the list on the clipboard as plain lines. It says plainly what it cannot do yet.
 */
import * as React from "react";
import { dissect, editRows, type Dissected, type EditRow, type RowKind } from "./dissect";

const MAX_W = 520;
const INK = "#ece9f5", DIM = "#9a96a8";

export function PictureToInterface({ onClose }: { onClose: () => void }) {
  const [rows, setRows] = React.useState<EditRow[]>([]);
  const [shot, setShot] = React.useState<{ url: string; w: number; h: number; d: Dissected } | null>(null);
  const [said, setSaid] = React.useState("");
  const canvas = React.useRef<HTMLCanvasElement | null>(null);
  const icons = React.useRef<Record<string, string>>({});
  /** Object URLs handed to `setShot`, oldest first, and the one still loading. Each is revoked once its replacement is on screen, it fails, or the panel closes. */
  const shownUrls = React.useRef<string[]>([]);
  const loadingUrl = React.useRef<string | null>(null);

  const take = React.useCallback((file: File | Blob | null | undefined) => {
    if (!file || !file.type.startsWith("image/")) { setSaid("That is not a picture."); return; }
    if (loadingUrl.current) URL.revokeObjectURL(loadingUrl.current);
    const url = URL.createObjectURL(file);
    loadingUrl.current = url;
    const img = new Image();
    img.onload = () => {
      if (loadingUrl.current !== url) return; // a newer picture took over, or the panel closed: already revoked
      const s = Math.min(1, MAX_W / img.naturalWidth), w = Math.round(img.naturalWidth * s), h = Math.round(img.naturalHeight * s);
      const c = canvas.current ?? document.createElement("canvas");
      c.width = w; c.height = h;
      const g = c.getContext("2d", { willReadFrequently: true });
      if (!g) { URL.revokeObjectURL(url); loadingUrl.current = null; return; }
      let d: Dissected, found: EditRow[];
      const out: Record<string, string> = {};
      try {
        g.drawImage(img, 0, 0, w, h);
        d = dissect(g.getImageData(0, 0, w, h).data, w, h);
        found = editRows(d);
        const cut = document.createElement("canvas");
        for (const r of found) {
          if (!r.icon) continue;
          cut.width = r.icon.w; cut.height = r.icon.h;
          cut.getContext("2d")?.drawImage(c, r.icon.x, r.icon.y, r.icon.w, r.icon.h, 0, 0, r.icon.w, r.icon.h);
          out[r.id] = cut.toDataURL("image/png");
        }
      } catch {
        URL.revokeObjectURL(url); loadingUrl.current = null;
        setSaid("The picture could not be read.");
        return;
      }
      icons.current = out;
      shownUrls.current.push(url); loadingUrl.current = null;
      setShot({ url, w, h, d });
      setRows(found);
      setSaid(`${d.sections.length} section${d.sections.length === 1 ? "" : "s"}, ${found.length} rows found.`);
    };
    img.onerror = () => {
      if (loadingUrl.current !== url) return;
      URL.revokeObjectURL(url); loadingUrl.current = null;
      setSaid("The picture would not open.");
    };
    img.src = url;
  }, []);

  // The new picture is on screen now, so the ones before it can go.
  React.useEffect(() => {
    const at = shot ? shownUrls.current.indexOf(shot.url) : -1;
    if (at > 0) shownUrls.current.splice(0, at).forEach((u) => URL.revokeObjectURL(u));
  }, [shot]);

  React.useEffect(() => () => {
    shownUrls.current.forEach((u) => URL.revokeObjectURL(u));
    if (loadingUrl.current) URL.revokeObjectURL(loadingUrl.current);
    shownUrls.current = []; loadingUrl.current = null;
  }, []);

  React.useEffect(() => {
    const paste = (e: ClipboardEvent) => { const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith("image/")); if (f) { e.preventDefault(); take(f); } };
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  }, [take]);

  const set = (id: string, patch: Partial<EditRow>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const copy = () => {
    const text = rows.map((r) => (r.kind === "heading" ? `\n## ${r.words || "(heading)"}` : r.kind === "bar" ? "[bar]" : `- ${r.words || "(option)"}${r.value ? ` · ${r.value}` : ""}`)).join("\n").trim();
    void navigator.clipboard?.writeText(text).then(() => setSaid("Copied the list."), () => setSaid("Copy was refused."));
  };

  return (
    <div data-picture-interface="" role="dialog" aria-label="Picture to interface" onClick={(e) => e.stopPropagation()}
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); take(e.dataTransfer.files[0]); }}
      className="fixed z-[90] flex flex-col gap-2" style={{ left: "50%", top: 60, transform: "translateX(-50%)", width: "min(940px, 94vw)", maxHeight: "84vh", overflow: "auto", background: "#1f1f22", border: "1px solid rgba(255,255,255,.18)", borderRadius: 10, padding: 12, color: INK, fontSize: 12, boxShadow: "0 10px 40px rgba(0,0,0,.6)" }}>
      <div className="flex items-center gap-2">
        <b style={{ fontSize: 13 }}>Picture → interface</b>
        <span style={{ color: DIM }}>Paste a screenshot (Ctrl+V), drop one here, or</span>
        <label className="cursor-pointer font-bold" style={{ color: "#9fe3ff" }}>pick a file<input data-picture-interface-file="" type="file" accept="image/*" hidden onChange={(e) => take(e.target.files?.[0])} /></label>
        <span className="flex-1" />
        {rows.length ? <button type="button" data-picture-interface-copy="" onClick={copy} className="font-bold" style={{ color: "#3dffae" }}>Copy list</button> : null}
        <button type="button" aria-label="Close" onClick={onClose} className="font-bold" style={{ color: DIM, fontSize: 14 }}>✕</button>
      </div>
      <p className="m-0" data-picture-interface-cannot="" style={{ color: DIM, fontSize: 11 }}>
        First version: it finds sections, rows, the icon at each row&apos;s left and a value at its right in a top-to-bottom list. It cannot read the words yet (you type them), nor tell what an icon means, nor see side-by-side columns or boxes inside boxes.
      </p>
      {said ? <span data-picture-interface-said="" style={{ color: "#b9c6d8" }}>{said}</span> : null}
      <canvas ref={canvas} hidden />
      {shot ? (
        <div className="flex items-start gap-3">
          <div className="relative shrink-0" style={{ width: shot.w, height: shot.h }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shot.url} alt="Your picture" width={shot.w} height={shot.h} style={{ display: "block" }} />
            {shot.d.sections.map((s, i) => <div key={`s${i}`} data-picture-interface-section={i} className="pointer-events-none absolute" style={{ left: s.box.x - 3, top: s.box.y - 3, width: s.box.w + 6, height: s.box.h + 6, border: "1px dashed #f59e0b" }} />)}
            {rows.map((r) => <div key={r.id} className="pointer-events-none absolute" style={{ left: r.box.x, top: r.box.y, width: r.box.w, height: r.box.h, outline: `1px solid ${r.kind === "heading" ? "#3dffae" : r.kind === "bar" ? "#3b82f6" : "rgba(159,227,255,.7)"}` }} />)}
          </div>
          <ol data-picture-interface-rows="" className="m-0 flex min-w-0 flex-1 list-none flex-col gap-1 p-0">
            {rows.map((r, i) => (
              <li key={r.id} data-picture-interface-row={r.kind} className="flex items-center gap-1.5" style={{ marginTop: i && rows[i - 1]!.section !== r.section ? 8 : 0 }}>
                <select value={r.kind} onChange={(e) => set(r.id, { kind: e.target.value as RowKind })} aria-label="Kind" style={{ background: "#111", color: INK, fontSize: 11, borderRadius: 4 }}>
                  <option value="heading">Heading</option><option value="option">Option</option><option value="bar">Bar</option>
                </select>
                <span className="inline-flex shrink-0 items-center justify-center" style={{ width: 18, height: 18 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {icons.current[r.id] ? <img src={icons.current[r.id]} alt="" style={{ maxWidth: 18, maxHeight: 18 }} /> : null}
                </span>
                <input value={r.words} onChange={(e) => set(r.id, { words: e.target.value })} placeholder={r.kind === "heading" ? "Heading words" : r.kind === "bar" ? "What the bar shows" : "Option words"}
                  className="min-w-0 flex-1" style={{ background: "#111", color: INK, border: "1px solid #333", borderRadius: 4, padding: "2px 6px", fontWeight: r.kind === "heading" ? 700 : 400 }} />
                {r.kind === "option" ? <input value={r.value} onChange={(e) => set(r.id, { value: e.target.value })} placeholder="value" style={{ width: 80, background: "#111", color: INK, border: "1px solid #333", borderRadius: 4, padding: "2px 6px" }} /> : null}
              </li>
            ))}
          </ol>
        </div>
      ) : <div className="flex items-center justify-center" style={{ height: 120, border: "1px dashed #444", borderRadius: 8, color: DIM }}>Your screenshot goes here</div>}
    </div>
  );
}
