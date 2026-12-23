"use client";
/**
 * 🗃 ANIMGROUP (J, 2 Dec 2026: "i would expect my first person stuff in the feed"): the First person card, on the Feed
 * and on Animations. It lists the first-person lab's clips (read from the lab's own clip files, never changed here) and
 * each one opens /fplab on that clip.
 */
import { Flashlight } from "lucide-react";
import lanternCharge from "@/features/fplab/clips/lantern-charge.json";
import ringConstruct from "@/features/fplab/clips/ring-construct.json";
import { FeelSwitch } from "@/features/playtest/feel/FeelSwitch";

type ClipLite = { id: string; name: string; item: string; takes: { id: string; label: string }[] };
export const FP_CLIPS: ClipLite[] = [lanternCharge as unknown as ClipLite, ringConstruct as unknown as ClipLite];
export const fpHref = (clip: string, take?: string) => `/fplab?clip=${encodeURIComponent(clip)}${take ? `&take=${encodeURIComponent(take)}` : ""}`;
/** The lab clips that belong to an item model ("dark_lantern", "ring"…), matched by its name. */
export const fpClipsFor = (itemName: string) => {
  const k = itemName.toLowerCase().replace(/[^a-z]/g, "");
  return FP_CLIPS.filter((c) => { const i = c.item.replace(/[^a-z]/g, ""); return k.includes(i) || i.includes(k); });
};

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)";
const SANS = "Inter, system-ui, sans-serif";

/** One row per clip: its name and takes; a press opens the lab on it. */
export function FpClipLinks({ clips, tint }: { clips: ClipLite[]; tint: string }) {
  return (
    <span style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {clips.map((c) => (
        <a key={c.id} data-fp-clip={c.id} href={fpHref(c.id)}
          style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 10px", borderRadius: 9, border: `1px solid ${EDGE}`, background: "rgba(0,0,0,.25)", color: INK, textDecoration: "none", font: `700 13px ${SANS}` }}>
          <Flashlight size={13} style={{ color: tint, flex: "none" }} />
          <span style={{ flex: 1, minWidth: 0 }}>{c.name}</span>
          <span style={{ color: DIM, font: `500 11px ${SANS}` }}>{c.takes.length} takes</span>
        </a>
      ))}
    </span>
  );
}

/** The card: "First person", the lab's clips, and the lab itself. */
export function FirstPersonCard({ tint, where }: { tint: string; where: "feed" | "animations" }) {
  return (
    <div data-fp-card={where} style={{ display: "flex", flexDirection: "column", gap: 8, padding: 10, borderRadius: 12, border: `1px solid ${EDGE}`, background: "rgba(10,8,26,0.5)", color: INK, minWidth: 0 }}>
      <span style={{ display: "flex", alignItems: "center", gap: 8, font: `800 14px ${SANS}` }}><Flashlight size={16} style={{ color: tint }} />First person</span>
      <span style={{ color: DIM, font: `500 11px ${SANS}` }}>{FP_CLIPS.length} clips · held in your hand, 1st and 3rd person</span>
      <FpClipLinks clips={FP_CLIPS} tint={tint} />
      {/* 🌪 PLAYFEEL2: motion comfort, kept for every Play (the play lab, the sandbox's Play, this lab). */}
      <FeelSwitch />
    </div>
  );
}
