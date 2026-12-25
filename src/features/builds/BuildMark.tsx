"use client";
/**
 * Which build this is, where a person looks.
 *
 * `/api/version` could say when the build was made and nothing in the app
 * asked it; `version` in site.config had no reader; the only visible "v0.N"
 * was the ordinal of a pass on the Updates panel, not a version (inventory
 * B14). This is the one mark: the site's version and how old the build is.
 * Asked once per page load and shared, because it does not change until the
 * next deployment.
 *
 * IT USED TO NAME THE COMMIT AND THE BRANCH, and read "v0.1.0 · no commit
 * named · built 3 min ago" when it could not. That is the making talking on
 * the website, which the rule in `aboutTheSite.ts` does not allow: the
 * website in its entirety never mentions him, me, the chats, the models, or
 * how the work is made. The fact is not lost, only taken off the screen —
 * `/api/version` still answers with the commit and the branch for anything
 * that needs to know which build is live.
 */
import * as React from "react";
import { useVersion } from "@/features/version/VersionMark";

interface Version {
  commit: string | null;
  short: string | null;
  branch: string | null;
  builtAt: string | null;
}

const ASK_MS = 10_000;
let asked: Promise<Version | null> | null = null;
/** Only a good answer is kept: after a failed one, the next to ask asks again. */
function version(): Promise<Version | null> {
  asked ??= ask().then((v) => { if (!v) asked = null; return v; });
  return asked;
}
async function ask(): Promise<Version | null> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), ASK_MS);
  try {
    const r = await fetch("/api/version", { cache: "no-store", signal: stop.signal });
    return r.ok ? ((await r.json()) as Version) : null;
  } catch { return null; } finally { clearTimeout(timer); }
}

/** How long ago, in the fewest words: "just now", "4 min ago", "3 h ago", "2 d ago". */
export function ageOf(iso: string | null, now = Date.now()): string {
  const t = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(t)) return "built at an unknown time";
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return "built just now";
  if (s < 3600) return `built ${Math.round(s / 60)} min ago`;
  if (s < 86400) return `built ${Math.round(s / 3600)} h ago`;
  return `built ${Math.round(s / 86400)} d ago`;
}

export function BuildMark({ className, style }: { className?: string; style?: React.CSSProperties }) {
  const number = useVersion();
  const [v, setV] = React.useState<Version | null | undefined>(undefined);
  React.useEffect(() => { let live = true; void version().then((r) => { if (live) setV(r); }); return () => { live = false; }; }, []);
  const words = [
    `v${number}`,
    v === undefined ? "asking which build" : ageOf(v?.builtAt ?? null),
  ].filter(Boolean).join(" · ");
  return (
    <span data-build-mark="" title={v?.builtAt ?? undefined} className={className} style={style}>
      {words}
    </span>
  );
}
