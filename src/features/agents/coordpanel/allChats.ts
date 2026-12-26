/**
 * 🧭 FABLEPANEL (J, 16 Dec 2026: "I should be able to send messsages to each chat actually, give me the aio coordinator panel
 * … my notes will go and be folded all into one collapsible round in the same spot that i can jump to with a button in the
 * corner … while my new ones are up for me to read"), the pure half (tests read it with no page):
 *   · chatsToWrite: every chat the coordinator chat can write to, the coordinator first, then its chats, once each;
 *   · foldNotes: J's sent notes split into the ones the coordinator has taken (folded into one round) and the new ones (up).
 */
import { exactDesktopTitle } from "../desktopTitle.ts";

export interface ToChat { id: string; code: string; desktopTitle?: string; name?: string; emoji: string; state: string; coordinator: boolean; colour?: string }

type WriteRow = { id: string; code?: string; name?: string; desktopTitle?: string; deskTitle?: string; appTitle?: string; namedAt?: string; emoji?: string; colour?: string; state?: string; helper?: boolean; hidden?: boolean; archived?: boolean; kind?: string };
type FeedLike = { coordinators: (WriteRow & { label?: string; retired?: boolean; chats: WriteRow[] })[] };

/** A real chat id: a desktop chat (`local_…`) or a cloud one; never a row still waiting to start. */
const real = (id: string) => !!id && !id.startsWith("pending");

export function chatsToWrite(feed: FeedLike | null, coordId?: string): ToChat[] {
  if (!feed) return [];
  const coords = feed.coordinators.filter((c) => !c.retired && real(c.id));
  // A single historical container can hold several active coordinators as chat rows.
  // The first chip must be the actual destination of an unqualified send.
  const nested = coordId && coords.flatMap((c) => c.chats).find((x) => x.id === coordId && real(x.id) && !x.hidden && !x.archived && !x.helper && x.state !== "done");
  const mine = coordId && !nested ? coords.filter((c) => c.id === coordId) : coords;
  const out: ToChat[] = [];
  const seen = new Set<string>();
  const addCoordinator = (c: WriteRow & { label?: string }) => {
    if (seen.has(c.id)) return;
    seen.add(c.id);
    const desktopTitle = exactDesktopTitle(c);
    out.push({ id: c.id, code: c.code || c.label || c.name || "Coordinator", ...(desktopTitle ? { desktopTitle } : {}), ...(c.name ? { name: c.name } : {}), emoji: c.emoji || "🧭", state: "coordinator", coordinator: true, colour: c.colour });
  };
  if (nested) addCoordinator(nested);
  for (const c of mine) {
    if (!nested || !c.chats.some((x) => x.kind === "coordinator")) addCoordinator(c);
    for (const x of c.chats) {
      if (!real(x.id) || x.helper || x.hidden || x.archived || seen.has(x.id)) continue;
      if (x.kind === "coordinator") {
        if (x.state !== "done") addCoordinator(x);
        continue;
      }
      seen.add(x.id);
      const desktopTitle = exactDesktopTitle(x);
      out.push({ id: x.id, code: x.code || x.name || x.id.slice(-6), ...(desktopTitle ? { desktopTitle } : {}), ...(x.name ? { name: x.name } : {}), emoji: x.emoji ?? "", state: x.state ?? "", coordinator: false });
    }
  }
  return out;
}

type NoteLike = { id: string; at: string; text: string; to?: { id: string }; led?: unknown[] };

/** Taken: the coordinator made something of it (`led`), or wrote after it was sent (`taken(n)` says so). */
export function foldNotes<N extends NoteLike>(notes: readonly N[], taken: (n: N) => boolean = () => false): { folded: N[]; open: N[] } {
  const folded: N[] = [], open: N[] = [];
  for (const n of notes) ((n.led && n.led.length) || taken(n) ? folded : open).push(n);
  return { folded, open };
}

/** "3 notes folded" / "1 note folded". */
export const foldedWords = (n: number) => `${n} ${n === 1 ? "note" : "notes"} folded`;
