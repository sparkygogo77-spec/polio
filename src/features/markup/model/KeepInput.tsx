"use client";
/**
 * 🖍 MARKNOTES (J: nothing typed is lost): a note's box that owns its text. React's own controlled input puts back the
 * last drawn words when something redraws between a key and its change, and the sandbox redraws all the time: typed fast,
 * "finer" came out "ier". Here the words are written into the box only when the note itself changed somewhere else
 * (another box of the same note, a send, an undo) or the box turns to another note.
 */
import * as React from "react";

type Props = Omit<React.ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "ref"> & {
  /** Which note the box is on. */
  who: string | number;
  /** The note's words as they are now. */
  read: () => string;
  take: (words: string) => void;
  box?: React.RefObject<HTMLInputElement | null>;
};
export function KeepInput({ who, read, take, box, ...rest }: Props) {
  const own = React.useRef<HTMLInputElement>(null);
  const el = box ?? own;
  const was = React.useRef<{ who: string | number; words: string } | null>(null);
  React.useLayoutEffect(() => {
    const now = read();
    if (was.current && was.current.who === who && was.current.words === now) return;
    was.current = { who, words: now };
    if (el.current && el.current.value !== now) el.current.value = now;
  });
  return <input {...rest} ref={el} defaultValue="" onInput={(e) => { const v = e.currentTarget.value; was.current = { who, words: v }; take(v); }} />;
}
