"use client";
/**
 * 🏷 VERDICT tags (J, 1 Dec 2026: "when im ticking a new creation prompt or tweak I should be able to create tags to use
 * for later that force it into the generation like (life stages)"). J's kept tags as chips under a prompt line: a press
 * ticks one (it travels with the press), "+ Tag" names a new one once with what it means, and it is offered on every
 * later prompt. Shared: any prompt line can put it under its field and send `ticked` with its press.
 */
import * as React from "react";
import { cleanTag, TAG_MEANS_MAX, TAG_NAME_MAX, type Tag } from "./verdictRules";
import { keepTag, useTags } from "./verdictStore";

const TAG = "#a5b4ff";

export function TagChips({ ticked, onTicked, font = 11 }: { ticked: Tag[]; onTicked: (t: Tag[]) => void; font?: number }) {
  const tags = useTags((s) => s.tags);
  const [making, setMaking] = React.useState(false);
  const [name, setName] = React.useState("");
  const [means, setMeans] = React.useState("");
  const on = (t: Tag) => ticked.some((x) => x.name === t.name);
  const flip = (t: Tag) => onTicked(on(t) ? ticked.filter((x) => x.name !== t.name) : [...ticked, t]);
  const keep = () => {
    const t = cleanTag(name, means);
    if (!t) return;
    keepTag(t);
    onTicked([...ticked.filter((x) => x.name.toLowerCase() !== t.name.toLowerCase()), t]);
    setName(""); setMeans(""); setMaking(false);
  };
  const field: React.CSSProperties = { padding: "2px 6px", fontSize: font, color: "#fff", background: "rgba(0,0,0,.35)", border: "1px solid rgba(255,255,255,.25)", borderRadius: 6 };
  return (
    <span data-tag-chips={tags.length} className="flex flex-wrap items-center gap-1">
      {tags.map((t) => (
        <button key={t.name} type="button" data-tag={t.name} aria-pressed={on(t)} title={`${t.name}: ${t.means}`} onClick={() => flip(t)}
          className="rounded-full font-bold" style={{ padding: "1px 8px", fontSize: font, cursor: "pointer", color: on(t) ? "#04121c" : TAG, background: on(t) ? TAG : "transparent", border: `1px solid ${TAG}` }}>
          {on(t) ? "✓ " : "# "}{t.name}
        </button>
      ))}
      {making ? (
        <span data-tag-new="" className="flex flex-wrap items-center gap-1">
          <input data-tag-new-name="" aria-label="Tag name" placeholder="tag, e.g. life stages" maxLength={TAG_NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} style={{ ...field, width: 120 }}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); keep(); } if (e.key === "Escape") { e.stopPropagation(); setMaking(false); } }} />
          <input data-tag-new-means="" aria-label="What the tag means: what the chat must do" placeholder="what it makes the chat do" maxLength={TAG_MEANS_MAX} value={means} onChange={(e) => setMeans(e.target.value)} style={{ ...field, flex: "1 1 160px", minWidth: 120 }}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); keep(); } if (e.key === "Escape") { e.stopPropagation(); setMaking(false); } }} />
          <button type="button" data-tag-keep="" disabled={!cleanTag(name, means)} onClick={keep} className="rounded-md font-black" style={{ padding: "1px 8px", fontSize: font, color: "#04121c", background: TAG, opacity: cleanTag(name, means) ? 1 : 0.5 }}>Keep tag</button>
        </span>
      ) : (
        <button type="button" data-tag-add="" title="Name a tag once with what it means; it is offered on every later prompt" onClick={() => setMaking(true)}
          className="rounded-full" style={{ padding: "1px 8px", fontSize: font, cursor: "pointer", color: "#cfd6ff", background: "rgba(255,255,255,.06)", border: "1px dashed rgba(255,255,255,.35)" }}>+ Tag</button>
      )}
    </span>
  );
}
