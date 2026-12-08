import * as React from "react";
import { insertAt, picToken, removeToken } from "@/features/agents/panel/inlineTokens";
import { readPicture } from "@/features/agents/park/park";
import { PictureRow, picturesField } from "@/features/agents/park/promptPictures";
import type { Correction } from "./correction";
import type { Mark3d } from "./session";

/** The most pictures one mark carries. */
export const MARK_PICS_MAX = 4;

/**
 * 🖼 PROMPTPICS3 (J, 7 Dec: "images that i paste … should be possible for all types of purposes in every prompt box"):
 * a picture pasted or dropped on a mark's own words (the slim bar's box or its line in the list) goes in at the caret
 * as `[pic N]` and is kept on that mark, with its words, so a reload lays it back. It shows as the same small preview
 * the terminal line uses, bigger on hover, with a cross. The send carries it with its mark.
 */
export function markPictures(session: Mark3d, c: Correction | undefined): { field: Partial<ReturnType<typeof picturesField>>; row: React.ReactNode } {
  if (!c) return { field: {}, row: null };
  const n = c.n;
  const field = picturesField(async (files, el) => {
    const now = session.get(n);
    if (!now) return;
    const have = now.pics ?? [];
    let tag = Math.max(0, ...have.map((p) => p.tag));
    const got: NonNullable<Correction["pics"]> = [];
    for (const f of files) {
      if (!f.type.startsWith("image/")) continue;
      if (have.length + got.length >= MARK_PICS_MAX) break;
      const p = await readPicture(f);
      if (p) got.push({ tag: ++tag, mime: p.mime, data: p.data });
    }
    if (!got.length) return;
    const fresh = session.get(n) ?? now;
    let at = { text: fresh.words, caret: typeof el?.selectionStart === "number" ? el.selectionStart : fresh.words.length };
    for (const p of got) at = insertAt(at.text, at.caret, picToken(p.tag));
    session.addPics(n, got);
    session.setWords(n, at.text);
  });
  const row = c.pics?.length ? (
    <PictureRow pics={c.pics} attrs={{ "data-mark3d-pics": String(n) }} onDrop={(tag) => {
      const w = session.get(n)?.words ?? "";
      session.dropPic(n, tag);
      session.setWords(n, removeToken(w, picToken(tag)));
    }} />
  ) : null;
  return { field, row };
}
