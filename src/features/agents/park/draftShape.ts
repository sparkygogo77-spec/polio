/**
 * 🖱 RIGHTCRASH (J, 10 Dec: "right clicking is crashing my terminal and my prompts are leaving"): a kept draft is read
 * back from the browser as whatever was stored. The C-Panel's line reads its draft as words and splits it into lines
 * while it draws; a draft kept as anything else (a number, a list, a record: measured with 42, the page went to Next's
 * black "This page couldn't load", the C-Panel, the board and the line all gone) took the whole Builder down, and
 * every reload took it down again. So a kept draft is given back only when it is the same kind of thing as the box's
 * empty value: words for a words box, a list for a list box (with nothing empty in it). Anything else reads as empty.
 *
 * Import-free, so node runs it in tests/rightcrash.mjs.
 */
export function draftOf<T>(stored: unknown, blank: T): T {
  /* A box whose empty is nothing (a pick that may be words or a level) says no kind: what was kept comes back. */
  if (blank === null || blank === undefined) return (stored === undefined ? blank : stored) as T;
  if (Array.isArray(blank)) return (Array.isArray(stored) ? stored.filter((x) => x !== null && x !== undefined) : blank) as T;
  if (blank !== null && typeof blank === "object") return (stored !== null && typeof stored === "object" && !Array.isArray(stored) ? stored : blank) as T;
  return (typeof stored === typeof blank ? stored : blank) as T;
}
