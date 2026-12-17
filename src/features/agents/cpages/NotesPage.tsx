"use client";
/**
 * 📑 PROPERPAGES, the Notes page: every note J sent, newest first, each one small row in place: its words (a press edits
 * them), its pictures as chips, the chat it went to and ✓ once that chat answered; above them what is still to send.
 * 📝 NOTEANSWER (J, 12 Dec: "put my tags here in the notes part because … being able to group things at once before iever
 * have to put it in a workspace, my tags would save and i would want this to be either under a drop down, or draggable into
 * another dropdown"): each tag is a dropdown of its notes; a note is dragged into one, or tagged with its # key; the tags
 * are the same list as on the rounds. Under each note, what it led to.
 * The same notes as the stack over the line (`sentNotes`, `kept`), so a change here shows there.
 */
import { Conversation } from "./Conversation";
import { GroupChat } from "../taskline/GroupChat";
import * as React from "react";
import { removeKept, useKept } from "@/features/markup/kept";
import { markWord, rowWords } from "@/features/markup/edits";
import { EditWords } from "../coordpanel/EditWords";
import { PicChip } from "../coordpanel/PicChip";
import { dropNotePic, loadNotePics, picKey, useNotePics } from "../coordpanel/noteKeep";
import { dropNotePicture, dropSentNote, editSentNote, groupsOf, loadSentNotes, tagNote, useSentNotes, type SentNote } from "../coordpanel/sentNotes";
import { pointFrom } from "../coordpanel/NoteStack";
import { useStackNotes } from "@/features/markup/noteInks";
import { AnswerCard, AnswerLine, NoteTicks, useAnswers } from "../replies/NoteTicks";
import { cleanTag } from "@/features/verdict/verdictRules";
import { keepTag, useTags } from "@/features/verdict/verdictStore";
import { saveSmall } from "@/core/keepSmall";
import { partsOf } from "../panel/inlineTokens";
import { TokenChip, isRefToken } from "../panel/mention/TokenChip";
import { Chip } from "../panel/chips/Chip";
import { PAGE, ago } from "./pages";
import { DIM, List, Part, Quiet, rowLook } from "./parts";

const C = PAGE.notes.colour;
const drop: React.CSSProperties = { flex: "none", width: 16, height: 16, padding: 0, borderRadius: 4, color: DIM, fontWeight: 900, lineHeight: "14px", background: "transparent", border: 0, cursor: "pointer" };

function Words({ text, picOf, onPic }: { text: string; picOf: (tag: number) => string | undefined; onPic: (tag: number) => void }) {
  return (
    <>{partsOf(text).map((p, k) => (p.kind === "text" ? <React.Fragment key={k}>{p.text}</React.Fragment> : (
      <span key={k} data-raw={p.raw} contentEditable={false} suppressContentEditableWarning>
        {isRefToken(p) ? <TokenChip part={p} loose /> : p.kind === "pic" ? <PicChip n={p.tag} src={picOf(p.tag)} onRemove={() => onPic(p.tag)} /> : <Chip kind="iter">{`×${p.n}`}</Chip>}
      </span>
    )))}</>
  );
}

const TAG = "#a5b4ff", DRAG = "application/x-polio-note", SHUT_KEY = "polio.notes.shutTags";
const readShut = (): string[] => { try { const v = JSON.parse(localStorage.getItem(SHUT_KEY) ?? "[]") as unknown; return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []; } catch { return []; } };

/** One tag as a dropdown of its notes; a note dropped on it joins it. */
function TagDrop({ tag, count, open, onFlip, onNote, children }: { tag: string; count: number; open: boolean; onFlip: () => void; onNote: (id: string, from: string) => void; children?: React.ReactNode }) {
  const [over, setOver] = React.useState(false);
  return (
    <section data-note-tag={tag || "none"} data-open={open ? "1" : "0"} className="flex shrink-0 flex-col" style={{ gap: 5, borderRadius: 9, outline: over ? `2px dashed ${TAG}` : undefined, outlineOffset: 2 }}
      onDragOver={(e) => { if (e.dataTransfer.types.includes(DRAG)) { e.preventDefault(); setOver(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }}
      onDrop={(e) => { setOver(false); const [id, from = ""] = e.dataTransfer.getData(DRAG).split("|"); if (id) { e.preventDefault(); onNote(id, from); } }}>
      <button type="button" data-note-tag-head={tag || "none"} aria-expanded={open} onClick={onFlip} className="flex w-full items-center text-left"
        style={{ gap: 6, padding: "4px 8px", borderRadius: 8, border: `1px solid ${tag ? TAG : "rgba(255,255,255,.25)"}66`, background: "rgba(8,10,20,.72)", color: tag ? TAG : DIM, font: "800 11.5px/16px Inter, system-ui, sans-serif", cursor: "pointer" }}>
        <span aria-hidden style={{ width: 10, transform: open ? "rotate(90deg)" : "none", transition: "transform .12s" }}>▸</span><span className="flex min-w-0 flex-1">{tag ? <Chip kind="tag">{tag}</Chip> : "No tag"}</span><span>{count}</span>
      </button>
      {open ? children : null}
    </section>
  );
}

/** A tag with no notes yet: a chip a note can be dropped on. */
function TagTarget({ tag, onNote }: { tag: string; onNote: (id: string, from: string) => void }) {
  const [over, setOver] = React.useState(false);
  return (
    <span data-note-tag-target={tag} title="Drag a note here" onDragOver={(e) => { if (e.dataTransfer.types.includes(DRAG)) { e.preventDefault(); setOver(true); } }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { setOver(false); const [id, from = ""] = e.dataTransfer.getData(DRAG).split("|"); if (id) { e.preventDefault(); onNote(id, from); } }}
      style={{ display: "inline-flex", borderRadius: 4, outline: over ? `2px dashed ${TAG}` : undefined, outlineOffset: 2, fontSize: 11.5 }}><Chip kind="tag">{tag}</Chip></span>
  );
}

/** The # key of a note: his tags to tick, and a line for a new one. */
function TagPick({ note, onDone }: { note: SentNote; onDone: () => void }) {
  const tags = useTags((s) => s.tags);
  const [name, setName] = React.useState("");
  const add = () => { const t = cleanTag(name, ""); if (!t) return; keepTag(t); tagNote(note.id, (a) => [...a, t.name]); setName(""); onDone(); };
  const names = [...new Set([...tags.map((t) => t.name), ...(note.tags ?? [])])];
  return (
    <div data-note-tag-pick="" className="flex flex-wrap items-center" style={{ gap: 4, marginTop: 4 }}>
      {names.map((t) => { const on = !!note.tags?.includes(t); return (
        <button key={t} type="button" data-note-tag-set={t} aria-pressed={on} onClick={() => tagNote(note.id, (a) => (on ? a.filter((x) => x !== t) : [...a, t]))}
          style={{ padding: "0 7px", borderRadius: 999, border: `1px solid ${TAG}`, background: on ? TAG : "transparent", color: on ? "#04121c" : TAG, font: "700 10.5px/16px Inter, system-ui, sans-serif", cursor: "pointer" }}>{on ? "✓ " : ""}{t}</button>
      ); })}
      <input data-note-tag-new="" aria-label="A new tag" placeholder="new tag, Enter" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onBlur={() => { if (name.trim()) add(); }}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); add(); } if (e.key === "Escape") onDone(); }}
        style={{ width: 104, padding: "0 6px", borderRadius: 6, border: "1px solid rgba(255,255,255,.28)", background: "#05070d", color: "#fff", font: "600 10.5px/17px Inter, system-ui, sans-serif" }} />
    </div>
  );
}

const ANSWERS_KEY = "polio.notes.answersOpen";
/**
 * ⭐ RATEPANEL (J, 16 Dec: "return to me every note you read number, with your response to it … if you have an image of it
 * put it under the hover of the note"): every numbered answer, newest first; hovering one opens it whole, picture included.
 */
function Answers() {
  const all = useAnswers();
  const [onlyOpen, setOnlyOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [open, setOpen] = React.useState(true);
  const [over, setOver] = React.useState("");
  React.useEffect(() => { try { setOpen(localStorage.getItem(ANSWERS_KEY) !== "0"); } catch { /* private window */ } }, []);
  if (!all?.length) return null;
  const done = all.filter((a) => a.done).length;
  return (
    <section data-note-answers={all.length} className="flex shrink-0 flex-col" style={{ gap: 4 }}>
      <button type="button" data-note-answers-head="" aria-expanded={open} onClick={() => { setOpen(!open); saveSmall(ANSWERS_KEY, open ? "0" : "1"); }} className="flex w-full items-center text-left"
        style={{ gap: 6, padding: "4px 8px", borderRadius: 8, border: "1px solid #5ff0a866", background: "rgba(8,10,20,.72)", color: "#5ff0a8", font: "800 11.5px/16px Inter, system-ui, sans-serif", cursor: "pointer" }}>
        <span aria-hidden style={{ width: 10, transform: open ? "rotate(90deg)" : "none", transition: "transform .12s" }}>▸</span>
        <span className="flex-1">Answers</span><span style={{ color: DIM }}>{done} done · {all.length}</span>
      </button>
      {open && <div className="flex items-center gap-2 px-2">
        <input type="search" aria-label="Search answers" placeholder="Find a reply, round or chat" value={search}
          onChange={e => setSearch(e.target.value)} className="min-w-0 flex-1 rounded px-2 py-1 text-xs" style={{ background: "#101929", color: "#edf5ff" }} />
        <button type="button" aria-pressed={onlyOpen} onClick={() => setOnlyOpen(!onlyOpen)}
          className="rounded px-2 py-1 text-xs" style={{ background: onlyOpen ? "#664c20" : "#192438", color: "#ffdb8b" }}>
          {onlyOpen ? "Show all" : "Open only"} · {all.length - done}
        </button>
      </div>}
      {open ? [...all].reverse().filter(a => (!onlyOpen || !a.done) &&
        [a.words, a.target, a.option, "#" + a.n, ...a.chats].join(" ").toLowerCase().includes(search.trim().toLowerCase())).map((a) => (
        <div key={a.at} data-note-answer-row={a.n} onMouseEnter={() => setOver(a.at)} onMouseLeave={() => setOver("")} className="flex shrink-0 flex-col"
          style={{ ...rowLook(a.done ? "#5ff0a8" : C, a.done ? "#5ff0a888" : "rgba(255,255,255,.2)"), gap: 4, font: "600 11px/1.35 Inter, system-ui, sans-serif" }}>
          {over === a.at ? <AnswerCard a={a} /> : <AnswerLine a={a} lines={2} />}
        </div>
      )) : null}
    </section>
  );
}

export function NotesPage({ now }: { lastAt?: (id: string) => string; now: number }) {
  const sent = useSentNotes((s) => s.list);
  const marks = useKept((s) => s.edits);
  const pics = useNotePics((s) => s.pics);
  React.useEffect(() => { loadSentNotes(); loadNotePics(); }, []);
  const stack = useStackNotes((s) => s.list);
  const kept = useTags((s) => s.tags);
  const [group, showGroup] = React.useState(false);
  const [archive, library] = React.useState(false);
  const [picking, setPicking] = React.useState("");
  const [shut, setShut] = React.useState<string[]>([]);
  React.useEffect(() => setShut(readShut()), []);
  const flip = (t: string) => { const next = shut.includes(t) ? shut.filter((x) => x !== t) : [...shut, t]; setShut(next); saveSmall(SHUT_KEY, JSON.stringify(next)); };
  const noOf = React.useMemo(() => new Map(sent.map((n, i) => [n.id, i + 1])), [sent]);
  const { groups, loose } = React.useMemo(() => groupsOf([...sent].reverse(), kept.map((t) => t.name)), [sent, kept]);
  /* Out of the dropdown it was dragged from, into this one ("" = out of it only). */
  const moved = (to: string) => (id: string, from: string) => { if (from !== to) tagNote(id, (a) => [...a.filter((t) => (to ? t !== from : false)), ...(to ? [to] : [])]); };
  const row = (n: SentNote, under: string) => {
    const no = noOf.get(n.id) ?? 0;
    return (
      <div key={`${under}:${n.id}`} data-cpage-note={n.id} data-led-row="" data-answered={n.replyNumber || n.led?.length ? "1" : "0"} className="flex shrink-0 items-start" style={{ ...rowLook(C, n.replyNumber || n.led?.length ? C : "rgba(255,255,255,.2)"), gap: 7 }}>
        {/* Dragged by its number, so its words can still be selected and edited. */}
        <b draggable data-cpage-note-drag="" title="Drag into a tag" onDragStart={(e) => { e.dataTransfer.setData(DRAG, `${n.id}|${under}`); e.dataTransfer.effectAllowed = "move"; }} style={{ flex: "none", minWidth: 21, fontSize: 10.5, color: C, cursor: "grab" }}>N{no}</b>
        <div className="min-w-0 flex-1">
          <EditWords label={`Note N${no}: press to change it here`} text={n.text} onText={(t) => editSentNote(n.id, t)} point={pointFrom(no - 1, stack)} style={{ display: "block", outline: "none", whiteSpace: "pre-wrap", overflowWrap: "anywhere", caretColor: C }}
            draw={(t) => <Words text={t} picOf={(tag) => pics[picKey(n.id, tag)]} onPic={(tag) => { dropNotePicture(n.id, tag); dropNotePic(picKey(n.id, tag)); }} />} />
          <NoteTicks at={n.at} id={n.id} kept={n.led} to={n.to?.label} lines={3} />
          <div className="flex flex-wrap items-center" style={{ gap: 5, marginTop: 2, fontSize: 10.5, color: DIM }}>
            <span>{ago(Date.parse(n.at), now)}</span>
            <button type="button" data-note-tag-key="" aria-expanded={picking === n.id} title="Tags" onClick={() => setPicking((p) => (p === n.id ? "" : n.id))} style={{ padding: "0 4px", border: 0, background: "transparent", color: TAG, fontWeight: 800, cursor: "pointer", display: "inline-flex", flexWrap: "wrap", gap: 4, font: "inherit" }}>{n.tags?.length ? n.tags.map((t) => <Chip key={t} kind="tag">{t}</Chip>) : "# tag"}</button>
          </div>
          {picking === n.id ? <TagPick note={n} onDone={() => setPicking("")} /> : null}
        </div>
        <button type="button" data-cpage-note-drop={n.id} aria-label={`Drop note N${no}`} title="Drop this note" onClick={() => dropSentNote(n.id)} style={drop}>×</button>
      </div>
    );
  };
  return (
    <List name="notes">
      <div style={{display:"flex",gap:5}}>
        {["Messages","Library"+(marks.length?" · "+marks.length+" drafts":"")].map((label,i)=><button key={i} type="button" data-notes-tab={i} onClick={()=>library(!!i)} aria-pressed={archive===!!i} style={{flex:1,padding:5,borderRadius:12,border:0,background:archive===!!i?"#7fe7d5":"#1a2b42",color:archive===!!i?"#102337":"#d7e3fc",fontWeight:700}}>{label}</button>)}
      </div>
      {!archive ? <Conversation now={now}/> : <>
      <button type="button" aria-expanded={group} onClick={()=>showGroup(!group)} style={{background:"#233249",color:"#e4deff",borderRadius:6,padding:5}}>{group?"Fold group chat":"Show group chat"}</button>
      {group && <GroupChat/>}
      <Answers />
      {marks.length ? <Part>To send · {marks.length}</Part> : null}
      {marks.map((e) => (
        <div key={`m${e.id}`} data-cpage-mark={e.id} className="flex shrink-0 items-start" style={{ ...rowLook(C, `${C}88`), gap: 7, borderStyle: "dashed" }}>
          <span className="min-w-0 flex-1" style={{ overflowWrap: "anywhere" }}>{e.note.trim() || rowWords(e)} <span style={{ color: DIM }}>· on the {markWord(e)}</span></span>
          <button type="button" aria-label="Drop this note" title="Drop this note" onClick={() => removeKept(e.id)} style={drop}>×</button>
        </div>
      ))}
      {groups.map((g) => (
        <TagDrop key={g.tag} tag={g.tag} count={g.notes.length} open={!shut.includes(g.tag)} onFlip={() => flip(g.tag)} onNote={moved(g.tag)}>{g.notes.map((n) => row(n, g.tag))}</TagDrop>
      ))}
      {/* His other tags, empty: places to drop a note. */}
      {sent.length ? kept.filter((t) => !groups.some((g) => g.tag === t.name)).length ? (
        <div data-note-tags-empty="" className="flex shrink-0 flex-wrap" style={{ gap: 4 }}>
          {kept.filter((t) => !groups.some((g) => g.tag === t.name)).map((t) => <TagTarget key={t.name} tag={t.name} onNote={moved(t.name)} />)}
        </div>
      ) : null : null}
      {groups.length ? <TagDrop tag="" count={loose.length} open={!shut.includes("")} onFlip={() => flip("")} onNote={moved("")}>{loose.map((n) => row(n, ""))}</TagDrop>
        : <>{loose.length ? <Part>Sent · {sent.length}</Part> : null}{loose.map((n) => row(n, ""))}</>}
      {!sent.length && !marks.length ? <Quiet>No notes yet. Every line you send stays here.</Quiet> : null}
      </>}
    </List>
  );
}
