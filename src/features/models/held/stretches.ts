/** The three sizes the Design sliders keep for a part (the note's field, the side it stretches), and putting them back on a gun drawn fresh. */
export const STRETCHES = [["Stretch", "length"], ["Thick", "thickness"], ["Tall", "height"]] as const;
export type StretchSide = (typeof STRETCHES)[number][1];

/** Lays the saved sizes back on `parts`. `all`: a part with none saved goes back to 100% too. */
export function putBackSizes(parts: readonly string[], saved: (part: string, field: string) => string | undefined, stretch: (part: string, percent: number, side: StretchSide) => void, all = false): void {
  for (const p of parts) for (const [field, side] of STRETCHES) {
    const v = saved(p, field) ?? (all ? "100" : "");
    if (v) stretch(p, parseInt(v, 10), side);
  }
}
