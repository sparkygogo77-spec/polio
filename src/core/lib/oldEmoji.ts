/**
 * 🔄 TOPUPDATE (13 Dec 2026): J's PC is Windows 10, whose emoji font stops at Emoji 12 (2019). Anything newer draws as an
 * empty box (the Interfaces key did, in every picture he sent). Measured on his PC: 28 of the 1,240 used in the Builder
 * and by its chats. Words written here use older ones (tests/topupdate.mjs holds that); a chat's own emoji, which comes
 * from the PC, goes through `shown`. Import-free.
 */
const SWAP: Record<string, string> = {
  "🪟": "🖥️", "🪡": "🧵", "🪶": "🕊️", "🪪": "🏷️", "🪧": "📌", "🛞": "⚙️", "🫥": "👤", "🫀": "❤️", "🪄": "🎩", "🪭": "🎴",
  "🫐": "🔵", "🪻": "🌸", "🪦": "⚰️", "🦬": "🐂", "🪲": "🐞", "🪳": "🦗", "🪰": "🦟", "🪙": "💰", "🪛": "🔧", "🪞": "🖼️", "🪵": "🌲",
  "🛝": "🎢", "🪽": "🕊️", "🫳": "✋", "🪜": "🧗", "🪢": "🧶", "🦣": "🐘", "🪝": "🎣",
};
/** Emoji 13 and newer, as blocks, for one that is not in the list yet. */
const isNew = (c: number) => (c >= 0x1fa74 && c <= 0x1fa77) || (c >= 0x1fa7b && c <= 0x1fa7f) || (c >= 0x1fa83 && c <= 0x1fa8f) || (c >= 0x1fa96 && c <= 0x1faff) || (c >= 0x1f6d6 && c <= 0x1f6df) || (c >= 0x1f6fb && c <= 0x1f6ff) || c === 0x1f90c || c === 0x1f972 || c === 0x1f977 || c === 0x1f978 || c === 0x1f979 || c === 0x1f9a3 || c === 0x1f9a4 || (c >= 0x1f9ab && c <= 0x1f9ad) || c === 0x1f9cb || c === 0x1f9cc || c === 0x1f7f0;
export const tooNew = (text: string): string[] => [...text].filter((ch) => isNew(ch.codePointAt(0)!));
/** The emoji as this PC can draw it: itself, its older twin, or a plain dot. */
export const shown = (emoji: string): string => { const ch = [...emoji][0]; return ch && isNew(ch.codePointAt(0)!) ? SWAP[ch] ?? "🔹" : emoji; };
