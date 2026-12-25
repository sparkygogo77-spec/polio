"use client";
/**
 * The account key held in this browser, and what the account says.
 *
 * The key is never written down in the clear: it is sealed with this
 * browser's own non-extractable key (`keys/keyring.ts`, the same box the
 * Claude key uses) under `builder.account`. Signing out drops the box; it
 * does not touch the account or anything saved in this browser.
 *
 * **The GitHub key opens it too** (J, 2026-10-21). With no account key held,
 * the GitHub token in Keys is offered instead, and when the server knows it
 * for the owner's (`api/account/core.ts`), this browser is signed in with
 * nothing more to type: put the GitHub key in Keys in any browser and its
 * sites and capture runs come with it. That key stays in Keys, sealed there;
 * nothing here writes it down a second time. Signing out of a GitHub sign-in
 * only stops it being offered in this browser (`builder.account.github`),
 * since the key itself still does capture and publish.
 */
import { create } from "zustand";
import { canWrap, isWrapped, unwrap, wrap } from "@/features/keys/keyring";
import { heldKeys, keysReady } from "@/features/keys/store";
import { AccountError, readRefused, reasonOf, reportSays, syncAll } from "./sync";

export const ACCOUNT_KEY = "builder.account";
/** "off": the GitHub key in Keys is not offered to the account in this browser. */
export const GITHUB_OFF = "builder.account.github";

export interface Who { role: "owner" | "key"; name: string; github?: string; /** For a GitHub sign-in, the private repository the account is kept in. */ saves?: string }
export interface KeyShown { id: string; name: string; createdAt: string }

interface Account {
  ready: boolean;
  key: string | null;
  /** Where the key came from: one typed on the Account page, or the GitHub key in Keys. */
  via: "key" | "github" | null;
  who: Who | null;
  setup: { store: boolean; owner: boolean; github: boolean } | null;
  says: string | null;
  syncing: boolean;
  syncedAt: number | null;
  /** Pictures the account refused and this browser skips: each with the site it is in and the server's reason. */
  skipped: { id: string; site: string; says: string }[];
  keys: KeyShown[] | null;
  /** A key just made: shown once, then gone. */
  made: { name: string; key: string } | null;
  refresh: () => Promise<void>;
  signIn: (key: string) => Promise<boolean>;
  signOut: () => void;
  /** Sign in with the GitHub key in Keys, after a sign-out put it aside. */
  useGithub: () => Promise<boolean>;
  sync: (quiet?: boolean) => Promise<void>;
  loadKeys: () => Promise<void>;
  makeKey: (name: string) => Promise<void>;
  cancelKey: (id: string) => Promise<void>;
  clearMade: () => void;
}

/** The refusals remembered by this browser, or none where storage is not there (a server render). */
function readRefusedSafe() { try { return readRefused(); } catch { return {}; } }

const auth = (key: string) => ({ authorization: `Bearer ${key}` });

/** `fetch` that gives up after `ms`. The answer is read to its end in here, so one that stalls halfway is given up on too. */
async function fetchWithTimeout(input: string, init: RequestInit, ms = 15_000): Promise<Response> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(input, { ...init, signal: ctl.signal });
    return res.body ? new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers }) : res;
  } finally {
    clearTimeout(timer);
  }
}

/** Goes up with every refresh, sign-in and sign-out: a refresh whose number has passed writes nothing. */
let refreshSeq = 0;
let latestRefresh: { seq: number; run: Promise<void> } | null = null;

/** Keys being made or cancelled right now: asking for the same one again waits for the first answer. */
const inFlight = new Map<string, Promise<void>>();
function once(what: string, run: () => Promise<void>): Promise<void> {
  const already = inFlight.get(what);
  if (already) return already;
  const p = run().finally(() => { inFlight.delete(what); });
  inFlight.set(what, p);
  return p;
}

async function status(key: string | null): Promise<{ ok: boolean; store: boolean; owner: boolean; github: boolean; who: Who | null; says?: string; todo?: string }> {
  const res = await fetchWithTimeout("/api/account/status", { headers: key ? auth(key) : {}, cache: "no-store" });
  const b = (await res.json().catch(() => ({}))) as { ok?: boolean; store?: boolean; owner?: boolean; github?: boolean; who?: Who | null; says?: string; todo?: string };
  return { ok: res.ok && !!b.ok, store: !!b.store, owner: !!b.owner, github: !!b.github, who: b.who ?? null, says: b.says ? reasonOf(b, res.status) : undefined };
}

const githubOff = (): boolean => { try { return localStorage.getItem(GITHUB_OFF) === "off"; } catch { return false; } };

/** The GitHub key in Keys, unless this browser signed out of it. */
export async function githubKey(): Promise<string | null> {
  if (githubOff()) return null;
  await keysReady().catch(() => undefined);
  return heldKeys(["GITHUB_TOKEN"]).GITHUB_TOKEN?.trim() || null;
}

async function readHeld(): Promise<string | null> {
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY);
    if (!raw) return null;
    const box = JSON.parse(raw);
    return isWrapped(box) ? await unwrap<string>(box) : null;
  } catch { return null; }
}

export const useAccount = create<Account>()((set, get) => ({
  ready: false,
  key: null,
  via: null,
  who: null,
  setup: null,
  says: null,
  syncing: false,
  syncedAt: null,
  skipped: Object.entries(readRefusedSafe()).map(([id, r]) => ({ id, site: r.site, says: r.says })),
  keys: null,
  made: null,

  refresh: () => {
    const seq = ++refreshSeq;
    const run = (async () => {
      /* A typed key wins; with none, the GitHub key in Keys. A GitHub key is read fresh each time, so a new one in Keys is the one used. */
      const typed = get().via === "key" ? get().key : await readHeld();
      const github = typed ? null : await githubKey();
      const key = typed ?? github;
      const via = typed ? "key" : github ? "github" : null;
      const s = await status(key).catch(() => null);
      /* Overtaken by a sign-in, a sign-out or a newer refresh: that one's answer stands, and a caller waiting here waits for it. */
      if (seq !== refreshSeq) { if (latestRefresh?.seq !== seq) await latestRefresh?.run; return; }
      if (!s) { set({ ready: true, says: "Could not reach the server to check the account." }); return; }
      set({
        ready: true,
        setup: { store: s.store, owner: s.owner, github: s.github },
        key: s.who ? key : null,
        via: s.who ? via : null,
        who: s.who,
        says: key && !s.who ? (s.says ?? (via === "github" ? "The GitHub key in Keys does not open the account." : "The key held here no longer opens the account.")) : get().says,
      });
    })();
    latestRefresh = { seq, run };
    return run;
  },

  signIn: async (raw) => {
    const key = raw.trim();
    if (!key) return false;
    const s = await status(key).catch(() => null);
    if (!s?.who) { set({ says: s?.says ?? "Could not reach the server." }); return false; }
    if (canWrap()) {
      try { localStorage.setItem(ACCOUNT_KEY, JSON.stringify(await wrap(key))); } catch { /* held for this visit only */ }
    }
    refreshSeq++;
    set({ ready: true, key, via: "key", who: s.who, setup: { store: s.store, owner: s.owner, github: s.github }, says: `Signed in${s.who.role === "owner" ? " with the owner key" : ` as ${s.who.name}`}. Copying this browser's work into the account…` });
    /* The first sign-in copies everything here into the account: nothing is erased, anywhere. */
    void get().sync();
    if (s.who.role === "owner") void get().loadKeys();
    return true;
  },

  signOut: () => {
    const github = get().via === "github";
    try {
      localStorage.removeItem(ACCOUNT_KEY);
      if (github) localStorage.setItem(GITHUB_OFF, "off");
    } catch { /* nothing held */ }
    refreshSeq++;
    set({
      ready: true,
      key: null,
      via: null,
      who: null,
      keys: null,
      made: null,
      says: github
        ? "Signed out in this browser. Your GitHub key stays in Keys for capture and publish; Use my GitHub key signs in again. Everything saved here and in the account is as it was."
        : "Signed out in this browser. Everything saved here and in the account is as it was.",
    });
  },

  useGithub: async () => {
    try { localStorage.removeItem(GITHUB_OFF); } catch { /* not set */ }
    if (!(await githubKey())) { set({ says: "There is no GitHub key in Keys yet. Put one in and this browser signs in by itself." }); return false; }
    refreshSeq++;
    set({ key: null, via: null });
    await get().refresh();
    if (!get().who || get().via !== "github") return false;
    set({ says: `Signed in with your GitHub key as ${get().who!.name}. Bringing in your saved sites and capture runs…` });
    void get().sync();
    return true;
  },

  sync: async (quiet = false) => {
    const key = get().key;
    if (!key || get().syncing) return;
    if (!get().setup?.store) { if (!quiet) set({ says: "The server has no store for saved work yet." }); return; }
    set({ syncing: true });
    try {
      /* The automatic minute leaves a refused picture alone; pressing the button tries it again. */
      const r = await syncAll(key, { retryRefused: !quiet });
      const skipped = Object.entries(readRefused()).map(([id, k]) => ({ id, site: k.site, says: k.says }));
      set({ syncedAt: Date.now(), skipped, ...(quiet && !r.up && !r.down && !r.updated && !r.both && !r.failed.length && !r.skipped.length ? {} : { says: reportSays(r) }) });
    } catch (err) {
      /* A GitHub key that stopped working is put right in Keys, so it is not set aside here: the next one there is tried by itself. */
      if (err instanceof AccountError && err.code === "unknown-key") { if (get().via === "github") set({ key: null, via: null, who: null }); else get().signOut(); }
      set({ says: err instanceof Error ? err.message : "The sync did not finish." });
    } finally {
      set({ syncing: false });
    }
  },

  /* In these three, an answer that arrives after the key here changed belongs to the old sign-in, and is dropped. */
  loadKeys: async () => {
    const key = get().key;
    if (!key) return;
    const res = await fetchWithTimeout("/api/account/keys", { headers: auth(key), cache: "no-store" }).catch(() => null);
    const b = (await res?.json().catch(() => ({}))) as { keys?: KeyShown[]; says?: string; todo?: string } | undefined;
    if (get().key !== key) return;
    if (res?.ok && b?.keys) set({ keys: b.keys });
    else set({ says: b?.says ? reasonOf(b, res?.status ?? 0) : "Could not read the keys." });
  },

  makeKey: async (name) => {
    const key = get().key;
    if (!key) return;
    return once(`make:${key}:${name}`, async () => {
      const res = await fetchWithTimeout("/api/account/keys", { method: "POST", headers: { ...auth(key), "content-type": "application/json" }, body: JSON.stringify({ name }) }).catch(() => null);
      const b = (await res?.json().catch(() => ({}))) as { key?: string; record?: KeyShown; says?: string; todo?: string } | undefined;
      if (get().key !== key) return;
      if (res?.ok && b?.key && b.record) {
        set((s) => ({ made: { name: b.record!.name, key: b.key! }, keys: [...(s.keys ?? []), b.record!], says: null }));
      } else if (!res) set({ says: "The server did not answer, so the key may or may not have been made. Reload this page to see the list before trying again." });
      else set({ says: b?.says ? reasonOf(b, res.status) : "The key was not made." });
    });
  },

  cancelKey: async (id) => {
    const key = get().key;
    if (!key) return;
    return once(`cancel:${key}:${id}`, async () => {
      const res = await fetchWithTimeout(`/api/account/keys?id=${encodeURIComponent(id)}`, { method: "DELETE", headers: auth(key) }).catch(() => null);
      const b = (await res?.json().catch(() => ({}))) as { says?: string; todo?: string } | undefined;
      if (get().key !== key) return;
      if (res?.ok) set((s) => ({ keys: (s.keys ?? []).filter((k) => k.id !== id), says: "Cancelled. That key stops working now." }));
      else if (!res) set({ says: "The server did not answer, so that key may still work. Try again." });
      else set({ says: b?.says ? reasonOf(b, res.status) : "The key was not cancelled." });
    });
  },

  clearMade: () => set({ made: null }),
}));
