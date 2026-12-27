/** Numbers the way a meter shows them: 0.003 A reads "3.00 mA". Pure, no imports. */
const PREFIXES: readonly [number, string][] = [
  [1e9, "G"], [1e6, "M"], [1e3, "k"], [1, ""], [1e-3, "m"], [1e-6, "µ"], [1e-9, "n"], [1e-12, "p"], [1e-15, "f"],
];

export function formatSI(value: number, unit: string, digits = 3): string {
  if (!Number.isFinite(value)) return `– ${unit}`;
  const size = Math.abs(value);
  if (size < 1e-15) return `${(0).toFixed(Math.max(0, digits - 1))} ${unit}`;
  /* Rounded first, so 999.96 mA reads 1.00 A and never 1000 mA. */
  const rounded = Number(size.toPrecision(digits));
  const [scale, prefix] = PREFIXES.find(([s]) => rounded >= s) ?? PREFIXES[PREFIXES.length - 1]!;
  const shown = rounded / scale;
  const whole = shown >= 100 ? 3 : shown >= 10 ? 2 : 1;
  return `${value < 0 ? "−" : ""}${shown.toFixed(Math.max(0, digits - whole))} ${prefix}${unit}`;
}

/** "2.5 million times", for how far a clock is slowed. */
export function formatTimes(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "–";
  if (n >= 1e9) return `${(n / 1e9).toPrecision(2)} billion times`;
  if (n >= 1e6) return `${(n / 1e6).toPrecision(2)} million times`;
  if (n >= 1e3) return `${Math.round(n / 1e3)} thousand times`;
  return `${Number(n.toPrecision(2))} times`;
}
