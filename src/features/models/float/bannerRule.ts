/** 🏷 What the strip over the sandbox says (`FocusBanner.tsx`). A Node test runs it. */
import { plainName } from "../../creatures/scenefile.ts";

/** The round's take while a round is out, else the guest in focus; null when it is the view's own model, whose name stands there already. */
export function bannerName(s: { main: string; guests: readonly { id: string; name: string }[]; actor: string; take: string }): string | null {
  const name = plainName(s.take || (s.guests.find((g) => g.id === s.actor)?.name ?? ""));
  return name && name !== plainName(s.main) ? name : null;
}
