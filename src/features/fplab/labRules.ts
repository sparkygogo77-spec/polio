/** 🔦 C117: which clip and take `/fplab?clip=…&take=…` opens. Unknown or missing words open the first, never nothing. */
export type LabClip = { id: string; takes: readonly { id: string }[] };
export function labFrom(search: string, clips: readonly LabClip[]): { clip: string; take: string } {
  const q = new URLSearchParams(search), take = q.get("take");
  const c = clips.find((k) => k.id === q.get("clip")) ?? clips[0]!;
  return { clip: c.id, take: (c.takes.find((t) => t.id === take) ?? c.takes[0]!).id };
}
/** Where Back goes when this page was opened on its own (a new tab, a pasted address): there is no page before it. */
export const backHome = (historyLength: number) => historyLength < 2;
