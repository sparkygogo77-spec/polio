"use client";
/**
 * 📑 PROPERPAGES, the Notes page: every note J sent, newest first, each one small row in place: its words (a press edits
 * them), its pictures as chips, the chat it went to and ✓ once that chat answered; above them what is still to send.
 * The same notes as the stack over the line (`sentNotes`, `kept`), so a change here shows there.
 */
import * as React from "react";
import { removeKept, useKept } from "@/features/markup/kept";
import { markWord, rowWords } from "@/features/markup/edits";
import { EditWords } from "../coordpanel/EditWords";
import { PicChip } from "../coordpanel/PicChip";
import { dropNotePic, loadNotePics, picKey, useNotePics } from "../coordpanel/noteKeep";
import { answeredOf, dropNotePicture, dropSentNote, editSentNote, isAnswered, loadSentNotes, useSentNotes } from "../coordpanel/sentNotes";
import { partsOf } from "../panel/inlineTokens";
import { TokenChip, isRefToken } from "../panel/mention/TokenChip";
import { PAGE, ago } from "./pages";
import { DIM, List, Part, Quiet, rowLook } from "./parts";

const C = PAGE.notes.colour;
const drop: React.CSSProperties = { flex: "none", width: 16, height: 16, padding: 0, borderRadius: 4, color: DIM, fontWeight: 900, lineHeight: "14px", background: "transparent", border: 0, cursor: "pointer" };

function Words({ text, picOf, onPic }: { text: string; picOf: (tag: number) => string | undefined; onPic: (tag: number) => void }) {
  return (
    <>{partsOf(text).map((p, k) => (p.kind === "text" ? <React.Fragment key={k}>{p.text}</React.Fragment> : (
      <span key={k} data-raw={p.raw} contentEditable={false} suppressContentEditableWarning>
        {isRefToken(p) ? <TokenChip part={p} tone={C} /> : p.kind === "pic" ? <PicChip n={p.tag} src={picOf(p.tag)} onRemove={() => onPic(p.tag)} /> : <b style={{ color: C }}>×{p.n}</b>}
      </span>
    )))}</>
  );
}

export function NotesPage({ lastAt, now }: { lastAt: (id: string) => string; now: number }) {
  const sent = useSentNotes((s) => s.list);
  const marks = useKept((s) => s.edits);
  const pics = useNotePics((s) => s.pics);
  React.useEffect(() => { loadSentNotes(); loadNotePics(); }, []);
  const [answered, of] = answeredOf(sent, lastAt);
  const list = sent.map((n, i) => ({ n, no: i + 1 })).reverse();
  return (
    <List name="notes">
      {marks.length ? <Part>To send · {marks.length}</Part> : null}
      {marks.map((e) => (
        <div key={`m${e.id}`} data-cpage-mark={e.id} className="flex shrink-0 items-start" style={{ ...rowLook(C, `${C}88`), gap: 7, borderStyle: "dashed" }}>
          <span className="min-w-0 flex-1" style={{ overflowWrap: "anywhere" }}>{e.note.trim() || rowWords(e)} <span style={{ color: DIM }}>· on the {markWord(e)}</span></span>
          <button type="button" aria-label="Drop this note" title="Drop this note" onClick={() => removeKept(e.id)} style={drop}>×</button>
        </div>
      ))}
      {list.length ? <Part>Sent · {sent.length}{of ? ` · ${answered} of ${of} answered` : ""}</Part> : null}
      {list.map(({ n, no }) => {
        const done = isAnswered(n, lastAt);
        return (
          <div key={n.id} data-cpage-note={n.id} data-answered={done ? "1" : "0"} className="flex shrink-0 items-start" style={{ ...rowLook(C, done ? C : "rgba(255,255,255,.2)"), gap: 7 }}>
            <b style={{ flex: "none", minWidth: 21, fontSize: 10.5, color: C }}>N{no}</b>
            <div className="min-w-0 flex-1">
              <EditWords label={`Note N${no}: press to change it here`} text={n.text} onText={(t) => editSentNote(n.id, t)} style={{ display: "block", outline: "none", whiteSpace: "pre-wrap", overflowWrap: "anywhere", caretColor: C }}
                draw={(t) => <Words text={t} picOf={(tag) => pics[picKey(n.id, tag)]} onPic={(tag) => { dropNotePicture(n.id, tag); dropNotePic(picKey(n.id, tag)); }} />} />
              <div style={{ marginTop: 1, fontSize: 10.5, color: DIM }}>
                {n.to ? <span style={{ color: done ? C : DIM, fontWeight: 700 }}>{done ? `✓ ${n.to.label} answered` : `to ${n.to.label}`} · </span> : null}{ago(Date.parse(n.at), now)}
              </div>
            </div>
            <button type="button" data-cpage-note-drop={n.id} aria-label={`Drop note N${no}`} title="Drop this note" onClick={() => dropSentNote(n.id)} style={drop}>×</button>
          </div>
        );
      })}
      {!list.length && !marks.length ? <Quiet>No notes yet. Every line you send stays here.</Quiet> : null}
    </List>
  );
}
