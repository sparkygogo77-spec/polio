/** Shared public fields from the Helper test-server registry. No chat messages or filesystem paths. */
export type Preview = {
  id: string; thread: string; name: string; url: string; update: string; at: string;
  build: string | null; online: boolean | null; embedded: boolean;
};

export function catalog(data: unknown): Preview[] {
  const rows = (data as { items?: unknown[] } | null)?.items;
  if (!Array.isArray(rows)) throw new Error("No test server list");
  const result: Preview[] = [], seen = new Set<string>();
  for (const raw of rows.slice(0, 64)) {
    if (!raw || typeof raw !== "object") continue;
    const { id, thread, name, url, update, at, build, online, embedded } = raw as Record<string, unknown>;
    if (typeof id !== "string" || !/^[a-z0-9-]{1,42}$/.test(id) || seen.has(id) ||
        typeof thread !== "string" || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(thread) ||
        typeof name !== "string" || !name.trim() || typeof update !== "string" ||
        typeof at !== "string" || !Number.isFinite(Date.parse(at)) || typeof url !== "string" ||
        !/^http:\/\/127\.0\.0\.1:\d{4,5}\//.test(url)) continue;
    let u: URL;
    try { u = new URL(url); } catch { continue; }
    if (u.href !== url || u.hostname !== "127.0.0.1" || +u.port < 1024 || u.port === "47821" ||
        u.username || u.password || u.hash || !/^\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]*(?:\.html)?$/.test(u.pathname) ||
        /^(?:\/api|\/admin|\/_next)(?:\/|$)/i.test(u.pathname) ||
        [...u.searchParams].some(([key,value]) => !["seed","sandbox","view","mode"].includes(key) || !/^[\w-]{1,70}$/.test(value))) continue;
    const revision = typeof build === "string" && /^build-[a-zA-Z0-9]{6}$/.test(build) && u.pathname === "/preview" ? build : null;
    seen.add(id);
    result.push({ id, thread, name: name.trim().slice(0,80), url, update: update.slice(0,300), at,
      build: revision, online: typeof online === "boolean" ? online : null, embedded: embedded === true });
  }
  return result.sort((a,b) => Date.parse(b.at) - Date.parse(a.at));
}

export function byChat(list: Preview[]) {
  const groups = new Map<string, Preview[]>();
  for (const p of list) {
    if (!groups.has(p.thread)) groups.set(p.thread, []);
    groups.get(p.thread)!.push(p);
  }
  return [...groups.values()];
}

export function destinations(p: Preview) {
  const u = new URL(p.url);
  if (p.build) return [
    ["Sandbox", p.url], ["Builder", u.origin + "/builder"],
    ["New mob", u.origin + "/preview?view=mob"], ["Singed", u.origin + "/preview?view=singe"],
  ] as const;
  return [[u.pathname.startsWith("/builder") ? "Builder" : "Preview", p.url]] as const;
}
