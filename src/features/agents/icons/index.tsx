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

export function FilesIcon({ size = 24, title, style }: P) {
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

export function PicturesIcon({ size = 24, title, style }: P) {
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

export function QuestionsIcon({ size = 24, title, style }: P) {
  const c = ICON_COLOUR.questions, gid = React.useId().replace(/:/g, "");
  return (
    <svg data-icon="questions" width={size} height={size} viewBox="0 0 24 24" role={title ? "img" : undefined} aria-hidden={title ? undefined : true} style={{ display: "block", ...style }}>
      {title ? <title>{title}</title> : null}
      <defs><radialGradient id={`${gid}-q`} cx="35%" cy="30%" r="75%"><stop offset="0" stopColor="#ffe29a" /><stop offset=".6" stopColor={c} /><stop offset="1" stopColor="#c97800" /></radialGradient></defs>
      <circle cx="12" cy="12" r="9.6" fill={`url(#${gid}-q)`} stroke={EDGE} strokeWidth=".9" />
      <ellipse cx="9" cy="6.6" rx="4" ry="2" fill="#fff" opacity=".4" />
      <path d="M9.1 9.3a3 3 0 0 1 5.8.9c0 2-2.9 2.4-2.9 4.3" fill="none" stroke="#3a1f00" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12" cy="17.6" r="1.3" fill="#3a1f00" />
    </svg>
  );
}

/** The three in one: a sphere (left), a cone (back), a cube (right), one colour family. */
export function IterationsIcon({ size = 24, title, style }: P) {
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

export const ICONS = { files: FilesIcon, pictures: PicturesIcon, questions: QuestionsIcon, iterations: IterationsIcon } as const;
export type IconKind = keyof typeof ICONS;
