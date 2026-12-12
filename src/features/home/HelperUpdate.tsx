"use client";
/**
 * 🔄 HELPERBUTTON (J, 8 Dec 2026: "give me a one press update helper button from within its home page").
 * One strip on Home: the Polio Helper's commit against the live Builder's (`/api/version`).
 *   current  green, nothing to press
 *   behind   the Update button glows; a press asks the Helper (POST /helper/update, helper/server/selfUpdate.ts)
 *            to run its own update.ps1, hidden, the same update the "Update Polio Helper" shortcut runs
 *   updating the Helper stops, updates and starts again; Home asks GET /health every 2 s until it is back
 *   back     it answered again on the live commit
 *   old      behind, and too old to have the door: the shortcut once, then one press from here on
 *   failed   the press was refused or it was not back in time; the button tries again
 * No Helper answering: one Install the Helper key (its setup file; running it again also updates one in place).
 * 🏠 HOMEHUB5 (J, 10 Dec: "i need button for the helper"): every state has a key. Too old for the one-press door, the
 * key downloads the setup for the live commit (one double-click updates the Helper in place, settings and pairing kept),
 * instead of words asking for the shortcut. The strip stands in its own row, clear of anything at the top.
 */
import * as React from "react";
import { shownInterval } from "@/core/lib/atRest";
import { Check, Download, RefreshCw } from "lucide-react";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { INSTALLER_HREF } from "@/features/agents/connect/InstallHelper";
import { Pocket } from "./pocket/Pocket";

type Health = { commit: string | null; doors: string[] };
type State =
  | { k: "none" } | { k: "nolive"; helper: string | null } | { k: "current"; helper: string }
  | { k: "behind"; helper: string | null; live: string } | { k: "old"; helper: string | null; live: string }
  | { k: "updating"; live: string; down: boolean } | { k: "back"; live: string } | { k: "failed"; live: string; why: string };

const SANS = "Inter, system-ui, sans-serif";
const GREEN = "#5be39a", GLOW = "#ffcf6a", DIM = "#a9b6c8", BAD = "#ff8a8a";
const short = (c: string | null | undefined) => (c ? c.slice(0, 7) : "unknown");
/** How long an update may take before Home says it did not come back (install.ps1 waits up to 30 s to stop it alone). */
const BACK_WITHIN_MS = 5 * 60_000;
const LOOK_EVERY_MS = 2_000, IDLE_LOOK_MS = 60_000;

async function readHealth(): Promise<Health | null> {
  try {
    const r = await fetch(`${HELPER_ORIGIN}/health`, { cache: "no-store" });
    if (!r.ok) return null;
    const j = await r.json();
    return { commit: typeof j?.commit === "string" ? j.commit : null, doors: Array.isArray(j?.doors) ? j.doors : [] };
  } catch { return null; }
}
async function readLive(): Promise<string | null> {
  try { const j = await (await fetch("/api/version", { cache: "no-store" })).json(); return typeof j?.commit === "string" && j.commit ? j.commit : null; } catch { return null; }
}

/** 🧰 HELPERHOME: how the update is going, in the updater's own words; null from a Helper too old to say. */
async function readUpdate(): Promise<{ state: string; says?: string; at?: number } | null> {
  try {
    const r = await fetch(`${HELPER_ORIGIN}/helper/update`, { cache: "no-store" });
    const j = r.ok ? await r.json() : null;
    return typeof j?.state === "string" ? j : null;
  } catch { return null; }
}
type Lag = { merges: number; since: number; vercel: string | null };
/** 🧰 HELPERHOME: merges that are on GitHub but not on the live site yet (helper/server/liveLag.ts); null when none wait. */
async function readLag(): Promise<Lag | null> {
  try {
    const r = await fetch(`${HELPER_ORIGIN}/live/lag`, { cache: "no-store" });
    const j = r.ok ? await r.json() : null;
    return j?.ok && j.late && typeof j.since === "number" ? { merges: j.merges, since: j.since, vercel: typeof j.vercel === "string" ? j.vercel : null } : null;
  } catch { return null; }
}

export function HelperUpdate() {
  const [s, setS] = React.useState<State>({ k: "none" });
  const [lag, setLag] = React.useState<Lag | null>(null);
  const busy = React.useRef(false);

  const look = React.useCallback(async () => {
    if (busy.current) return;
    const [h, live] = await Promise.all([readHealth(), readLive()]);
    if (busy.current) return;
    setLag(h?.doors.includes("live/lag") ? await readLag() : null);
    if (busy.current) return;
    if (!h) return setS({ k: "none" });
    if (!live) return setS({ k: "nolive", helper: h.commit });
    if (h.commit === live) return setS((p) => (p.k === "back" ? p : { k: "current", helper: live }));
    setS(h.doors.includes("helper/update") ? { k: "behind", helper: h.commit, live } : { k: "old", helper: h.commit, live });
  }, []);

  React.useEffect(() => {
    void look();
    const t = shownInterval(() => void look(), IDLE_LOOK_MS);
    const f = () => void look();
    window.addEventListener("focus", f);
    return () => { window.clearInterval(t); window.removeEventListener("focus", f); };
  }, [look]);

  const update = async (live: string) => {
    busy.current = true;
    setS({ k: "updating", live, down: false });
    const fail = (why: string) => { busy.current = false; setS({ k: "failed", live, why }); };
    try {
      const r = await fetch(`${HELPER_ORIGIN}/helper/update`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}", cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j?.ok) return fail(typeof j?.error === "string" ? j.error : `the Helper said ${r.status}`);
    } catch { return fail("the Helper did not answer the press"); }
    const until = Date.now() + BACK_WITHIN_MS;
    const before = (await readUpdate())?.at ?? 0;
    let down = false;
    while (Date.now() < until) {
      await new Promise((ok) => window.setTimeout(ok, LOOK_EVERY_MS));
      const h = await readHealth();
      if (!h) { if (!down) { down = true; setS({ k: "updating", live, down: true }); } continue; }
      if (h.commit === live) { busy.current = false; setS({ k: "back", live }); return; }
      const u = await readUpdate();
      if (u && (u.at ?? 0) >= before) {
        if (u.state === "failed") return fail(u.says || "the updater stopped");
        if (u.state === "done" && /newer/.test(u.says ?? "")) return fail(`nothing to do, your Helper is ${u.says}`);
      }
    }
    fail("it was not back on the live version within 5 minutes: try again, or use the Update Polio Helper shortcut");
  };

  const chip = (colour: string): React.CSSProperties => ({
    display: "inline-flex", alignItems: "center", gap: 8, height: 28, padding: "0 12px", borderRadius: 8, fontSize: 12.5, fontFamily: SANS,
    border: `1px solid ${colour}55`, background: `${colour}14`, color: colour, whiteSpace: "nowrap",
  });
  const setup = (words: string, title: string) => (
    <a data-helper-setup="" href={INSTALLER_HREF} download title={title}
      style={{ ...chip(GLOW), cursor: "pointer", fontWeight: 600, textDecoration: "none", boxShadow: `0 0 0 1px ${GLOW}66, 0 0 14px ${GLOW}88`, animation: "helper-update-glow 1.6s ease-in-out infinite" }}>
      <Download size={14} />{words}
    </a>
  );
  let body: React.ReactNode;
  if (s.k === "none") body = <><span style={chip(DIM)}>Polio Helper is not answering on this PC</span>{setup("Install the Helper", "Polio Helper Setup.cmd: double-click it once downloaded. It installs the Helper, or updates the one here in place.")}</>;
  else if (s.k === "current") body = <span style={chip(GREEN)}><Check size={14} />Polio Helper is up to date · {short(s.helper)}</span>;
  else if (s.k === "back") body = <span style={chip(GREEN)}><Check size={14} />Polio Helper is back and up to date · {short(s.live)}</span>;
  else if (s.k === "nolive") body = <span style={chip(DIM)}>Polio Helper · {short(s.helper)}</span>;
  else if (s.k === "updating") body = <span style={chip(GLOW)}><RefreshCw size={14} className="helper-update-spin" />{s.down ? "Updating… the Helper is restarting" : "Updating…"}</span>;
  else if (s.k === "old") body = <><span style={chip(DIM)} title="This Helper is from before the one-press update: this one time it updates from its setup file; after that, from here in one press.">Polio Helper {short(s.helper)} is behind {short(s.live)}</span>{setup(`Update Polio Helper · ${short(s.live)}`, "Downloads Polio Helper Setup.cmd for the live Builder: double-click it once and the Helper updates in place (settings and pairing kept). After that, updates are one press here.")}</>;
  else {
    const live = s.live;
    body = (
      <>
        {s.k === "failed" ? <span style={{ ...chip(BAD), whiteSpace: "normal", height: "auto", minHeight: 28, padding: "4px 12px" }}>Update didn’t finish: {s.why}</span> : null}
        <button type="button" data-helper-update-press="" onClick={() => void update(live)} title={`Update the Polio Helper on this PC to the live Builder (${short(live)})`}
          style={{ ...chip(GLOW), cursor: "pointer", fontWeight: 600, boxShadow: `0 0 0 1px ${GLOW}66, 0 0 14px ${GLOW}88`, animation: "helper-update-glow 1.6s ease-in-out infinite" }}>
          <RefreshCw size={14} />Update Polio Helper · {s.k === "behind" ? `${short(s.helper)} → ` : ""}{short(live)}
        </button>
      </>
    );
  }
  return (
    <div data-helper-update="" data-state={s.k} style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", flexWrap: "wrap", gap: 8, padding: "12px 56px 0 36px", position: "relative", zIndex: 1 }}>
      <style>{"@keyframes helper-update-glow{0%,100%{box-shadow:0 0 0 1px #ffcf6a66,0 0 6px #ffcf6a55}50%{box-shadow:0 0 0 1px #ffcf6aaa,0 0 18px #ffcf6acc}}@keyframes helper-update-spin{to{transform:rotate(360deg)}}.helper-update-spin{animation:helper-update-spin 1s linear infinite}"}</style>
      {lag ? (
        <span data-live-lag="" style={{ ...chip(GLOW), whiteSpace: "normal", height: "auto", minHeight: 28, padding: "4px 12px" }}>
          {lag.merges} {lag.merges === 1 ? "change is" : "changes are"} merged but not on the site yet, since {new Date(lag.since).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}{lag.vercel ? `. Vercel says: ${lag.vercel}` : ""}
        </span>
      ) : null}
      {/* J, 11 Dec: "take interfaces you create and make them buttons": the strip folds into a button J places. */}
      <Pocket id="helper" name="Polio Helper" icon="refresh"><span style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 }}>{body}</span></Pocket>
    </div>
  );
}
