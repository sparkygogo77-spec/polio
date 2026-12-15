"use client";
/**
 * 🎨 ICONS (J's marks, 28 Nov 2026, 01:23 and 01:33 UTC): the C-Panel head's buttons are the coloured icon itself, no
 * folder behind them. "Remove the folder asset here, instead just make it the icon thats inside it … make them the icons
 * themselves colored please".
 *
 * Colour means the kind (taste rule 13): Files blue, Pictures magenta, Questions amber, Iterations violet. Each is drawn
 * on a 24×24 box with a thin dark edge, so it reads on the nebula and on a pane.
 *
 *   FilesIcon       an open folder: the blue back and the lower half, a lighter blue inside; on hover of its button
 *                   (`[data-icon-host]:hover`) the front tilts open a little and both go bluer (CSS only, no layout shift).
 *   PicturesIcon    two stacked pictures, a sun and a hill on the front one.
 *   QuestionsIcon   a round "?" mark.
 *   IterationsIcon  the three in one: a sphere, a cone and a cube (for MSGBOX's iterations button).
 */
import * as React from "react";
import { ChosenIcon, OptionIcon, useChosen } from "./chosen";
import { filterOf, modelSlot } from "./iconRules";

export const ICON_COLOUR = {
  files: "#2f8cff",
  filesInside: "#8fd0ff",
  pictures: "#ff4fb8",
  questions: "#ffb02e",
  iterations: "#9b6bff",
} as const;

const EDGE = "rgba(4,8,20,.85)";

type P = { size?: number; title?: string; style?: React.CSSProperties };

/** The hover rules, once per page: the Files front flap tilts open and both halves go bluer. */
const CSS = `
[data-icon="files"] [data-icon-flap]{transform-origin:50% 100%;transform-box:fill-box;transition:transform .16s ease-out,fill .16s}
[data-icon="files"] [data-icon-inside]{transition:fill .16s}
[data-icon-host]:hover [data-icon="files"] [data-icon-flap],[data-icon-host]:focus-visible [data-icon="files"] [data-icon-flap],[data-icon-host][aria-pressed="true"] [data-icon="files"] [data-icon-flap]{transform:skewX(-14deg) scaleY(.9);fill:#1f7bff}
[data-icon-host]:hover [data-icon="files"] [data-icon-inside],[data-icon-host]:focus-visible [data-icon="files"] [data-icon-inside],[data-icon-host][aria-pressed="true"] [data-icon="files"] [data-icon-inside]{fill:#b3e0ff}
[data-icon-host]{transition:filter .16s}
[data-icon-host]:hover{filter:brightness(1.12) drop-shadow(0 0 3px rgba(120,190,255,.45))}
`;
function Style() {
  return <style data-icon-style="" href="polio-icons" precedence="default">{CSS}</style>;
}

function BuiltFiles({ size = 24, title, style }: P) {
  return (
    <svg data-icon="files" width={size} height={size} viewBox="0 0 24 24" role={title ? "img" : undefined} aria-hidden={title ? undefined : true} style={{ display: "block", overflow: "visible", ...style }}>
      {title ? <title>{title}</title> : null}
      <Style />
      {/* the back: the blue outside, with its tab */}
      <path d="M2.5 5.5c0-1 .8-1.8 1.8-1.8h4.4c.6 0 1.1.3 1.5.8l1 1.3h8.2c1 0 1.8.8 1.8 1.8v10.6c0 1-.8 1.8-1.8 1.8H4.3c-1 0-1.8-.8-1.8-1.8z" fill={ICON_COLOUR.files} stroke={EDGE} strokeWidth=".9" />
      {/* the inside: a lighter blue sheet */}
      <path data-icon-inside="" d="M4.6 8.4h14.8v8.8H4.6z" fill={ICON_COLOUR.filesInside} stroke={EDGE} strokeWidth=".6" />
      {/* the front: the blue lower half, which tilts open on hover */}
      <path data-icon-flap="" d="M3.4 11.6c.1-.6.6-1 1.2-1h16.1c.8 0 1.4.7 1.2 1.5l-1.4 6.6c-.2.6-.7 1-1.3 1H3.9c-.8 0-1.3-.7-1.2-1.4z" fill={ICON_COLOUR.files} stroke={EDGE} strokeWidth=".9" strokeLinejoin="round" />
    </svg>
  );
}

function BuiltPictures({ size = 24, title, style }: P) {
  const c = ICON_COLOUR.pictures;
  return (
    <svg data-icon="pictures" width={size} height={size} viewBox="0 0 24 24" role={title ? "img" : undefined} aria-hidden={title ? undefined : true} style={{ display: "block", ...style }}>
      {title ? <title>{title}</title> : null}
      <rect x="6.5" y="2.8" width="15" height="12.4" rx="2" fill="#ff9fd8" stroke={EDGE} strokeWidth=".9" />
      <rect x="2.5" y="7.2" width="15.5" height="13" rx="2" fill={c} stroke={EDGE} strokeWidth=".9" />
      <circle cx="7.4" cy="11.4" r="1.7" fill="#fff4b0" />
      <path d="M3.6 19.1l4.6-4.7 2.6 2.5 2.9-3.3 3.3 5.5z" fill="#5a0e3e" opacity=".75" />
    </svg>
  );
}

function BuiltQuestions({ size = 24, title, style }: P) {
  /* 🪟 SANDFACE2 (J scored F 8 in round iconround-questions-2, 14 Dec): the pinned sticky note, from public/icons/questions/q52.svg. */
  return (
    <svg data-icon="questions" data-icon-look="sticky-note" width={size} height={size} viewBox="0 0 24 24" role={title ? "img" : undefined} aria-hidden={title ? undefined : true} style={{ display: "block", ...style }}>
      {title ? <title>{title}</title> : null}
      <path d="M4.8 6.6l13.4-1.4 1.4 13-2.6 2.8-11.6 1z" fill="#ffe45c" />
      <path d="M4.8 6.6c4.4-.4 9-1 13.4-1.4.5 4.4.9 8.6 1.4 13l-2.6 2.8c-3.9.3-7.7.7-11.6 1-.2-5.1-.4-10.3-.6-15.4z" fill="none" stroke="#2a2000" strokeWidth=".8" strokeLinejoin="round" />
      <path d="M5.2 7.1c4.2-.5 8.4-.9 12.6-1.3" fill="none" stroke="#2a2000" strokeWidth=".45" opacity=".6" />
      <path d="M17 21l-.2-2.9 2.8-.1z" fill="#e0b800" stroke="#2a2000" strokeWidth=".6" strokeLinejoin="round" />
      <path d="M7.6 11.2c2.6-.5 5.4-.3 8.2-.7M7.8 14c2-.1 4-.5 6.2-.3M8 16.8c1.4 0 2.8-.2 4.2-.3" fill="none" stroke="#2a2000" strokeWidth=".7" strokeLinecap="round" />
      <path d="M12 6.4v2.4" stroke="#555" strokeWidth=".8" strokeLinecap="round" />
      <circle cx="12" cy="4.6" r="2.3" fill="#ff3b3b" stroke="#2a2000" strokeWidth=".6" />
      <circle cx="11.2" cy="3.9" r=".7" fill="#fff" opacity=".8" />
    </svg>
  );
}

/** The three in one: a sphere (left), a cone (back), a cube (right), one colour family. */
function BuiltIterations({ size = 24, title, style }: P) {
  return (
    <svg data-icon="iterations" width={size} height={size} viewBox="0 0 24 24" role={title ? "img" : undefined} aria-hidden={title ? undefined : true} style={{ display: "block", ...style }}>
      {title ? <title>{title}</title> : null}
      <defs>
        <radialGradient id="polio-it-sphere" cx="35%" cy="32%" r="70%"><stop offset="0" stopColor="#e6dcff" /><stop offset=".55" stopColor={ICON_COLOUR.iterations} /><stop offset="1" stopColor="#4a2a9c" /></radialGradient>
      </defs>
      {/* cone, behind */}
      <path data-icon-part="cone" d="M12 2.6l4.4 10.2c-1.2.8-7.6.8-8.8 0z" fill="#c3a8ff" stroke={EDGE} strokeWidth=".8" strokeLinejoin="round" />
      {/* cube, right front */}
      <g data-icon-part="cube" stroke={EDGE} strokeWidth=".8" strokeLinejoin="round">
        <path d="M17.2 11.2l4.3 2.2-4.3 2.2-4.3-2.2z" fill="#d7c6ff" />
        <path d="M12.9 13.4l4.3 2.2v5l-4.3-2.2z" fill={ICON_COLOUR.iterations} />
        <path d="M21.5 13.4v5l-4.3 2.2v-5z" fill="#6a3fd6" />
      </g>
      {/* sphere, left front */}
      <circle data-icon-part="sphere" cx="7.2" cy="16.4" r="4.6" fill="url(#polio-it-sphere)" stroke={EDGE} strokeWidth=".8" />
    </svg>
  );
}

/**
 * 🔀 STARTSWAP (J, 7 Dec 2026: "instead of including the s5.5m for sonnet medium give it the sonnet icon and display that
 * expanded information on hover"): a model as a small mark, its effort as dots under it. Our own marks, not a brand's:
 * Opus a warm eight-ray star, Sonnet a blue wave in a circle, Fable an open green book, Haiku a small leaf; any other a
 * grey ring. Words (model, version, effort) belong to the hover, never on the mark.
 */
export const MODEL_COLOUR = { opus: "#ff9a3c", sonnet: "#4fb2ff", fable: "#46d68c", haiku: "#d6c24a", other: "#a9a3bd" } as const;
export type ModelKind = keyof typeof MODEL_COLOUR;
const EFFORT_DOTS: Record<string, number> = { low: 1, medium: 2, high: 3, xhigh: 4, max: 5 };
function BuiltModel({ kind, effort, size = 16, title, style }: P & { kind: ModelKind; effort?: string }) {
  const c = MODEL_COLOUR[kind];
  const dots = EFFORT_DOTS[(effort ?? "").trim().toLowerCase()] ?? 0;
  return (
    <svg data-icon="model" data-model-kind={kind} data-model-effort={dots || undefined} width={size} height={size} viewBox="0 0 24 24" role={title ? "img" : undefined} aria-hidden={title ? undefined : true} style={{ display: "block", overflow: "visible", ...style }}>
      {title ? <title>{title}</title> : null}
      {kind === "opus" ? (
        <path d="M12 1.8l1.9 5.6 5.3-2.6-2.6 5.3 5.6 1.9-5.6 1.9 2.6 5.3-5.3-2.6L12 22.2l-1.9-5.6-5.3 2.6 2.6-5.3L1.8 12l5.6-1.9-2.6-5.3 5.3 2.6z" fill={c} stroke={EDGE} strokeWidth=".9" strokeLinejoin="round" transform="translate(12 10) scale(.82) translate(-12 -12)" />
      ) : kind === "sonnet" ? (
        <g transform="translate(0 -2)"><circle cx="12" cy="12" r="9" fill={c} stroke={EDGE} strokeWidth=".9" /><path d="M6.4 13.2c1.6-3 3.2-3 4.6-.6s3 2.4 4.6-.6 2.4-1.2 2.4-1.2" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" /></g>
      ) : kind === "fable" ? (
        <g transform="translate(0 -2)" stroke={EDGE} strokeWidth=".9" strokeLinejoin="round"><path d="M12 6.2C9.6 4.6 6.4 4.2 3 4.8v13c3.4-.6 6.6-.2 9 1.4z" fill={c} /><path d="M12 6.2c2.4-1.6 5.6-2 9-1.4v13c-3.4-.6-6.6-.2-9 1.4z" fill="#9af0c2" /></g>
      ) : kind === "haiku" ? (
        <path d="M5 18.5C5 10 10.5 4.5 19.5 4c-.4 9-6 14.5-14.5 14.5zm0 0l7-7" fill={c} stroke={EDGE} strokeWidth=".9" strokeLinejoin="round" transform="translate(0 -2)" />
      ) : (
        <circle cx="12" cy="10" r="7.5" fill="none" stroke={c} strokeWidth="3" />
      )}
      {Array.from({ length: dots }, (_, i) => <circle key={i} data-effort-dot="" cx={12 + (i - (dots - 1) / 2) * 4} cy="22" r="1.5" fill="#fff" stroke={EDGE} strokeWidth=".5" />)}
    </svg>
  );
}

/**
 * ♊ NEONFIX (J, 10 Dec: "make icons apart of a art library … the variation i choose should become the representative
 * one in my library of icons/emojis from now on"): each of the four is drawn through the icon library (`chosen.tsx`):
 * the option and variation J picked in Library → Icons, else the icon above exactly as it shipped (`BUILT`).
 */
/**
 * ♊ NEONFIX2: a model's mark is drawn through the icon library too (Library → Icons → Model marks). Until J picks
 * one it is the mark above, exactly. One he picked keeps the effort dots under it, and the same marks on it for the
 * checks (`data-icon="model"`, the kind, the effort).
 */
const NoBuilt = () => null;
export function ModelIcon({ kind, effort, size = 16, title, style }: P & { kind: ModelKind; effort?: string }) {
  const shown = useChosen(modelSlot(kind));
  if (!shown) return <BuiltModel kind={kind} effort={effort} size={size} title={title} style={style} />;
  if (shown.option.kind === "built") return <span data-icon-chosen="built" data-icon-variant={shown.variant} style={{ display: "inline-flex", filter: filterOf(shown.variant) || undefined }}><BuiltModel kind={kind} effort={effort} size={size} title={title} style={style} /></span>;
  const dots = EFFORT_DOTS[(effort ?? "").trim().toLowerCase()] ?? 0;
  const face = Math.round(size * (dots ? 0.8 : 1));
  return (
    <span data-icon="model" data-model-kind={kind} data-model-effort={dots || undefined} style={{ position: "relative", display: "inline-flex", justifyContent: "center", width: size, height: size, ...style }}>
      <OptionIcon option={shown.option} variant={shown.variant} size={face} title={title} Built={NoBuilt} />
      {dots ? (
        <svg aria-hidden width={size} height={Math.round(size / 6)} viewBox="0 20 24 4" style={{ position: "absolute", left: 0, bottom: 0, overflow: "visible" }}>
          {Array.from({ length: dots }, (_, i) => <circle key={i} data-effort-dot="" cx={12 + (i - (dots - 1) / 2) * 4} cy="22" r="1.5" fill="#fff" stroke={EDGE} strokeWidth=".5" />)}
        </svg>
      ) : null}
    </span>
  );
}
/** The four marks as the library's shelf shows them (no effort). */
export const BUILT_MODEL = {
  opus: (p: P) => <BuiltModel kind="opus" {...p} />,
  sonnet: (p: P) => <BuiltModel kind="sonnet" {...p} />,
  fable: (p: P) => <BuiltModel kind="fable" {...p} />,
  haiku: (p: P) => <BuiltModel kind="haiku" {...p} />,
} as const;

/** 📚 The Library's teal tree (drawn in `modlib/LibraryView.tsx` until ♊ NEONFIX2 brought it into the library it opens). */
export const LIB_ICON_COLOUR = "#31e3d2";
export function BuiltLibrary({ size = 22, title, style }: P) {
  return (
    <svg data-icon="library" width={size} height={size} viewBox="0 0 24 24" role={title ? "img" : undefined} aria-hidden={title ? undefined : true} style={{ display: "block", ...style }}>
      {title ? <title>{title}</title> : null}
      <rect x="2.5" y="3" width="7" height="5.5" rx="1.4" fill={LIB_ICON_COLOUR} stroke={EDGE} strokeWidth=".9" />
      <path d="M6 8.5v9.5h5M6 12.5h5" fill="none" stroke={LIB_ICON_COLOUR} strokeWidth="1.8" strokeLinecap="round" />
      <rect x="11.5" y="9.6" width="10" height="5.2" rx="1.3" fill="#ffcf3a" stroke={EDGE} strokeWidth=".9" />
      <rect x="11.5" y="15.6" width="10" height="5.2" rx="1.3" fill="#ff5fa2" stroke={EDGE} strokeWidth=".9" />
    </svg>
  );
}
export function LibraryIcon(p: P) { return <ChosenIcon slot="library" Built={BuiltLibrary} {...p} />; }

export const BUILT = { files: BuiltFiles, pictures: BuiltPictures, questions: BuiltQuestions, iterations: BuiltIterations } as const;
export function FilesIcon(p: P) { return <ChosenIcon slot="files" Built={BuiltFiles} {...p} />; }
export function PicturesIcon(p: P) { return <ChosenIcon slot="pictures" Built={BuiltPictures} {...p} />; }
export function QuestionsIcon(p: P) { return <ChosenIcon slot="questions" Built={BuiltQuestions} {...p} />; }
export function IterationsIcon(p: P) { return <ChosenIcon slot="iterations" Built={BuiltIterations} {...p} />; }

export const ICONS = { files: FilesIcon, pictures: PicturesIcon, questions: QuestionsIcon, iterations: IterationsIcon } as const;
export type IconKind = keyof typeof ICONS;
