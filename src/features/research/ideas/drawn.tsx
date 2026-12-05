/** The two pictures the icon set has none for, drawn in its style (24 box, 2px round line). */
function Drawn({ size, d }: { size?: number; d: string }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
}

/** A jointed leg from the body to a planted foot. */
export const SpiderLeg = ({ size }: { size?: number }) => <Drawn size={size} d="M2 17a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0M7 14l4-11 6 6 3 12M11 3h.01M17 9h.01" />;

/** A spider hanging on its dragline. */
export const CableDown = ({ size }: { size?: number }) => <Drawn size={size} d="M12 2v9M12 14a3 3 0 1 0 0 .1M9 13 5 10M9 16l-5 1M10 19l-3 3M15 13l4-3M15 16l5 1M14 19l3 3" />;
