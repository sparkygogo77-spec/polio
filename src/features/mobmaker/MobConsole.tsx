"use client";
/**
 * 🧬 MOBMAKER: the New mob console (Home → Lanterns → New → Mob). J ticks tags in groups (Kind, Behaviour, Look,
 * Aesthetic), each with a hover box saying what it changes in the creation; picks a colour palette or a picture's
 * colours; drops or pastes pictures (they become the chat's refs); ticks 👍 VERDICT's saved tags (life stages); names
 * it and writes a line. Start writes the brief and a `new-mob` press the coordinator turns into a modelling chat.
 */
import * as React from "react";
import { ArrowLeft, ImagePlus, Sparkles, X } from "lucide-react";
import { TagChips } from "@/features/verdict/TagChips";
import type { Tag } from "@/features/verdict/verdictRules";
import { MOB_GROUPS, PALETTES, tick, type MobTag } from "./mobTags";
import { LINE_MAX, mobCode, NAME_MAX, REFS_MAX } from "./mobBrief";
import { coloursOf, openMobMaker, shrinkPicture, startMob, useMobMaker, type Sent } from "./store";
import { sizeWords } from "./sizeBox";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)", ACCENT = "#7dff8a";
const SANS = "Inter, system-ui, sans-serif";
const press: React.CSSProperties = { cursor: "pointer", transition: "transform 90ms ease, border-color 120ms ease, background 120ms ease" };
const down = { onPointerDown: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = "scale(0.97)"; }, onPointerUp: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; }, onPointerLeave: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; } };

/** One tag chip with its hover box (also on keyboard focus). */
function Chip({ tag, on, onPress }: { tag: MobTag; on: boolean; onPress: () => void }) {
  const [hover, setHover] = React.useState(false);
  return (
    <span style={{ position: "relative", display: "inline-flex" }} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <button type="button" data-mob-tag={tag.id} aria-pressed={on} aria-describedby={hover ? `mob-hover-${tag.id}` : undefined} onClick={onPress} onFocus={() => setHover(true)} onBlur={() => setHover(false)} {...down}
        style={{ ...press, padding: "6px 11px", borderRadius: 999, border: `1px solid ${on ? ACCENT : EDGE}`, background: on ? "rgba(125,255,138,0.14)" : "rgba(8,6,20,0.5)", color: on ? ACCENT : INK, font: `600 12.5px ${SANS}` }}>
        {tag.label}
      </button>
      {hover ? (
        <span role="tooltip" id={`mob-hover-${tag.id}`} data-mob-hover={tag.id}
          style={{ position: "absolute", zIndex: 5, left: 0, top: "calc(100% + 6px)", width: 260, padding: "8px 10px", borderRadius: 9, border: `1px solid ${EDGE}`, background: "rgba(14,11,32,0.97)", color: INK, font: `500 12px/1.45 ${SANS}`, boxShadow: "0 8px 24px rgba(0,0,0,.45)", pointerEvents: "none" }}>
          <span style={{ display: "block", color: DIM, font: `700 10.5px ${SANS}`, letterSpacing: 0.6, textTransform: "uppercase", marginBottom: 3 }}>What it changes</span>
          {tag.changes}
        </span>
      ) : null}
    </span>
  );
}

const box: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 8, padding: 12, borderRadius: 12, border: `1px solid ${EDGE}`, background: "rgba(10,8,26,0.55)" };
const head: React.CSSProperties = { color: INK, font: `800 13px ${SANS}` };
const about: React.CSSProperties = { color: DIM, font: `500 11.5px ${SANS}` };

export function MobConsole({ onClose }: { /** 🧺 LEFTOVERS: in its workspace tab, ← closes the tab. */ onClose?: () => void } = {}) {
  const [name, setName] = React.useState("");
  const [line, setLine] = React.useState("");
  const [tags, setTags] = React.useState<string[]>([]);
  const [palette, setPalette] = React.useState<string | null>(null);
  const [colours, setColours] = React.useState<string[]>([]);
  const [refs, setRefs] = React.useState<string[]>([]);
  const [life, setLife] = React.useState<Tag[]>([]);
  const [sending, setSending] = React.useState(false);
  const [sent, setSent] = React.useState<Sent | null>(null);
  const fileIn = React.useRef<HTMLInputElement>(null);
  /* 🏠 HOMEHUB3: the sizing box he came with (the moves screen's "New model this size"); Start hands it to Blender. */
  const size = useMobMaker((s) => s.size);

  const addPictures = React.useCallback(async (files: Iterable<File>) => {
    const pics = [...files].filter((f) => f.type.startsWith("image/"));
    for (const f of pics) {
      try {
        const url = await shrinkPicture(f);
        setRefs((r) => (r.length >= REFS_MAX ? r : [...r, url]));
      } catch { /* not a picture the browser can read */ }
    }
  }, []);
  React.useEffect(() => {
    const onPaste = (e: ClipboardEvent) => { const files = [...(e.clipboardData?.files ?? [])]; if (files.length) { e.preventDefault(); void addPictures(files); } };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [addPictures]);

  const code = mobCode(name);
  const ready = !!code && (tags.length > 0 || !!line.trim() || life.length > 0);
  const start = async () => {
    setSending(true); setSent(null);
    setSent(await startMob({ name, line, tags, palette, colours, life, refs, ...(size ? { size } : {}) }));
    setSending(false);
  };

  return (
    <section data-mobmaker="" style={{ position: "absolute", left: 0, right: 0, top: 0, minHeight: "100%", zIndex: 2, display: "flex", flexDirection: "column", gap: 12, padding: "16px 36px 40px", background: "#07051a", fontFamily: SANS }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <button type="button" aria-label="Back" data-mobmaker-close="" onClick={() => (onClose ? onClose() : openMobMaker(false))} {...down}
          style={{ ...press, width: 30, height: 30, borderRadius: 8, border: `1px solid ${EDGE}`, background: "transparent", color: DIM, display: "grid", placeItems: "center" }}><ArrowLeft size={16} /></button>
        <span style={{ color: INK, font: `800 18px ${SANS}` }}>🧬 New mob</span>
        <span style={about}>Tick what it should be; hover a tag to see what it changes. Start writes the brief for a modelling chat.</span>
      </div>

      <div style={{ ...box, flexDirection: "row", flexWrap: "wrap", alignItems: "center" }}>
        <input data-mob-name="" value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} placeholder="Name (e.g. Glow moth)"
          style={{ flex: "0 1 260px", padding: "8px 10px", borderRadius: 8, border: `1px solid ${EDGE}`, background: "rgba(0,0,0,.35)", color: INK, font: `600 14px ${SANS}` }} />
        <input data-mob-line="" value={line} maxLength={LINE_MAX} onChange={(e) => setLine(e.target.value)} placeholder="Anything else, in your words"
          style={{ flex: "1 1 320px", padding: "8px 10px", borderRadius: 8, border: `1px solid ${EDGE}`, background: "rgba(0,0,0,.35)", color: INK, font: `500 13px ${SANS}` }} />
        {code ? <span data-mob-code={code} style={{ color: DIM, font: `700 11px ${SANS}` }}>chat code {code}</span> : null}
        {size ? (
          <span data-mob-size={`${size.w}x${size.h}x${size.d}`} title="Your sizing box: Start writes it for Blender, so the model and its animations are made at this size" style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 6px 5px 10px", borderRadius: 999, border: `1px dashed ${ACCENT}`, color: INK, font: `700 12px ${SANS}`, whiteSpace: "nowrap" }}>
            Size: {sizeWords(size)}{size.like ? ` · beside ${size.like}` : ""}
            <button type="button" data-mob-size-off="" aria-label="Start without the sizing box" title="Start without the sizing box" onClick={() => useMobMaker.setState({ size: null })} style={{ width: 20, height: 20, padding: 0, borderRadius: 999, border: `1px solid ${EDGE}`, background: "transparent", color: DIM, cursor: "pointer", font: `700 11px ${SANS}` }}>✕</button>
          </span>
        ) : null}
      </div>

      {MOB_GROUPS.map((g) => (
        <div key={g.id} data-mob-group={g.id} style={box}>
          <span><span style={head}>{g.label}</span> <span style={about}>· {g.about}</span></span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {g.tags.map((t) => <Chip key={t.id} tag={t} on={tags.includes(t.id)} onPress={() => setTags((x) => tick(x, t.id))} />)}
          </div>
        </div>
      ))}

      <div data-mob-group="colour" style={box}>
        <span><span style={head}>Colour inspiration</span> <span style={about}>· The palette its textures start from: one chip, or the colours of a picture you add below.</span></span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {PALETTES.map((p) => (
            <button key={p.id} type="button" data-mob-palette={p.id} aria-pressed={palette === p.id} title={`Textures start from ${p.colours.join(", ")}`} onClick={() => { setPalette(palette === p.id ? null : p.id); setColours([]); }} {...down}
              style={{ ...press, display: "flex", alignItems: "center", gap: 6, padding: "5px 9px", borderRadius: 999, border: `1px solid ${palette === p.id ? ACCENT : EDGE}`, background: "rgba(8,6,20,0.5)", color: palette === p.id ? ACCENT : INK, font: `600 12px ${SANS}` }}>
              <span style={{ display: "flex" }}>{p.colours.map((c) => <span key={c} style={{ width: 12, height: 16, background: c }} />)}</span>{p.label}
            </button>
          ))}
          {colours.length ? (
            <span data-mob-picked-colours="" style={{ display: "flex", alignItems: "center", gap: 6, color: ACCENT, font: `600 12px ${SANS}` }}>
              <span style={{ display: "flex" }}>{colours.map((c) => <span key={c} style={{ width: 12, height: 16, background: c }} />)}</span>from your picture
              <button type="button" aria-label="Drop the picture's colours" onClick={() => setColours([])} style={{ ...press, border: "none", background: "transparent", color: DIM, display: "grid" }}><X size={13} /></button>
            </span>
          ) : null}
        </div>
      </div>

      <div data-mob-group="images" style={box}
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void addPictures(e.dataTransfer.files); }}>
        <span><span style={head}>Image inspiration</span> <span style={about}>· Drop or paste pictures; the chat models from them and they show in your Feed beside the mob. Press a picture&apos;s colours to use them.</span></span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          {refs.map((r, i) => (
            <span key={i} style={{ position: "relative" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img data-mob-ref={i} src={r} alt={`Picture ${i + 1}`} style={{ width: 76, height: 76, objectFit: "cover", borderRadius: 8, border: `1px solid ${EDGE}` }} />
              <button type="button" data-mob-ref-colours={i} title="Use this picture's colours" onClick={() => { void coloursOf(r).then((c) => { setColours(c); setPalette(null); }); }}
                style={{ ...press, position: "absolute", left: 3, bottom: 3, padding: "1px 5px", borderRadius: 5, border: "none", background: "rgba(0,0,0,.65)", color: INK, font: `700 10px ${SANS}` }}>colours</button>
              <button type="button" aria-label="Remove picture" onClick={() => setRefs((x) => x.filter((_, j) => j !== i))}
                style={{ ...press, position: "absolute", right: 3, top: 3, width: 18, height: 18, borderRadius: 5, border: "none", background: "rgba(0,0,0,.65)", color: INK, display: "grid", placeItems: "center" }}><X size={11} /></button>
            </span>
          ))}
          {refs.length < REFS_MAX ? (
            <button type="button" data-mob-add-picture="" title="Add a picture" aria-label="Add a picture" onClick={() => fileIn.current?.click()} {...down}
              style={{ ...press, width: 76, height: 76, borderRadius: 8, border: `1px dashed ${EDGE}`, background: "transparent", color: DIM, display: "grid", placeItems: "center" }}><ImagePlus size={22} /></button>
          ) : null}
          <input ref={fileIn} type="file" accept="image/*" multiple hidden onChange={(e) => { if (e.target.files) void addPictures(e.target.files); e.target.value = ""; }} />
        </div>
      </div>

      <div data-mob-group="saved" style={box}>
        <span><span style={head}>Your tags</span> <span style={about}>· The ones you keep for every creation (life stages …); ticked ones go into the brief as rules.</span></span>
        <TagChips ticked={life} onTicked={setLife} font={12} />
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <button type="button" data-mob-start="" disabled={!ready || sending} onClick={() => void start()} {...down}
          style={{ ...press, display: "flex", alignItems: "center", gap: 8, padding: "10px 18px", borderRadius: 11, border: `1px solid ${ready ? ACCENT : EDGE}`, background: ready ? "rgba(125,255,138,0.16)" : "transparent", color: ready ? ACCENT : DIM, font: `800 14px ${SANS}`, cursor: ready ? "pointer" : "default" }}>
          <Sparkles size={16} />{sending ? "Starting…" : "Start"}
        </button>
        {!ready && !sent ? <span style={about}>Name it and tick a tag (or write a line) to start.</span> : null}
        {sent ? (
          <span data-mob-sent={sent.ok ? "ok" : "no"} style={{ color: sent.ok ? ACCENT : "#ff8a8a", font: `600 12.5px ${SANS}` }}>
            {sent.ok
              ? sent.via === "helper"
                ? `Sent: ${sent.code}'s brief is written (handovers/${sent.brief}); the coordinator starts its modelling chat on your next message.${sent.sizeLost ? " This Helper is older and left your sizing box out: double-click Update Polio Helper, then Start again." : size ? " Your sizing box went with it, for Blender." : ""}`
                : `Sent to the coordinator as words (restart the Helper so it writes the brief and keeps your pictures); ${sent.code}'s chat starts on your next message.`
              : sent.says}
          </span>
        ) : null}
      </div>
    </section>
  );
}
