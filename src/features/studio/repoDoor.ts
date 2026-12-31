"use client";
/**
 * The repo menu's door, apart from the menu: how it is opened, and the one way a call reaches the Builder's own routes.
 * Every page can open the menu, so this is on every page; the menu itself loads the first time it opens (`tests/route-split.mjs`).
 */
import * as React from "react";
import { heldKeys } from "@/features/keys/store";

/** The token rides with the call, out of the Keys panel, in his browser. */
export const token = (): Record<string, string> => {
  const t = heldKeys(["GITHUB_TOKEN"]).GITHUB_TOKEN;
  return t ? { "x-github-token": t } : {};
};

/*
 * ASK THE BUILDER'S OWN ROUTE, AND SAY WHICH SIDE FAILED.
 *
 * Every call here goes to the Builder's server, which asks GitHub. A 500
 * with no JSON used to throw at `res.json()` and land in the catch that said
 * "GitHub could not be reached from this browser": the browser never asks
 * GitHub, and GitHub was fine. A server that failed says so, with its status;
 * a fetch that never got an answer says the Builder's server was not reached.
 */
type Said = { ok?: boolean; message?: string };
export function serverFailed(status: number): string {
  return `The Builder's server failed (status ${status}), so GitHub was not asked. Try again in a minute.`;
}
export async function askRoute<T>(url: string, init?: RequestInit): Promise<T & Said> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    return { ok: false, message: "The Builder's server could not be reached from this browser. Check the connection and try again." } as T & Said;
  }
  const data = (await res.json().catch(() => null)) as (T & Said) | null;
  if (res.status >= 500 && (!data || data.ok !== false || !data.message)) return { ...(data ?? {}), ok: false, message: serverFailed(res.status) } as T & Said;
  return data ?? ({ ok: false, message: `The Builder's server answered ${res.status} with nothing GitHub said.` } as T & Said);
}

/* ------------------------------------------------------------------ */
/* Every way in opens this one                                          */
/* ------------------------------------------------------------------ */

/** Opened from the board's door, the GitHub button, the new site's offer and the command palette. */
export function openRepoPicker(): void {
  window.dispatchEvent(new CustomEvent("studio:bring-repo"));
}

/** Closed for the board: the check list's Show puts a part on it, which the menu would cover (`PublishCheck.tsx`). */
export function closeRepoPicker(): void {
  window.dispatchEvent(new CustomEvent("studio:bring-repo-close"));
}

export function useRepoPickerDoor(): [boolean, (v: boolean) => void] {
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    const on = () => setOpen(true);
    const off = () => setOpen(false);
    window.addEventListener("studio:bring-repo", on);
    window.addEventListener("studio:bring-repo-close", off);
    return () => { window.removeEventListener("studio:bring-repo", on); window.removeEventListener("studio:bring-repo-close", off); };
  }, []);
  return [open, setOpen];
}
