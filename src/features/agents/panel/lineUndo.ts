/**
 * 📄 DOCOPEN (J, 12 Dec 2026, of the prompt box: "i cant undo yet"): the box writes its own words (chips, letters, a note
 * brought back), which empties the browser's undo, so it keeps its own. A run of typing is one step; a paste, a chip, a
 * deletion of more than a letter or a send is a step of its own. Pictures come back with the words that held them.
 *
 * Import-free, so node runs it in tests/docopen.mjs.
 */
export interface LineState<P> { text: string; pics: readonly P[] }
const RUN_MS = 900, KEEP = 200;

export class LineHistory<P extends { tag?: number }> {
  private past: LineState<P>[] = [];
  private future: LineState<P>[] = [];
  private lastAt = 0;
  private run = 0;
  private now: LineState<P>;
  constructor(now: LineState<P>) { this.now = now; }

  private same(a: LineState<P>, b: LineState<P>) { return a.text === b.text && a.pics.length === b.pics.length && a.pics.every((p, i) => p.tag === b.pics[i]!.tag); }

  /** The box as it was found (a kept draft): nothing to undo. */
  start(state: LineState<P>) { this.now = state; this.past = []; this.future = []; this.run = 0; }

  saw(next: LineState<P>, at: number) {
    if (this.same(this.now, next)) { this.now = next; return; }
    const by = next.text.length - this.now.text.length;
    const way = Math.abs(by) === 1 && next.pics.length === this.now.pics.length ? by : 0;
    if (!way || way !== this.run || at - this.lastAt > RUN_MS) { this.past.push(this.now); if (this.past.length > KEEP) this.past.shift(); }
    this.now = next; this.future = []; this.run = way; this.lastAt = at;
  }
  undo(): LineState<P> | null { return this.step(this.past, this.future); }
  redo(): LineState<P> | null { return this.step(this.future, this.past); }
  private step(from: LineState<P>[], to: LineState<P>[]) {
    const s = from.pop();
    if (!s) return null;
    to.push(this.now); this.now = s; this.run = 0;
    return s;
  }
}

/** Where the caret goes: the end of what came back or went. */
export function caretAfter(before: string, next: string): number {
  let tail = 0;
  while (tail < Math.min(before.length, next.length) && before[before.length - 1 - tail] === next[next.length - 1 - tail]) tail++;
  return next.length - tail;
}
