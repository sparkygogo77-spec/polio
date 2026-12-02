/**
 * 💬 QHUB6: the open questions as the question row shows them (one chip per asking chat), the question shown last (the
 * row and the bar take its chat's colour, and it stays while that question's model take is in the model view), and a
 * press asking the panel to show another chat's question. The panel (AgentsManager) writes `chips` and `on` and
 * answers `want`; the row sits in the model view's bar and the big question view's strip.
 */
import { create } from "zustand";
import type { AskChip, ChatRounds } from "./askRow";

/** The shown question's model takes and what each does differently, so the model view says it while J goes through them. */
export type AskTake = { model: string; key: string; label: string; says: string[] };
/** ❓ QFIX2 item 7: `box`, a press asking the panel to open a round's question box; `boxSaid`, why it could not. */
type Asks = { chips: AskChip[]; on: string | null; want: { id: string; n: number } | null; takes: AskTake[]; box: { id: string; n: number } | null; boxSaid: string };
export const useAsks = create<Asks>(() => ({ chips: [], on: null, want: null, takes: [], box: null, boxSaid: "" }));
export const openAskBox = (id: string) => useAsks.setState((s) => ({ box: { id, n: (s.box?.n ?? 0) + 1 } }));
const same = (a: AskChip[], b: AskChip[]) => a.length === b.length && a.every((x, i) => x.chat === b[i]!.chat && x.tone === b[i]!.tone && x.icon === b[i]!.icon && x.ids.join() === b[i]!.ids.join());
export const setAskChips = (chips: AskChip[]) => { if (!same(useAsks.getState().chips, chips)) useAsks.setState({ chips }); };
export const setAskOn = (on: string | null) => { if (useAsks.getState().on !== on) useAsks.setState({ on }); };
export const wantAsk = (id: string) => useAsks.setState((s) => ({ want: { id, n: (s.want?.n ?? 0) + 1 } }));
export const setAskTakes = (takes: AskTake[]) => { if (JSON.stringify(useAsks.getState().takes) !== JSON.stringify(takes)) useAsks.setState({ takes }); };
/** Files by round: every picture round's takes, by chat, newest round first (the panel writes it from the feed). */
export const useRoundFiles = create<{ groups: ChatRounds[] }>(() => ({ groups: [] }));
export const setRoundFiles = (groups: ChatRounds[]) => { if (JSON.stringify(useRoundFiles.getState().groups) !== JSON.stringify(groups)) useRoundFiles.setState({ groups }); };
/** QHUB6 Part 5: the panel's way to answer a question or note a round by id (the model view's Tweak uses it). */
export const useAskAnswer = create<{ answer: ((id: string, text: string) => Promise<string>) | null }>(() => ({ answer: null }));
