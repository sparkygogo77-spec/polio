/**
 * ⭐ RATEPANEL (J, 15 Dec 2026, note 27: "make the option boxes icons in this scenario its representing things in the
 * animation map like its idle, hurt death etc"): the icon of an option's move, by its clip name; "" when it has none.
 */
const ICONS: [RegExp, string][] = [
  [/death|die|dead/i, "💀"], [/hurt|hit|damage|flinch/i, "💢"], [/idle|stand|rest|breath/i, "🧍"],
  [/attack|bite|slash|strike|swing|punch/i, "⚔️"], [/run|sprint|charge/i, "🏃"], [/walk|step/i, "🚶"],
  [/jump|leap|hop/i, "⤴️"], [/fly|flap|glide|hover/i, "🕊️"], [/swim/i, "🌊"], [/spawn|emerge|rise/i, "✨"],
  [/sleep|lie/i, "💤"], [/eat|graze/i, "🍖"], [/roar|call|howl|scream/i, "📣"], [/shoot|fire|blast|beam/i, "💥"],
  [/reload/i, "🔄"], [/aim|ads|sight/i, "🎯"],
];
export function clipIcon(clip: string | undefined): string {
  if (!clip) return "";
  for (const [re, icon] of ICONS) if (re.test(clip)) return icon;
  return "";
}
