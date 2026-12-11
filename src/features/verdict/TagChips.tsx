"use client";
/**
 * 🏷 VERDICT tags (J, 1 Dec 2026: "when im ticking a new creation prompt or tweak I should be able to create tags to use
 * for later that force it into the generation like (life stages)"). J's kept tags as chips under a prompt line: a press
 * ticks one (it travels with the press), "+ Tag" names a new one once with what it means, and it is offered on every
 * later prompt. Shared: any prompt line can put it under its field and send `ticked` with its press.
 *
 * 🗂 SHELF (J, 1 Dec 21:53: "make it automatic the biome type it is … make 'more detailed' a tag too; simple commands
 * I've given and you respond well to based on my feedback as tags, give me some options, allow me to delete tags too"):
 *   · the model's biome comes first as a tag of its own, ticked for him (`auto`); a press unticks it;
 *   · his commands as ideas (dashed, under + Tag): a press keeps one and ticks it;
 *   · × on a kept tag deletes it; a drag puts it somewhere else in the row.
 *
 * ⭐ RATE10 (J, 11 Dec: "all the tags are the same my custom ones didnt save"): a new tag needs only its name (what it
 * means is optional), and one typed and left (a click away, the card's hover gone) is kept, not lost.
 */
import * as React from "react";
import { cleanTag, suggestTags, tagsFor, TAG_MEANS_MAX, TAG_NAME_MAX, type RoundKind, type Tag } from "./verdictRules";
import { dropTag, keepTag, placeTag, useTags, useTagWords, useVerdicts } from "./verdictStore";

const TAG = "#a5b4ff", AUTO = "#4ff08f";
const DRAG = "application/x-polio-tag";

export function TagChips({ ticked, onTicked, font = 11, auto = null, kind = "mob", only = false }: { ticked: Tag[]; onTicked: (t: Tag[]) => void; font?: number; auto?: Tag | null; /** 🎯 ROUNDS3: the round's kind: mob tags are not offered on an icon round. */ kind?: RoundKind; /** 🎯 ROUNDS3: not hovered: show only the chosen tags (a press takes one off), no + Tag, no ideas. */ only?: boolean }) {
  const kept = useTags((s) => s.tags);
  const tags = React.useMemo(() => tagsFor(kind, kept, ticked), [kind, kept, ticked]);
  const all = useVerdicts((s) => s.all);
  const older = useTagWords((s) => s.words);
  const ideas = React.useMemo(() => suggestTags(Object.values(all).flatMap((q) => Object.values(q).map((v) => v.words)).filter(Boolean), tags, 9, older).slice(0, 9), [all, tags, older]);
  const [making, setMaking] = React.useState(false);
  const [name, setName] = React.useState("");
  const [means, setMeans] = React.useState("");
  const [over, setOver] = React.useState("");
  const on = (t: Tag) => ticked.some((x) => x.name === t.name);
  const flip = (t: Tag) => onTicked(on(t) ? ticked.filter((x) => x.name !== t.name) : [...ticked, t]);
  const keep = () => {
    const t = cleanTag(name, means);
    if (!t) return;
    keepTag(t);
    onTicked([...ticked.filter((x) => x.name.toLowerCase() !== t.name.toLowerCase()), t]);
    setName(""); setMeans(""); setMaking(false);
  };
  /* A tag still being typed when the row folds (the card's hover gone) or goes away is kept and ticked, not lost. */
  const draft = React.useRef({ name: "", means: "", ticked, onTicked });
  draft.current = { name, means, ticked, onTicked };
  const keepDraft = () => {
    const d = draft.current, t = cleanTag(d.name, d.means);
    if (!t) return;
    keepTag(t);
    d.onTicked([...d.ticked.filter((x) => x.name.toLowerCase() !== t.name.toLowerCase()), t]);
    draft.current = { ...d, name: "", means: "" };
    setName(""); setMeans(""); setMaking(false);
  };
  React.useEffect(() => { if (only) keepDraft(); }, [only]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => () => keepDraft(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const field: React.CSSProperties = { padding: "2px 6px", fontSize: font, color: "#fff", background: "rgba(0,0,0,.35)", border: "1px solid rgba(255,255,255,.25)", borderRadius: 6 };
  const chip = (lit: boolean, c: string, dashed = false): React.CSSProperties => ({ padding: "1px 8px", fontSize: font, cursor: "pointer", color: lit ? "#04121c" : c, background: lit ? c : "transparent", border: `1px ${dashed ? "dashed" : "solid"} ${c}` });
  /* 🎯 ROUNDS3 (J, 6 Dec: "they should only show up on hover so theres not so much clutter"): off hover, only the chosen tags. */
  if (only) {
    if (!ticked.length) return null;
    return (
      <span data-tag-chips="chosen" className="flex flex-wrap items-center gap-1" style={{ width: 0, minWidth: "100%" }}>
        {ticked.map((t) => (
          <button key={t.name} type="button" data-tag={t.name} aria-pressed title={`${t.name}: ${t.means} (press to take it off)`} onClick={() => flip(t)} className="rounded-full font-bold" style={chip(true, TAG)}>✓ {t.name}</button>
        ))}
      </span>
    );
  }
  return (
    <span data-tag-chips={tags.length} className="flex flex-wrap items-center gap-1" style={{ width: 0, minWidth: "100%" }}>
      {auto ? (
        <button type="button" data-tag-auto={auto.name} aria-pressed={on(auto)} title={`Filled in from the model: ${auto.means}`} onClick={() => flip(auto)} className="rounded-full font-bold" style={chip(on(auto), AUTO)}>
          {on(auto) ? "✓ " : "# "}{auto.name}
        </button>
      ) : null}
      {tags.map((t, i) => (
        <span key={t.name} draggable data-tag-kept={t.name} className="inline-flex items-center rounded-full"
          onDragStart={(e) => { e.dataTransfer.setData(DRAG, t.name); e.dataTransfer.effectAllowed = "move"; }}
          onDragOver={(e) => { if (e.dataTransfer.types.includes(DRAG)) { e.preventDefault(); setOver(t.name); } }}
          onDragLeave={() => setOver((o) => (o === t.name ? "" : o))}
          onDrop={(e) => { const n = e.dataTransfer.getData(DRAG); setOver(""); if (n && n !== t.name) { e.preventDefault(); placeTag(n, i); } }}
          style={{ outline: over === t.name ? `1px dashed ${TAG}` : undefined, outlineOffset: 2 }}>
          <button type="button" data-tag={t.name} aria-pressed={on(t)} title={`${t.name}: ${t.means} (drag to move it)`} onClick={() => flip(t)}
            className="rounded-l-full font-bold" style={{ ...chip(on(t), TAG), borderRight: "none", paddingRight: 5 }}>
            {on(t) ? "✓ " : "# "}{t.name}
          </button>
          <button type="button" data-tag-delete={t.name} aria-label={`Delete the tag ${t.name}`} title={`Delete ${t.name} from every later prompt`}
            onClick={() => { dropTag(t.name); if (on(t)) onTicked(ticked.filter((x) => x.name !== t.name)); }}
            className="rounded-r-full" style={{ ...chip(false, TAG), borderLeft: `1px solid ${TAG}55`, padding: "1px 6px", color: "#cfd6ff" }}>×</button>
        </span>
      ))}
      {making ? (
        <span data-tag-new="" className="flex flex-wrap items-center gap-1" onBlur={(e) => { if (e.currentTarget.contains(e.relatedTarget as Node | null)) return; keepDraft(); }}>
          {/* Ideas fold under + Tag (a long row of them pushed the note out of reach). */}
          {ideas.map((t) => (
            <button key={`idea:${t.name}`} type="button" data-tag-idea={t.name} title={`Keep "${t.name}" as a tag: ${t.means}`}
              onClick={() => { keepTag(t); onTicked([...ticked.filter((x) => x.name.toLowerCase() !== t.name.toLowerCase()), t]); }}
              className="rounded-full" style={{ ...chip(false, "#cfd6ff", true), opacity: 0.8 }}>+ {t.name}</button>
          ))}
          <input data-tag-new-name="" aria-label="Tag name" placeholder="tag, e.g. life stages" maxLength={TAG_NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} style={{ ...field, width: 120 }}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); keep(); } if (e.key === "Escape") { e.stopPropagation(); setMaking(false); } }} />
          <input data-tag-new-means="" aria-label="What the tag means: what the chat must do" placeholder="what it makes the chat do (optional)" maxLength={TAG_MEANS_MAX} value={means} onChange={(e) => setMeans(e.target.value)} style={{ ...field, flex: "1 1 160px", minWidth: 120 }}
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
