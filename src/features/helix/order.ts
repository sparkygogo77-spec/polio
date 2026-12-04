/**
 * 🧬 HELIX: the order of the rungs. Import-free, so `tests/helix-order.mjs`
 * runs it straight in Node.
 */
export type HelixSource = { id: string; title: string; url: string; publisher?: string; date?: string; note?: string };
type Cites = { sources: string[] };
type HelixDoc = {
  sources: HelixSource[];
  sections: { claims: (Cites & { text: string })[] }[];
  events: (Cites & { title: string })[];
};
export type Rung = { source: HelixSource; uses: number; claims: string[] };
export type OrderMode = "support" | "date";
export type Side = "left" | "right";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** A sortable number from whatever a chat wrote ("1999-05-02", "June 1817", "c. 1860s"); null with no year in it. */
export function dateKey(date: string | undefined): number | null {
  const s = (date ?? "").toLowerCase();
  const year = /\b(1[0-9]{3}|20[0-9]{2})/.exec(s)?.[1];
  if (!year) return null;
  const iso = /\d{4}-(\d{2})(?:-(\d{2}))?/.exec(s);
  const month = iso ? Number(iso[1]) : MONTHS.findIndex((m) => new RegExp(`\b${m}`).test(s)) + 1;
  const day = iso ? Number(iso[2] ?? 0) : Number(/\b([0-3]?\d)(?:st|nd|rd|th)?\b/.exec(s)?.[1] ?? 0);
  return Number(year) * 10000 + month * 100 + day;
}

/** Top of the helix first. Support: most claims citing it. Date: oldest, undated last. Ties keep the report's order. */
export function orderSources(doc: HelixDoc, mode: OrderMode): Rung[] {
  const cites = [
    ...doc.sections.flatMap((s) => s.claims.map((c) => ({ text: c.text, sources: c.sources }))),
    ...doc.events.map((e) => ({ text: e.title, sources: e.sources })),
  ];
  const rungs = doc.sources.map((source) => {
    const claims = cites.filter((c) => c.sources.includes(source.id)).map((c) => c.text);
    return { source, uses: claims.length, claims };
  });
  if (mode === "support") return rungs.sort((a, b) => b.uses - a.uses);
  const key = (r: Rung) => dateKey(r.source.date) ?? Number.MAX_SAFE_INTEGER;
  return rungs.sort((a, b) => key(a) - key(b));
}

export function neighbours(rungs: Rung[], id: string): { prev: string | null; next: string | null } {
  const i = rungs.findIndex((r) => r.source.id === id);
  if (i < 0) return { prev: null, next: null };
  return { prev: rungs[i - 1]?.source.id ?? null, next: rungs[i + 1]?.source.id ?? null };
}

/** The half the helix takes: the side of the first click, kept until the split closes. */
export function splitSide(current: Side | null, x: number, width: number): Side {
  return current ?? (x <= width / 2 ? "left" : "right");
}
