/**
 * 🧪 MODELPIPE (J, 4 Dec 2026: "the model in the sandbox linking to its research page that determined its looks …
 * movement and habits"): model id → report ids. A creature's id is its folder under creatures/ (as species.ts has it);
 * a model started from the sandbox has its own `new-…` id and its report is `model-<id>`. Import-free: Node runs it.
 */
export type Report = { id: string; label: string };

export const LINKS: Record<string, Report[]> = {
  spider: [{ id: "spider-gait", label: "Research" }, { id: "mc-spider", label: "In the game" }],
};

/** The model id of a file's address, or null when it is not a creature's. */
export function modelIdOf(url: string): string | null {
  let s = url;
  try { s = decodeURIComponent(url); } catch { /* a stray % stays as it is */ }
  const m = /(?:^|[/=])creatures\/([^/?&#]+)\//.exec(s);
  return m ? m[1]!.toLowerCase().replace(/[^a-z0-9]/g, "") : null;
}

export const reportsOf = (url: string): Report[] => LINKS[modelIdOf(url) ?? ""] ?? [];

/* ---------------- a new model from the sandbox ---------------- */

export type NewModel = { id: string; words: string; realism: boolean; at: string; w: number; h: number; round2At?: string };

export function newModelId(words: string, now: Date): string {
  const slug = words.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32).replace(/-+$/, "") || "model";
  return `new-${slug}-${now.toISOString().slice(5, 19).replace(/\D/g, "")}`;
}

export const reportIdOf = (id: string): string => `model-${id}`;

/** How big a drawn box is in blocks, at `depth` blocks from the eye, in a view `vw`×`vh` px with vertical `fov`. */
export function sizeInBlocks(box: { w: number; h: number }, view: { w: number; h: number }, fov: number, depth: number): { w: number; h: number } {
  const perPx = (2 * depth * Math.tan((fov * Math.PI) / 360)) / view.h;
  const r = (v: number) => Math.round(v * 10) / 10;
  return { w: r(box.w * perPx), h: r(box.h * perPx) };
}

export const askText = (m: NewModel): string =>
  `NEW MODEL ${m.id}\nWords: ${m.words}\nRealism: ${m.realism ? "yes" : "no"}\nDrawn size: ${m.w} blocks wide, ${m.h} tall`;

/** The research round's press (a note, so the Helper needs no update), as `research-ask` is. */
export const roundPress = (m: NewModel, round: 1 | 2) => ({
  kind: "note",
  target: "model-round",
  text: `${askText(m)}\nRound: ${round}\nReport id: ${reportIdOf(m.id)}\nHow: handovers/open/model-round-template.md`,
});

/* ---------------- round states, read from the report ---------------- */

export type State = "waiting" | "researching" | "done";
type Doc = { status: "working" | "done"; sections: { id: string; status: string; claims: { text: string }[] }[] } | null;

const section = (doc: Doc, id: string) => doc?.sections.find((s) => s.id === id);

/** Round 1 is done once its queue is written and closed; round 2 deepens the same report in a `round2` section. */
export function rounds(doc: Doc, round2At?: string): { one: State; two: State | null; queue: string[]; extras: string[] } {
  const two = section(doc, "round2");
  const queue = section(doc, "queue");
  const one: State = !doc ? "waiting" : queue?.status === "done" && (doc.status === "done" || !!two) ? "done" : "researching";
  return {
    one,
    two: two ? (two.status === "done" && doc!.status === "done" ? "done" : "researching") : round2At ? "waiting" : null,
    queue: queue?.claims.map((c) => c.text) ?? [],
    extras: section(doc, "extras")?.claims.map((c) => c.text) ?? [],
  };
}
