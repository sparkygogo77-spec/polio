/** 🪶 LIGHTMOBS: which address holds a file's light body. No imports, so `tests/lightmobs.mjs` runs it in Node. */
export type LightTable = { folder: string; files: Record<string, string> };
export function lightPath(url: string, t: LightTable): string | null {
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  const light = t.files[(u.searchParams.get("path") ?? "").replace(/\\/g, "/")];
  if (!light) return null;
  u.searchParams.set("path", t.folder + light);
  return u.toString();
}
