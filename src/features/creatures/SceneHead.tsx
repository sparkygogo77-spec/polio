"use client";
/**
 * 💾 SCENEFILE: the head of the sandbox strip, where "In this sandbox" was. The sandbox's name (press it to rename)
 * and one small menu with three things only: Save as, Open (the saved sandboxes, newest first) and Send (the scene as a
 * file, with J's words, to the coordinator, through the same press the mark-ups use). Each save also goes to the Helper.
 */
import * as React from "react";
import { ChevronDown } from "lucide-react";
import { keepScene, sceneToHelper, scenesFromHelper, useSandbox } from "./sandbox";
import { sendText, type SceneEntry } from "./scenefile";
import { postPress } from "@/features/markup/MarkupLayer";
import { useDraft, usePromptPictures } from "@/features/agents/park/promptPictures";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)";
const box = { height: 22, color: INK, background: "rgba(255,255,255,.06)", border: `1px solid ${EDGE}`, font: "inherit" } as const;
const ago = (at: number) => {
  const s = Math.max(0, (Date.now() - at) / 1000);
  return s < 60 ? "just now" : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} d ago`;
};

export function SceneHead({ count, snap }: { count: number; snap?: () => void }) {
  const name = useSandbox((x) => x.name), sceneId = useSandbox((x) => x.sceneId);
  const [editing, setEditing] = React.useState(false);
  const [typed, setTyped] = React.useState(name);
  const [menu, setMenu] = React.useState<null | "menu" | "save" | "open" | "send">(null);
  const [list, setList] = React.useState<SceneEntry[]>([]);
  const [words, setWords] = useDraft(`scene:${sceneId}`);
  const [said, setSaid] = React.useState("");
  React.useEffect(() => { setTyped(name); }, [name]);
  React.useEffect(() => { setSaid(""); }, [sceneId]);
  const stop = (e: React.KeyboardEvent) => e.stopPropagation();
  const rename = () => { setEditing(false); if (typed.trim() && typed.trim() !== name) { useSandbox.getState().rename(typed); const sc = useSandbox.getState().scene(); if (sc) sceneToHelper(sc); } };
  const showOpen = () => {
    setMenu("open");
    setList(useSandbox.getState().list());
    /* a browser that lost its own: the Helper's copies come back into the list */
    void scenesFromHelper().then((from) => {
      const have = new Set(useSandbox.getState().list().map((e) => e.id));
      const add = from.filter((sc) => !have.has(sc.id));
      if (!add.length) return;
      for (const sc of add) keepScene(sc);
      setList(useSandbox.getState().list());
    });
  };
  const saveAs = () => {
    snap?.();
    const sc = useSandbox.getState().saveAs(typed);
    setMenu(null);
    setSaid(sc ? `Saved as "${sc.name}".` : "Not saved: no sandbox here.");
  };
  const pp = usePromptPictures(words, setWords, `scene:${sceneId}`);
  const send = async () => {
    snap?.();
    const sc = useSandbox.getState().scene();
    if (!sc) return;
    sceneToHelper(sc);
    setSaid("Sending…");
    const r = await postPress(pp.press({ kind: "say", target: "coordinator", text: sendText(sc, words) }) as never);
    if (r) setSaid(r); else { setWords(""); pp.clear(); setMenu(null); setSaid(`Sent "${sc.name}" to the coordinator.`); }
  };
  return (
    <div data-scene-head={sceneId ?? ""} className="flex min-w-0 flex-col gap-1" style={{ flex: "1 1 auto" }}>
      <div className="flex min-w-0 items-center gap-1">
        {editing ? (
          <input data-scene-name-input="" autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} onBlur={rename}
            onKeyDown={(e) => { stop(e); if (e.key === "Enter") rename(); if (e.key === "Escape") { setTyped(name); setEditing(false); } }}
            className="min-w-0 flex-1 rounded-md" style={{ ...box, padding: "0 6px", fontWeight: 700, fontSize: 13 }} />
        ) : (
          <button type="button" data-scene-name={name} onClick={() => setEditing(true)} title="This sandbox's name: press to rename it"
            className="tactile min-w-0 break-normal truncate rounded-md text-left" style={{ padding: "0 2px", color: INK, background: "transparent", border: 0, font: "inherit", fontWeight: 700, fontSize: 13, cursor: "text" }}>{name || "In this sandbox"}</button>
        )}
        <span style={{ color: DIM }}>{count}</span>
        <button type="button" data-scene-menu="" aria-expanded={!!menu} onClick={() => setMenu(menu ? null : "menu")} title="Save as, Open, Send"
          className="tactile inline-flex items-center rounded-md" style={{ ...box, padding: "0 4px", background: menu ? "rgba(127,212,255,.16)" : box.background }}><ChevronDown className="size-3.5" /></button>
      </div>
      {menu === "menu" ? (
        <div data-scene-menu-list="" className="flex gap-1">
          <button type="button" data-scene-save-as="" onClick={() => { setTyped(`${name} copy`); setMenu("save"); }} className="tactile rounded-md px-2" style={box}>Save as</button>
          <button type="button" data-scene-open="" onClick={showOpen} className="tactile rounded-md px-2" style={box}>Open</button>
          <button type="button" data-scene-send="" onClick={() => setMenu("send")} className="tactile rounded-md px-2" style={box}>Send</button>
        </div>
      ) : null}
      {menu === "save" ? (
        <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); saveAs(); }}>
          <input data-scene-save-name="" autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={stop} className="min-w-0 flex-1 rounded-md" style={{ ...box, padding: "0 6px" }} />
          <button type="submit" data-scene-save-go="" className="tactile rounded-md px-2" style={{ ...box, color: "#04121c", background: "#7fd4ff", border: 0, fontWeight: 800 }}>Save</button>
        </form>
      ) : null}
      {menu === "open" ? (
        <div data-scene-list={list.length} className="flex flex-col gap-0.5" style={{ maxHeight: 180, overflowY: "auto" }}>
          {list.length ? list.map((e) => (
            <button type="button" key={e.id} data-scene-pick={e.id} aria-pressed={e.id === sceneId} onClick={() => { useSandbox.getState().openScene(e.id); setMenu(null); }}
              className="tactile flex items-center gap-2 rounded-md px-2 text-left" style={{ ...box, background: e.id === sceneId ? "rgba(127,212,255,.16)" : box.background }}>
              <span className="min-w-0 flex-1 truncate">{e.name}</span><span style={{ color: DIM, flex: "none" }}>{ago(e.at)}</span>
            </button>
          )) : <span style={{ color: DIM }}>No saved sandboxes yet.</span>}
        </div>
      ) : null}
      {menu === "send" ? (
        <form className="flex items-end gap-1" onSubmit={(e) => { e.preventDefault(); void send(); }} {...pp.field}>
          <textarea data-scene-send-words="" rows={2} value={words} placeholder="Your words with this sandbox…" onChange={(e) => setWords(e.target.value)}
            onKeyDown={(e) => { stop(e); if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
            className="min-w-0 flex-1 resize-y rounded-md" style={{ padding: "3px 6px", color: INK, background: "rgba(255,255,255,.06)", border: `1px solid ${EDGE}`, font: "inherit" }} />
          <button type="submit" data-scene-send-go="" className="tactile rounded-md px-2" style={{ ...box, height: 26, color: "#04121c", background: "#7fd4ff", border: 0, fontWeight: 800 }}>Send</button>
        </form>
      ) : null}
      {menu === "send" ? pp.row : null}
      {said ? <span data-scene-said="" style={{ color: DIM }}>{said}</span> : null}
    </div>
  );
}
