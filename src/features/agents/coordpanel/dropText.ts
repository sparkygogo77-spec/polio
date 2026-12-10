/**
 * 📝 NOTES: the pure part of a dropped folder (no DOM types needed beyond `Blob`-like `text()`), so tests run it in Node.
 */
export const DROP_LIMITS = { files: 300, perFile: 60_000, total: 400_000 } as const;

export interface Dropped { path: string; text: string | null; size: number; image?: boolean }

const TEXT_EXT = /\.(txt|md|markdown|json|jsonc|ya?ml|toml|ini|cfg|conf|csv|tsv|log|xml|html?|css|scss|less|js|mjs|cjs|jsx|ts|tsx|py|rb|go|rs|java|kt|kts|c|h|cpp|hpp|cs|swift|php|sh|bash|ps1|bat|cmd|sql|gradle|properties|lua|mcmeta|glsl|frag|vert|env\.example|gitignore|svg)$/i;

/** Whether a file is read as text: a text type, or a name that is plainly text. */
export const isTextName = (name: string, type = "") => type.startsWith("text/") || /json|xml|javascript|typescript|yaml|toml/.test(type) || TEXT_EXT.test(name) || !/\.[^./\\]+$/.test(name);

export async function textFileOf(path: string, f: { name: string; type: string; size: number; text: () => Promise<string> }): Promise<Dropped> {
  if ((f.type || "").startsWith("image/")) return { path, text: null, size: f.size, image: true };
  if (!isTextName(f.name, f.type) || f.size > DROP_LIMITS.perFile * 4) return { path, text: null, size: f.size };
  try {
    const t = await f.text();
    /* A NUL in the first part means it is not text after all. */
    if (/\u0000/.test(t.slice(0, 2000))) return { path, text: null, size: f.size };
    return { path, text: t.length > DROP_LIMITS.perFile ? `${t.slice(0, DROP_LIMITS.perFile)}\n… (cut at ${DROP_LIMITS.perFile} characters of ${t.length})` : t, size: f.size };
  } catch { return { path, text: null, size: f.size }; }
}

/** What the chat reads for the chip: the name, then each file under its path; past the total, the rest are only named. */
export function joinDropped(name: string, files: readonly Dropped[]): string {
  let used = 0;
  const parts: string[] = [];
  const named: string[] = [];
  for (const f of files) {
    if (f.text === null) { named.push(`${f.path} (${f.size} bytes, not text)`); continue; }
    if (used + f.text.length > DROP_LIMITS.total) { named.push(`${f.path} (left out: over ${DROP_LIMITS.total} characters in all)`); continue; }
    used += f.text.length;
    parts.push(`--- ${f.path} ---\n${f.text}`);
  }
  return [`${name} (${files.length} ${files.length === 1 ? "file" : "files"})`, ...parts, ...(named.length ? [`Also in it: ${named.join("; ")}`] : [])].join("\n");
}
