/** 🪟 SANDFACE: how many Builder updates this build holds: one what's-new file each (`version.ts`). */
type Ctx = { keys(): string[] };
export const UPDATES: number = new Set((require as unknown as { context(dir: string, deep: boolean, re: RegExp): Ctx }).context("../../data/whats-new", false, /\.json$/).keys().map((k) => k.replace(/^.*\//, ""))).size;
