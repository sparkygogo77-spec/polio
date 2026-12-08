"use client";
/**
 * ✏ MARKPROMPT (J, 29 Nov 2026, 19:44: "dont think my image sent with the prompt", his marks round ENGINE's "Say
 * something to ENGINE"): a chat pane's one-line box took no pictures. A picture pasted or dropped there now goes in at
 * the caret as `[pic N]` (as in the coordinator's box), shows as a small numbered copy beside the line, and goes with
 * the words as one press: the chat gets the picture and where it sits in the words (`park.ts` `pressFor`).
 */
import * as React from "react";
import { useDraft } from "@/features/agents/park/promptPictures";
import { pressFor, picSrc, readPicture, type LinePic } from "../park/park";
import { asNote } from "./notePress";
import { healTokens, insertAt, picTags, picToken, removeToken } from "./inlineTokens";

const imagesOf = (list: FileList | null | undefined) => [...(list ?? [])].filter((f) => f.type.startsWith("image/"));

export function usePanePictures(text: string, setText: (t: string) => void, key: string | null = null) {
  const [pics, setPics] = useDraft<LinePic[]>(key ? `${key}:pics` : null, []);
  const tag = React.useRef(0);
  const textRef = React.useRef(text); textRef.current = text;

  const add = async (files: File[], el: HTMLInputElement | null) => {
    const got: LinePic[] = [];
    tag.current = Math.max(tag.current, ...pics.map((p) => p.tag ?? 0));
    for (const f of files) { const p = await readPicture(f); if (p) got.push({ ...p, line: 0, tag: ++tag.current }); }
    if (!got.length) return;
    let at = { text: textRef.current, caret: el?.selectionStart ?? textRef.current.length };
    for (const p of got) at = insertAt(at.text, at.caret, picToken(p.tag!));
    setPics((was) => [...was, ...got]);
    textRef.current = at.text;
    setText(at.text);
    requestAnimationFrame(() => el?.setSelectionRange(at.caret, at.caret));
  };

  /** Every change of the words: a token cut into goes whole, and a picture whose token is gone goes too. */
  const change = (raw: string) => {
    const next = healTokens(textRef.current, raw);
    const left = picTags(next);
    setPics((was) => (was.some((p) => !left.has(p.tag!)) ? was.filter((p) => left.has(p.tag!)) : was));
    textRef.current = next;
    setText(next);
  };

  const drop = (t: number) => { change(removeToken(textRef.current, picToken(t))); };

  const keys = {
    onPaste: (e: React.ClipboardEvent<HTMLInputElement>) => { const f = imagesOf(e.clipboardData?.files); if (f.length) { e.preventDefault(); void add(f, e.currentTarget); } },
    onDragOver: (e: React.DragEvent<HTMLInputElement>) => { if ([...e.dataTransfer.types].includes("Files")) e.preventDefault(); },
    onDrop: (e: React.DragEvent<HTMLInputElement>) => { const f = imagesOf(e.dataTransfer?.files); if (f.length) { e.preventDefault(); e.stopPropagation(); void add(f, e.currentTarget); } },
  };

  /** One press with the words and the pictures in their places (null with no pictures: the words go as before). */
  const press = (words: string, target: string, name: string, note = false): Record<string, unknown> | null => {
    const kept = pics.filter((p) => picTags(words).has(p.tag!));
    if (!kept.length) return null;
    const made = pressFor([{ id: "pane", at: "", text: words, target, targetName: name, edits: [], pics: {}, pictures: kept }], { w: window.innerWidth, h: window.innerHeight, page: window.location.pathname });
    return note ? asNote(made.press) : made.press;
  };

  const clear = () => setPics([]);

  const strip = pics.length ? (
    <span data-manager-say-pics={pics.length} className="flex shrink-0 items-center" style={{ gap: 2, marginLeft: 2 }}>
      {pics.map((p) => (
        <button key={p.tag} type="button" data-manager-say-pic={p.tag} title={`Picture ${p.tag}, where your words say [pic ${p.tag}]. Press to take it out.`} aria-label={`Take out picture ${p.tag}`}
          onClick={(e) => { e.stopPropagation(); drop(p.tag!); }}
          style={{ position: "relative", width: 22, height: 15, padding: 0, borderRadius: 3, border: "1px solid rgba(255,255,255,.4)", background: `#111 url("${picSrc(p)}") center / cover no-repeat`, cursor: "pointer" }}>
          <span style={{ position: "absolute", right: 1, bottom: 0, fontSize: 8, fontWeight: 900, color: "#fff", textShadow: "0 0 2px #000" }}>{p.tag}</span>
        </button>
      ))}
    </span>
  ) : null;

  return { pics, keys, change, press, clear, strip };
}
