"use client";
/**
 * 🎛 KNOBS: the Customise key in the page bar and the panel it opens. The panel stands on its own line between the keys
 * and the page, outside the area that scales, so the page shows each change and Undo is always the same size.
 */
import * as React from "react";
import { ChevronLeft, ChevronRight, RotateCcw, SlidersHorizontal, Undo2, X } from "lucide-react";
import { ZOOM_PANES, useZoom } from "../../coordpanel/RedundantPruner";
import { TerminalTools } from "../../panel/terminalTools";
import { Spectrum } from "../../panel/fontboard/Spectrum";
import { PAGE, PAGE_IDS, type PageId } from "../pages";
import { DEFAULTS, NAME_MAX, OWN_MAX, PROMPT_WAYS, RANGE, READY, TOOL_WAYS, cleanName, fromText, moved, ordered, toText, turned, wears, withOwn, withoutOwn, type PanelLook } from "./rules";
import { change, setCustomise, undo, useLookStore } from "./store";

export function CustomiseKey({ shape }: { shape: "tall" | "line" | "side" }) {
  const open = useLookStore((s) => s.open);
  return (
    <button type="button" data-cplook-key="" aria-expanded={open} title="Change the text size, spacing, colours and pages" onClick={() => setCustomise(!open)}
      className="inline-flex items-center justify-center transition-transform active:scale-[.97]"
      style={{ flex: "none", flexDirection: shape === "line" ? "row" : "column", gap: shape === "line" ? 4 : 3, height: shape === "tall" ? 47 : shape === "side" ? 38 : 24, padding: shape === "side" ? 0 : "0 6px", width: shape === "side" ? "100%" : undefined, borderRadius: 6,
        fontFamily: "Inter, system-ui, sans-serif", fontSize: shape === "side" ? 10.5 : 11.5, lineHeight: "13px", fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", color: open ? "#06080f" : "#35c8ff", background: open ? "#35c8ff" : "rgb(12, 10, 24)", border: "1px solid #35c8ff" }}>
      <SlidersHorizontal aria-hidden style={{ width: 14, height: 14, flex: "none" }} />Customise
    </button>
  );
}

const WAY = { show: "Show", fold: "Fold", hide: "Hide" } as const;
const SLIDERS = [
  { k: "font", name: "Text size", say: (v: number) => `${v}` },
  { k: "line", name: "Line spacing", say: (v: number) => v.toFixed(2) },
  { k: "gap", name: "Between messages", say: (v: number) => `${v}` },
  { k: "width", name: "Reading width", say: (v: number) => (v ? `${v}` : "Full") },
] as const;
const INKS = [{ k: "promptInk", name: "Your prompts" }, { k: "agentInk", name: "Agent's words" }, { k: "toolInk", name: "Tool lines" }] as const;

/** Each pane's own zoom. The desktop window is the C-Panel alone, so it offers only that one. */
function ZoomGroup() {
  const [zoom, change] = useZoom();
  const hosted = React.useContext(TerminalTools) !== null;
  return (
    <div data-cplook-group="">
      <h3>Zoom</h3>
      {ZOOM_PANES.filter((p) => !hosted || p.id === "cpanel").map((p) => {
        const v = zoom[p.keys[0]], off = p.keys.some((k) => zoom[k] !== 100);
        return (
          <div key={p.id} data-cplook-row="">
            <label htmlFor={`cplook-zoom-${p.id}`}>{p.name}</label>
            <input id={`cplook-zoom-${p.id}`} data-cplook-zoom={p.id} type="range" min={70} max={130} step={5} value={v} aria-valuetext={`${v}%`} onChange={(e) => change(p.keys, e.target.valueAsNumber)} />
            <output>{v}%</output>
            {off ? <button type="button" data-bare="" data-cplook-zoom-reset={p.id} aria-label={`Reset the zoom of ${p.name}`} title={`Reset the zoom of ${p.name}`} onClick={() => change(p.keys, 100)}><RotateCcw aria-hidden size={13} /></button> : <span />}
          </div>
        );
      })}
    </div>
  );
}

export function Customise({ hidden }: { hidden: readonly PageId[] }) {
  const { look, own, past } = useLookStore();
  const [ink, setInk] = React.useState<(typeof INKS)[number]["k"] | null>(null);
  const [name, setName] = React.useState("");
  const [pasted, setPasted] = React.useState<string | null>(null);
  const [said, setSaid] = React.useState<{ words: string; bad?: boolean } | null>(null);
  const box = React.useRef<HTMLElement>(null);
  React.useEffect(() => { box.current?.focus({ preventScroll: true }); }, []);
  const pages = ordered(PAGE_IDS, look.order), last = PAGE_IDS.length - hidden.length < 2;

  /* A page that moved takes the keyboard with it. */
  const hold = React.useRef<string | null>(null);
  React.useLayoutEffect(() => { if (hold.current) box.current?.querySelector<HTMLElement>(hold.current)?.focus(); hold.current = null; });

  const set = (key: string, patch: Partial<PanelLook>) => { setSaid(null); change(key, { look: { ...look, ...patch } }, hidden); };
  const shut = () => {
    const key = box.current?.closest("[data-cpages]")?.querySelector<HTMLElement>("[data-cplook-key]");
    setCustomise(false);
    key?.focus();
  };
  const back = (label: string, keys: readonly (keyof PanelLook)[]) => {
    const own_ = keys.some((k) => look[k] !== DEFAULTS[k]);
    return own_ ? <button type="button" data-bare="" data-cplook-reset={keys[0]} aria-label={`Reset ${label}`} title={`Reset ${label}`} onClick={() => set("", Object.fromEntries(keys.map((k) => [k, DEFAULTS[k]])))}><RotateCcw aria-hidden size={13} /></button> : <span />;
  };
  const save = () => {
    const n = cleanName(name), next = withOwn(own, { name: n, look, hidden: [...hidden] });
    if (!next) { setSaid({ words: n ? `You have ${OWN_MAX} saved looks. Delete one first.` : "Type a name for it first.", bad: true }); return; }
    change("", { own: next }, hidden);
    setName(""); setSaid({ words: `Saved as ${n}.` });
  };
  const copy = async () => {
    const text = toText(look, hidden);
    try { await navigator.clipboard.writeText(text); setSaid({ words: "Copied. Paste it anywhere to keep or share it." }); }
    catch { setPasted(text); setSaid({ words: "The browser would not copy it. Copy the words in the box yourself." }); }
  };
  const use = () => {
    const r = fromText(pasted ?? "", PAGE_IDS);
    if ("error" in r) { setSaid({ words: `${r.error} Nothing changed.`, bad: true }); return; }
    change("", r, hidden);
    setPasted(null); setSaid({ words: "That look is on." });
  };
  const ways = <T extends keyof typeof WAY>(k: "tools" | "prompts", label: string, list: readonly T[]) => (
    <div data-cplook-row="" role="group" aria-label={label}>
      <span>{label}</span>
      <span data-cplook-wrap="">{list.map((w) => <button key={w} type="button" data-cplook-way={`${k}:${w}`} aria-pressed={look[k] === w} onClick={() => set("", { [k]: w })}>{WAY[w]}</button>)}</span>
      <span />{back(label.toLowerCase(), [k])}
    </div>
  );

  return (
    <section ref={box} data-cplook="" tabIndex={-1} aria-label="Customise the C-Panel" onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); shut(); } }}>
      <div data-cplook-head="">
        <b style={{ flex: 1, fontSize: 13 }}>Customise</b>
        <button type="button" data-cplook-undo="" aria-disabled={!past.length} onClick={() => { setSaid(null); undo(hidden); }}><Undo2 aria-hidden size={13} />Undo</button>
        <button type="button" data-cplook-all="" title="Everything but the zoom back to how it came. Your saved looks stay." onClick={() => { setSaid(null); change("", { look: DEFAULTS, hidden: [] }, hidden); }}>Reset all</button>
        <button type="button" data-bare="" data-cplook-shut="" aria-label="Close Customise" onClick={shut}><X aria-hidden size={14} /></button>
      </div>
      {said ? <div data-cplook-said={said.bad ? "bad" : "ok"} role="status" style={{ flex: "none", padding: "5px 8px", color: said.bad ? "#ff8fa3" : "#3dffae" }}>{said.words}</div> : null}
      <div data-cplook-scroll="">
        <div data-cplook-sample="" tabIndex={0} aria-label="How messages will look">
          <div>
            <div data-cp-item="prompt" style={{ color: "var(--cp-prompt)" }}>Make the text bigger, then show me what you changed and where.</div>
            <div data-cp-item="tool" style={{ color: "var(--cp-tool)" }}>Read: panel settings</div>
            <div data-cp-item="agent" style={{ color: "var(--cp-agent)" }}>Done. The words are bigger and there is more room between the lines.</div>
          </div>
        </div>

        <div data-cplook-group="">
          <h3>Looks</h3>
          <div data-cplook-wrap="">
            {READY.map((r) => <button key={r.id} type="button" data-cplook-ready={r.id} aria-pressed={wears(look, r.set)} onClick={() => set("", r.set)}>{r.name}</button>)}
            {own.map((o) => (
              <span key={o.name} data-cplook-page="">
                <button type="button" data-cplook-own={o.name} onClick={() => { setSaid(null); change("", { look: o.look, hidden: o.hidden }, hidden); }}>{o.name}</button>
                <button type="button" data-bare="" aria-label={`Delete ${o.name}`} title={`Delete ${o.name} (Undo brings it back)`} onClick={() => change("", { own: withoutOwn(own, o.name) }, hidden)}><X aria-hidden size={12} /></button>
              </span>
            ))}
          </div>
          <form data-cplook-wrap="" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <input data-cplook-name="" aria-label="Name for this look" placeholder="Name this look" maxLength={NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} style={{ flex: "1 1 120px", maxWidth: 200 }} />
            <button type="submit" data-cplook-save="">Save</button>
            <button type="button" data-cplook-copy="" onClick={() => void copy()}>Copy</button>
            <button type="button" data-cplook-paste="" aria-expanded={pasted !== null} onClick={() => { setSaid(null); setPasted((p) => (p === null ? "" : null)); }}>Paste</button>
          </form>
          {pasted !== null ? (
            <div data-cplook-wrap="">
              <textarea data-cplook-text="" aria-label="Paste a look here" placeholder="Paste a copied look here" rows={2} spellCheck={false} autoFocus value={pasted} onChange={(e) => setPasted(e.target.value)} style={{ flex: "1 1 180px", resize: "vertical" }} />
              <button type="button" data-cplook-use="" onClick={use}>Use it</button>
            </div>
          ) : null}
        </div>

        <div data-cplook-group="">
          <h3>Reading</h3>
          {SLIDERS.map(({ k, name: label, say }) => {
            const [lo, hi, step] = RANGE[k], wide = k === "width";
            return (
              <div key={k} data-cplook-row="">
                <label htmlFor={`cplook-${k}`}>{label}</label>
                {/* The far right of the width is the whole panel, kept as 0. */}
                <input id={`cplook-${k}`} data-cplook-slide={k} type="range" min={lo} max={hi} step={step} value={wide ? look.width || hi : look[k]} aria-valuetext={say(look[k])}
                  onChange={(e) => { const v = Number(e.target.value); set(k, { [k]: wide && v >= hi ? 0 : v }); }} />
                <output data-cplook-value={k}>{say(look[k])}</output>
                {back(label.toLowerCase(), [k])}
              </div>
            );
          })}
          {ways("tools", "Tool lines", TOOL_WAYS)}
          {ways("prompts", "Prompts", PROMPT_WAYS)}
          <span style={{ color: "#b9b2cf", fontSize: 12 }}>Text size changes every page. The rest changes pages where you read a chat.</span>
        </div>

        <ZoomGroup />

        <div data-cplook-group="">
          <h3>Colours</h3>
          {INKS.map(({ k, name: label }) => (
            <React.Fragment key={k}>
              <div data-cplook-row="">
                <span style={{ color: look[k] }}>{label}</span>
                <span data-cplook-wrap=""><button type="button" data-cplook-ink={k} aria-expanded={ink === k} aria-label={`Colour of ${label.toLowerCase()}`} onClick={() => setInk((i) => (i === k ? null : k))}><span aria-hidden style={{ width: 28, height: 12, borderRadius: 4, background: look[k] }} />{ink === k ? "Done" : "Change"}</button></span>
                <span />{back(`the colour of ${label.toLowerCase()}`, [k])}
              </div>
              {ink === k ? <div style={{ maxWidth: 320 }}><Spectrum key={k} value={look[k]} onChange={(hex) => set(k, { [k]: hex })} /></div> : null}
            </React.Fragment>
          ))}
        </div>

        <div data-cplook-group="">
          <h3 style={{ display: "flex", alignItems: "center", gap: 6, minHeight: 24 }}>Pages
            {look.order.length || hidden.length ? <button type="button" data-bare="" data-cplook-reset="order" aria-label="Reset the pages" title="Reset the pages" onClick={() => change("", { look: { ...look, order: [] }, hidden: [] }, hidden)}><RotateCcw aria-hidden size={13} /></button> : null}
          </h3>
          <div data-cplook-wrap="">
            {pages.map((p) => {
              const on = !hidden.includes(p), stuck = on && last;
              const step = (by: -1 | 1) => {
                const next = moved(pages, p, by, hidden), can = next !== pages, word = by < 0 ? "left" : "right";
                return (
                  <button type="button" data-bare="" data-cplook-move={`${p}:${word}`} aria-disabled={!can} aria-label={`Move ${PAGE[p].name} ${word}`} title={`Move ${PAGE[p].name} ${word}`}
                    onClick={() => { if (!can) return; hold.current = `[data-cplook-move="${p}:${word}"]`; set("", { order: [...next] }); }}>{by < 0 ? <ChevronLeft aria-hidden size={14} /> : <ChevronRight aria-hidden size={14} />}</button>
                );
              };
              return (
                <span key={p} data-cplook-page={p} role="group" aria-label={PAGE[p].name}>
                  {step(-1)}
                  <button type="button" data-cplook-turn={p} aria-pressed={on} aria-disabled={stuck} title={stuck ? "One page has to stay on" : on ? `Turn ${PAGE[p].name} off` : `Turn ${PAGE[p].name} on`}
                    onClick={() => { if (stuck) { setSaid({ words: "One page has to stay on.", bad: true }); return; } setSaid(null); change("", { hidden: turned(PAGE_IDS, hidden, p) }, hidden); }}
                    style={on ? { background: PAGE[p].colour, borderColor: PAGE[p].colour, opacity: 1 } : { textDecoration: "line-through", color: "#b9b2cf" }}>{PAGE[p].name}</button>
                  {step(1)}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
