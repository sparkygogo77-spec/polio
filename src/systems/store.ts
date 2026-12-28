"use client";
import { create } from "zustand";
import { SYSTEMS_CATALOG } from "./registry";

const STORAGE_KEY = "polio.systems.host.v1";

export interface SystemsHostState {
  enabledIds: string[];
  remoteUrls: Record<string, string>;
  hydrated: boolean;
  hydrate: () => void;
  setEnabled: (id: string, enabled: boolean) => void;
  toggleEnabled: (id: string) => void;
  setRemoteUrl: (id: string, url: string) => void;
  resetDefaults: () => void;
}

const DEFAULT_ENABLED = SYSTEMS_CATALOG.filter((s) => s.defaultEnabled).map((s) => s.id);

/** A floating view must obey the same shelf switch as a routed view. */
export function watchFloatingSystem(id: string, onUnload: () => void) {
  useSystemsHost.getState().hydrate();
  const enabled = () => useSystemsHost.getState().enabledIds.includes(id);
  if (!enabled()) {
    onUnload();
    return;
  }
  return useSystemsHost.subscribe(() => {
    if (!enabled()) onUnload();
  });
}

function persist(enabledIds: string[], remoteUrls: Record<string, string>) {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ enabledIds, remoteUrls }));
  } catch {
    /* private window */
  }
}

export function sanitizeExternalUrl(raw: string): string {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (!trimmed) return "";
  try {
    const u = new URL(trimmed);
    const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    const isLoopback = host === "127.0.0.1" || host === "localhost" || host === "::1";
    if ((u.protocol === "http:" || u.protocol === "https:") && isLoopback) return u.toString();
  } catch {
    return "";
  }
  return "";
}

export const useSystemsHost = create<SystemsHostState>((set, get) => ({
  enabledIds: [...DEFAULT_ENABLED],
  remoteUrls: {},
  hydrated: false,
  hydrate: () => {
    if (get().hydrated) return;
    try {
      const raw = typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
      if (raw) {
        const parsed = JSON.parse(raw) as { enabledIds?: unknown; remoteUrls?: unknown };
        const validIds = new Set(SYSTEMS_CATALOG.map((s) => s.id));
        const enabledIds = Array.isArray(parsed.enabledIds)
          ? [...new Set(parsed.enabledIds.filter((x): x is string => typeof x === "string" && validIds.has(x)))]
          : [...DEFAULT_ENABLED];
        const remoteUrls: Record<string, string> = {};
        if (parsed.remoteUrls && typeof parsed.remoteUrls === "object") {
          for (const [k, v] of Object.entries(parsed.remoteUrls as Record<string, unknown>)) {
            if (validIds.has(k) && typeof v === "string") {
              const clean = sanitizeExternalUrl(v);
              if (clean) remoteUrls[k] = clean;
            }
          }
        }
        set({ enabledIds, remoteUrls, hydrated: true });
        return;
      }
    } catch {
      /* ignore corrupted storage */
    }
    set({ hydrated: true });
  },
  setEnabled: (id, enabled) => {
    const cur = get().enabledIds;
    const next = enabled ? (cur.includes(id) ? cur : [...cur, id]) : cur.filter((x) => x !== id);
    set({ enabledIds: next });
    persist(next, get().remoteUrls);
  },
  toggleEnabled: (id) => {
    const cur = get().enabledIds;
    get().setEnabled(id, !cur.includes(id));
  },
  setRemoteUrl: (id, url) => {
    const clean = sanitizeExternalUrl(url);
    const next = { ...get().remoteUrls };
    if (clean) next[id] = clean;
    else delete next[id];
    set({ remoteUrls: next });
    persist(get().enabledIds, next);
  },
  resetDefaults: () => {
    set({ enabledIds: [...DEFAULT_ENABLED], remoteUrls: {} });
    persist([...DEFAULT_ENABLED], {});
  },
}));
