"use client";
/**
 * 🔄 TOPUPDATE (J, 13 Dec 2026: "it should be in the top bar"): the Polio Helper's one place in the Builder, on every page.
 * Up to date: a small quiet key with a green dot. Something new for it: the key glows amber and says Update Helper; one
 * press does it, and the key says how it goes. It replaces Home's strip (🔄 HELPERBUTTON, 8 Dec). States: helperRules.ts.
 */
import * as React from "react";
import { Check, Download, MonitorCog, Power, RefreshCw, TriangleAlert, X } from "lucide-react";
import { START_LINK } from "@/features/agents/context";
import { INSTALLER_HREF } from "@/features/agents/connect/InstallHelper";
import { lagWords } from "./helperRules";
import { lookAtHelper, updateHelper, useHelperWatch, watchHelper } from "./helperWatch";

const GREEN = "#5be39a", AMBER = "#ffcf6a", RED = "#ff8a8a", DIM = "#a9b6c8";
const short = (c: string | null | undefined) => (c ? c.slice(0, 7) : "unknown");
const clock = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

const pill = (colour: string, loud: boolean): React.CSSProperties => ({
  display: "inline-flex", alignItems: "center", gap: 6, height: 28, padding: "0 10px", borderRadius: 8, fontSize: 12.5, fontWeight: 600, whiteSpace: "nowrap", textDecoration: "none",
  border: `1px solid ${colour}66`, background: `${colour}1c`, color: colour, cursor: "pointer",
  ...(loud ? { animation: "helper-key-glow 1.8s ease-in-out infinite" } : {}),
});
/** The word leaves on a narrow window; the symbol, its colour and the hover stay. */
const Word = ({ children }: { children: React.ReactNode }) => <span className="hidden lg:inline">{children}</span>;

export function HelperKey() {
  const s = useHelperWatch((x) => x.s), lag = useHelperWatch((x) => x.lag), seen = useHelperWatch((x) => x.seen);
  const [shut, setShut] = React.useState<string | null>(null);
  React.useEffect(() => watchHelper(), []);
  const late = lagWords(lag, clock);
  if (!s) return null;

  let key: React.ReactNode, why: string | null = null;
  if (s.k === "updating") key = <span role="status" style={{ ...pill(AMBER, false), cursor: "default" }} title="The Helper stops, updates and starts again by itself"><RefreshCw size={14} className="animate-spin" /><Word>{s.down ? "Helper restarting…" : "Updating Helper…"}</Word></span>;
  else if (s.k === "back") key = <span role="status" style={{ ...pill(GREEN, false), cursor: "default" }} title={`Polio Helper is on ${short(s.live)}`}><Check size={14} /><Word>Helper updated</Word></span>;
  else if (s.k === "failed") {
    why = `The Helper update didn’t finish: ${s.why}`;
    key = <button type="button" data-helper-update-press="" style={pill(RED, false)} title={`${why}. Press to try again`} onClick={() => { setShut(null); void updateHelper(s.live); }}><TriangleAlert size={14} /><Word>Try the update again</Word></button>;
  } else if (s.k === "behind") key = (
    <button type="button" data-helper-update-press="" style={pill(AMBER, true)} onClick={() => void updateHelper(s.live)}
      title={`Something new for the Polio Helper on this PC${s.files ? ` (${s.files} of its files)` : ""}: ${short(s.helper)} → ${short(s.live)}. One press updates it; your settings stay`}>
      <RefreshCw size={14} /><Word>Update Helper</Word>
    </button>
  );
  else if (s.k === "old") key = <a data-helper-setup="" href={INSTALLER_HREF} download style={pill(AMBER, true)} title={`This Helper (${short(s.helper)}) is from before the one-press update: double-click the file once, after that it is one press here`}><Download size={14} /><Word>Update Helper</Word></a>;
  else if (s.k === "none" && seen) key = <a data-helper-start="" href={START_LINK} style={pill(RED, false)} title="The Polio Helper on this PC is not answering. Press to start it" onClick={() => { for (const ms of [4_000, 10_000]) window.setTimeout(() => void lookAtHelper(), ms); }}><Power size={14} /><Word>Start the Helper</Word></a>;
  else if (s.k === "none") key = <a data-helper-setup="" href={INSTALLER_HREF} download aria-label="Install the Polio Helper" style={{ ...pill(DIM, false), padding: 0, width: 28, justifyContent: "center" }} title="No Polio Helper on this PC. Press to get its setup file"><Download size={14} /></a>;
  else {
    const words = s.k === "nolive" ? `Polio Helper ${short(s.helper)}` : s.same ? `Polio Helper is up to date (${short(s.helper)})` : `Polio Helper is up to date: nothing new for it since ${short(s.helper)}`;
    key = (
      <button type="button" aria-label={words} title={`${words}. Press to look again`} onClick={() => void lookAtHelper()}
        style={{ position: "relative", display: "grid", placeItems: "center", width: 28, height: 28, borderRadius: 8, border: 0, background: "transparent", color: DIM, cursor: "pointer" }}>
        <MonitorCog size={16} /><span aria-hidden style={{ position: "absolute", right: 3, bottom: 4, width: 6, height: 6, borderRadius: 3, background: s.k === "nolive" ? DIM : GREEN }} />
      </button>
    );
  }
  return (
    <div data-helper-key="" data-state={s.k} style={{ position: "relative", display: "flex", alignItems: "center", gap: 6 }}>
      <style>{"@keyframes helper-key-glow{0%,100%{box-shadow:0 0 0 1px #ffcf6a44,0 0 5px #ffcf6a44}50%{box-shadow:0 0 0 1px #ffcf6aaa,0 0 14px #ffcf6aaa}}@media (prefers-reduced-motion:reduce){[data-helper-key] *{animation:none!important}}"}</style>
      {late ? <span data-live-lag="" role="status" title={late} style={{ ...pill(AMBER, false), cursor: "help" }}><TriangleAlert size={14} />{lag!.merges}<Word> not live yet</Word></span> : null}
      {key}
      {why && shut !== why ? (
        <div data-helper-why="" role="alert" style={{ position: "absolute", top: 36, right: 0, width: 300, padding: "8px 30px 8px 12px", borderRadius: 10, border: `1px solid ${RED}66`, background: "rgba(24,10,16,0.97)", color: "#ffd9d9", fontSize: 12.5, lineHeight: 1.45 }}>
          {why}
          <button type="button" aria-label="Close" onClick={() => setShut(why)} style={{ position: "absolute", top: 5, right: 5, width: 22, height: 22, display: "grid", placeItems: "center", border: 0, background: "transparent", color: "inherit", cursor: "pointer" }}><X size={13} /></button>
        </div>
      ) : null}
    </div>
  );
}
