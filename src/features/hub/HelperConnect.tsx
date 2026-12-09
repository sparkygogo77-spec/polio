"use client";
/**
 * 🔌 HELPERPROJ (J, 9 Dec 2026: "the lanterns mod shouldnt be there for every person that load s the builder it should
 * load through the helper your projects, this one isnt connected, the option to connect doesnt show up i should be able
 * to use my helper on multiple browsers at once").
 *
 * A mod (Lanterns first) is a folder on J's PC, so it shows only when this browser reaches his Helper. Until then My
 * projects carries one Connect card instead. Nothing asks 127.0.0.1 on load until this browser has once reached the
 * Helper (`polio.helper.seen`, the key the Agents feed keeps), so a visitor never meets a local-network question. The
 * press is a real click, so the browser may put its own question; a Helper that is off is started with its link.
 * Every browser connects the same way: the Helper answers them all.
 */
import * as React from "react";
import { Plug } from "lucide-react";
import { readModelList, useModelList } from "@/features/agents/coordpanel/files/data";
import { START_LINK } from "@/features/agents/context";
import { readAccess } from "@/features/agents/panel/connect";

const INK = "#f6f1ff", DIM = "#a9b6c8", TINT = "#7dff8a";
const SANS = "Inter, system-ui, sans-serif";
/** Set by the Agents feed too once this browser has heard the Helper. */
export const SEEN_KEY = "polio.helper.seen";

export const seenHere = (): boolean => { try { return localStorage.getItem(SEEN_KEY) === "1"; } catch { return false; } };
const markSeen = () => { try { localStorage.setItem(SEEN_KEY, "1"); } catch { /* this visit only */ } };

/** Reads the Helper's projects on load only in a browser that has met the Helper; remembers it once it answers. */
export function useHelperProjects() {
  const list = useModelList((s) => s.list);
  const state = useModelList((s) => s.state);
  React.useEffect(() => { if (seenHere()) void readModelList(); }, []);
  React.useEffect(() => { if (state === "ok") markSeen(); }, [state]);
  return { list: state === "ok" ? list : null, state };
}

/** What the card says, by what the last press found. */
export type ConnectSaid = "idle" | "asking" | "starting" | "blocked" | "old" | "off";
export const CONNECT_WORDS: Record<ConnectSaid, string> = {
  idle: "Connect your Helper to see your projects on this PC",
  asking: "Connecting to your Helper…",
  starting: "Starting your Helper…",
  blocked: "This browser is blocking the Builder from your PC: press the icon left of the address, allow Local network (Brave: Localhost), then Connect again",
  old: "Your Helper is older than this Builder: run Update Polio Helper, then Connect",
  off: "Your Helper didn't answer: start Polio Helper on your PC, then Connect",
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ok = () => useModelList.getState().state === "ok";

/** The press: ask the Helper; off, start it with its link and ask again for about 20 s. */
export async function connectHelper(say: (s: ConnectSaid) => void): Promise<boolean> {
  say("asking");
  await readModelList(true);
  if (ok()) { markSeen(); say("idle"); return true; }
  if (useModelList.getState().state === "old") { say("old"); return false; }
  if ((await readAccess()) === "denied") { say("blocked"); return false; }
  say("starting");
  const a = document.createElement("a");
  a.href = START_LINK;
  a.click();
  for (let i = 0; i < 10; i++) {
    await wait(2000);
    await readModelList(true);
    if (ok()) { markSeen(); say("idle"); return true; }
  }
  say((await readAccess()) === "denied" ? "blocked" : "off");
  return false;
}

/** The one card My projects shows in a mod's place until this browser reaches the Helper. */
export function HelperConnect({ width, height, wide }: { width?: number | string; height?: number; wide?: boolean }) {
  const [said, setSaid] = React.useState<ConnectSaid>("idle");
  const busy = said === "asking" || said === "starting";
  return (
    <button type="button" data-hub-connect="" data-said={said} disabled={busy} title="Your projects live on your PC: the Helper brings them here, in any browser" onClick={() => void connectHelper(setSaid)}
      style={{ cursor: busy ? "progress" : "pointer", width: width ?? 176, minHeight: height ?? 118, flex: "none", display: "flex", flexDirection: wide ? "row" : "column", alignItems: wide ? "center" : "flex-start", justifyContent: "space-between", gap: 10, padding: "14px 14px 12px", borderRadius: 14, border: `1px dashed ${TINT}88`, background: "rgba(10,8,26,0.5)", color: INK, textAlign: "left" }}>
      <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ display: "grid", placeItems: "center", width: 32, height: 32, borderRadius: 16, background: `${TINT}22`, color: TINT }}><Plug size={18} /></span>
        <span style={{ font: `800 15px ${SANS}` }}>{busy ? "Connecting" : "Connect"}</span>
      </span>
      <span data-hub-connect-words="" style={{ color: DIM, font: `500 11px ${SANS}`, lineHeight: 1.35 }}>{CONNECT_WORDS[said]}</span>
    </button>
  );
}
