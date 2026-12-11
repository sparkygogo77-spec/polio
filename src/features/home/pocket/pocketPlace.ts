/** 🏠 HOMEHUB5: a Pocket's button stays on screen whatever the window's size (pure, for the checks). */
export const clampTo = (x: number, y: number, w: number, h: number, size = 40) => ({ x: Math.round(Math.min(Math.max(4, x), Math.max(4, w - size - 4))), y: Math.round(Math.min(Math.max(4, y), Math.max(4, h - size - 4))) });
