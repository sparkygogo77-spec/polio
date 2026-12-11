"use client";
/**
 * 🤖 GEMINIMAKE (J, 11 Dec: "the option to add a model design we have"): the models the Helper lists off the PC (the same
 * list the C-Panel's folders and the sandbox's Swap read), as pictures; a press puts that model's picture in Gemini's
 * prompt, named, so Polish, Variations or New ideas work from it. Newest first; a search narrows by name or folder.
 */
import * as React from "react";
import { previewUrl, readModelList, useModelList } from "@/features/agents/coordpanel/files/data";
import { useScrapped } from "@/features/hub/scrap";

const INK = "#f6f1ff", DIM = "#a9b6c8", BAN = "#facc15";
const SHOW = 48;

export type PickedModel = { name: string; data: string; mime: string; src: string };

const plain = (s: string) => s.replace(/\.(glb|blend)$/i, "").replace(/[_-]+/g, " ").trim();

/** A model's picture as data (the Helper answers 202 while Blender draws it: waits up to half a minute). */
async function pictureOf(url: string): Promise<{ data: string; mime: string; src: string } | null> {
  for (let i = 0; i < 15; i++) {
    const r = await fetch(url, { cache: "no-store" }).catch(() => null);
    if (!r) return null;
    if (r.status === 202) { await new Promise((ok) => setTimeout(ok, 2000)); continue; }
    if (!r.ok) return null;
    const b = await r.blob();
    const src = await new Promise<string>((ok) => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.onerror = () => ok(""); f.readAsDataURL(b); });
    return src ? { data: src.slice(src.indexOf(",") + 1), mime: b.type || "image/png", src } : null;
  }
  return null;
}

export function NanoModels({ onPick, onClose }: { onPick: (m: PickedModel) => void; onClose: () => void }) {
  const list = useModelList((s) => s.list);
  const state = useModelList((s) => s.state);
  const scrapped = useScrapped((s) => s.list);
  const [project, setProject] = React.useState<string>("");
  const [q, setQ] = React.useState("");
  const [getting, setGetting] = React.useState<string | null>(null);
  const [said, setSaid] = React.useState("");
  React.useEffect(() => { void readModelList(); }, []);
  const projects = (list?.projects ?? []).filter((p) => p.count > 0);
  const proj = projects.find((p) => p.id === project) ?? projects[0] ?? null;
  const gone = React.useMemo(() => new Set(scrapped.map((s) => s.id)), [scrapped]);
  const files = React.useMemo(() => {
    if (!proj) return [];
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const all = proj.groups.flatMap((g) => g.models.map((m) => ({ ...m, group: g.name, title: m.card?.title || plain(m.name), folder: m.path.split("/").slice(0, -1).join(" / ") })));
    /* one picture per model: a .blend with a .glb beside it shows once */
    const glbs = new Set(all.filter((f) => f.ext === "glb").map((f) => f.path.replace(/\.glb$/i, "")));
    return all
      .filter((f) => !gone.has(`file:${f.path}`) && (f.ext === "glb" || !glbs.has(f.path.replace(/\.blend$/i, ""))))
      .filter((f) => words.every((w) => `${f.title} ${f.folder}`.toLowerCase().includes(w)))
      .sort((a, b) => b.at - a.at);
  }, [proj, q, gone]);

  const pick = async (path: string, title: string, folder: string) => {
    if (!proj || getting) return;
    setGetting(path); setSaid("");
    const got = await pictureOf(previewUrl(proj.id, path));
    setGetting(null);
    if (!got) { setSaid("That model has no picture yet (Blender could not draw it): try another, or add a screenshot."); return; }
    /* the folder's animal first, unless the file's own name already starts with it ("Spider · spider look r3 7" → "spider look r3 7") */
    const animal = folder.split(" / ").filter((x) => x && x.toLowerCase() !== "creatures").slice(-1)[0] ?? "";
    const name = animal && !title.toLowerCase().startsWith(animal.toLowerCase()) ? `${animal} ${title}` : title;
    onPick({ name, ...got });
  };

  return (
    <div data-nano-models={files.length} className="flex flex-col gap-2 rounded-md p-2" style={{ background: "rgba(250,204,21,.06)", border: `1px solid ${BAN}66` }}>
      <span className="flex flex-wrap items-center gap-2" style={{ fontSize: 11.5 }}>
        <b style={{ color: "#fff" }}>Our models</b>
        {projects.length > 1 ? (
          <select aria-label="Which project's models" value={proj?.id ?? ""} onChange={(e) => setProject(e.target.value)}
            style={{ fontSize: 11.5, color: INK, background: "rgba(0,0,0,.5)", border: "1px solid rgba(255,255,255,.25)", borderRadius: 5, padding: "2px 4px" }}>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.count})</option>)}
          </select>
        ) : proj ? <span style={{ color: DIM }}>{proj.name}</span> : null}
        <input data-nano-models-search="" value={q} onChange={(e) => setQ(e.target.value)} placeholder="find a model…" aria-label="Find a model by name"
          style={{ flex: "1 1 120px", minWidth: 100, fontSize: 11.5, color: INK, background: "rgba(0,0,0,.45)", border: "1px solid rgba(255,255,255,.22)", borderRadius: 5, padding: "3px 6px" }} />
        <button type="button" aria-label="Close the model list" onClick={onClose} style={{ height: 22, padding: "0 7px", borderRadius: 6, fontSize: 11, fontWeight: 800, color: INK, background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.28)", cursor: "pointer" }}>×</button>
      </span>
      {state === "reading" && !list ? <span style={{ fontSize: 11.5, color: DIM }}>Reading your models off the PC…</span> : null}
      {state === "off" ? <span style={{ fontSize: 11.5, color: BAN }}>The Polio Helper isn&apos;t answering, so the models on your PC can&apos;t be listed.</span> : null}
      {state === "old" ? <span style={{ fontSize: 11.5, color: BAN }}>Update the Polio Helper to list your models here.</span> : null}
      {list && !projects.length ? <span style={{ fontSize: 11.5, color: DIM }}>No model folders yet.</span> : null}
      {said ? <span style={{ fontSize: 11.5, color: BAN }}>{said}</span> : null}
      {proj ? (
        <ul className="m-0 grid list-none gap-1.5 overflow-y-auto p-0" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(92px, 1fr))", maxHeight: 280 }}>
          {files.slice(0, SHOW).map((f) => (
            <li key={f.path}>
              <button type="button" data-nano-model={f.path} title={`${f.title} · ${f.folder}\nPut this model's picture in the prompt`} disabled={!!getting}
                onClick={() => void pick(f.path, f.title, f.folder)}
                className="flex w-full flex-col items-stretch gap-0.5 rounded text-left" style={{ padding: 3, color: INK, background: getting === f.path ? `${BAN}33` : "rgba(255,255,255,.05)", border: `1px solid ${getting === f.path ? BAN : "rgba(255,255,255,.16)"}`, cursor: getting ? "wait" : "pointer", font: "inherit" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previewUrl(proj.id, f.path)} alt="" loading="lazy" draggable={false} style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 4, background: "rgba(0,0,0,.4)" }} />
                <span className="truncate" style={{ fontSize: 10.5 }}>{getting === f.path ? "adding…" : f.title}</span>
                <span className="truncate" style={{ fontSize: 9.5, color: DIM }}>{f.folder}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {files.length > SHOW ? <span style={{ fontSize: 10.5, color: DIM }}>Newest {SHOW} of {files.length}: type a name to find the rest.</span> : null}
    </div>
  );
}
