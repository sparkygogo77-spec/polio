/**
 * What a route may trust about a body and about who sent it, before it acts.
 *
 * `null`, a list, a number or a string is valid JSON, and a route that read
 * a field off one fell over with a bare 500. `readObject` hands back an
 * object or null, and each route answers null in its own words with a 400.
 *
 * `foreignPost` is for a route that acts on the machine it runs on (writes
 * files, starts a program): only the Builder's own page may ask. A browser
 * sends another site's plain form without asking first, but not JSON, so a
 * body that is not JSON is turned away (415), and so is an `Origin` that is
 * not this server's (403).
 *
 * No framework imports. Tested by `tests/osw2-api-guards.mjs`.
 */

/** The value as a plain object, or null for anything else JSON can hold. */
export function asObject<T extends object = Record<string, unknown>>(value: unknown): T | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? (value as T) : null;
}

/** The request's JSON body as an object; null when it is broken JSON or anything but an object. */
export async function readObject<T extends object = Record<string, unknown>>(request: Request): Promise<T | null> {
  try {
    return asObject<T>(await request.json());
  } catch {
    return null;
  }
}

/** Whether the request came from a page of this server: "none" when it names no origin (not a browser's page). */
export function originOf(request: Request): "same" | "other" | "none" {
  const origin = request.headers.get("origin");
  if (!origin) return "none";
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
  try {
    return new URL(origin).host === host ? "same" : "other";
  } catch {
    return "other";
  }
}

/** Why a post that acts on this machine is turned away, or null when it may go on. */
export function foreignPost(request: Request): { status: 415 | 403; says: string } | null {
  if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return { status: 415, says: "send JSON" };
  if (originOf(request) === "other") return { status: 403, says: "only the Builder's own page can ask" };
  return null;
}
