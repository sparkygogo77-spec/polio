"use client";
/**
 * 🧭 LIVE-FULL-NAV-AUDIT-C117, bug 1 (/home): a press on a model card always brings up THAT model. A card used to ask for
 * its round to come out in the sandbox and nothing else; a round that is closed (picked, answered, or hidden behind its
 * question) never comes out, so the Builder opened with the last gun still in his hand.
 *
 *  - its round can come out: it does, this model on the anvil, to look at and rate; and if it has not landed in time
 *    (its file is gone, the sandbox has no world), the model opens by itself after all;
 *  - its round is closed, or it is a building: the model opens by itself, in the sandbox in view (or its own void view),
 *    the round that was out is put away, and the model takes the focus, a mob as much as a gun.
 */
import { publish } from "@/core/toasts/store";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { useLive } from "@/features/agents/feed";
import type { DecisionOption, RoundOption } from "@/features/agents/lanes";
import { modelTake } from "@/features/agents/shownOption";
import { askRoundFor, closeRound, useSandRounds } from "@/features/sandrounds/store";

export type Pressed = { round: string; key: string; name: string; option: RoundOption | DecisionOption };
type Take = { name: string; url: string };
type Hook = { selection?: () => { view: string | null; actors: { id: string; url: string }[]; focus: { url: string } | null }; world?: (id: string) => unknown; smart?: (id: string) => { rounds?: { id: string; close: () => void } | null } | null };
const hook = () => (window as unknown as { __floatModels?: Hook }).__floatModels ?? null;

/** How long a round may take to land once the sandbox has its world, and at most in all (a slow PC builds the world first). */
export const LAND_MS = 6_000, LAND_MOST_MS = 30_000;

/**
 * What became of a round asked for: it "landed" (this model's round is out), it is still on its way ("wait"), J asked for
 * something else meanwhile ("dropped"), or it is not coming ("alone": open the model by itself).
 */
export function landing(s: { open: string | null; key: string; want: { at: number } | null }, asked: { round: string; key: string; at: number }, waited: { all: number; ready: number }): "wait" | "landed" | "dropped" | "alone" {
  if (s.want && s.want.at !== asked.at) return "dropped";
  if (!s.want && s.open === asked.round) return "landed";
  if (waited.ready > LAND_MS || waited.all > LAND_MOST_MS) return "alone";
  return "wait";
}

let latest = 0;

/** The model by itself: the round that is out goes back, and this one is in view with the focus on it. */
async function openAlone(t: Take) {
  const { openModel } = await import("@/features/models/float/open");
  const at = hook()?.selection?.().view;
  const rounds = at ? hook()?.smart?.(at)?.rounds : null;
  if (rounds?.id) rounds.close();
  if (useSandRounds.getState().open) closeRound();
  useSandRounds.setState({ want: null });
  openModel({ name: t.name, url: t.url, ext: "glb" });
  /* a mob joining a sandbox leaves the focus on the gun he holds (oneFocus.ts); pressed on Home, it is what he came to see */
  const { actorsOf, focusActor } = await import("@/features/models/float/oneFocus");
  const { sameFile } = await import("@/features/models/spawn");
  const mine = actorsOf().find((a) => sameFile(a.url, t.url));
  if (mine) focusActor(mine.id);
}

/** Is this round one the sandbox can bring out now? (the same list its round bar steps through) */
async function canComeOut(round: string): Promise<boolean> {
  const [{ columnsOf, slidesOf }, feed] = [await import("@/features/agents/manager"), useLive.getState().lanes.feed];
  return !!feed && slidesOf(feed, columnsOf(feed)).some((s) => s.id === round);
}

export async function openHomeModel(m: Pressed): Promise<void> {
  const mine = ++latest;
  let said = "";
  try {
    const t = modelTake(m.option as never, HELPER_ORIGIN);
    if (!t) throw new Error("It has no model file.");
    const { isArchitectural } = await import("@/features/models/float/rateCustomize");
    if (isArchitectural(t.name, t.url) || !hook() || !(await canComeOut(m.round))) { if (mine === latest) await openAlone(t); return; }
    const { openAllTakes } = await import("@/features/agents/RoundSwap");
    if (mine !== latest) return;
    said = openAllTakes([m.option as never]);
    if (!said) { askRoundFor(m.round, m.key); watch(mine, m, t); }
  } catch (e) { said = e instanceof Error && e.message ? e.message : "Reload the page and try again."; }
  /* Home has closed by now, so the reason goes in a toast over the sandbox. */
  if (said) publish({ key: "home:model-open", source: "home", level: "error", title: `${m.name} did not open`, body: said, toast: { durationMs: 10_000 }, action: { label: "Try again", onClick: () => void openHomeModel(m) } });
}

/** Watches a round asked for until it is out; opens the model by itself when it is not coming. */
function watch(mine: number, m: Pressed, t: Take) {
  const at = useSandRounds.getState().want?.at ?? 0, from = Date.now();
  let ready = 0;
  const tick = window.setInterval(() => {
    const view = hook()?.selection?.().view;
    if (!ready && view && hook()?.world?.(view)) ready = Date.now();
    const now = mine !== latest ? "dropped" : landing(useSandRounds.getState(), { round: m.round, key: m.key, at }, { all: Date.now() - from, ready: ready ? Date.now() - ready : 0 });
    if (now === "wait") return;
    window.clearInterval(tick);
    if (now === "alone") void openAlone(t);
  }, 250);
}
