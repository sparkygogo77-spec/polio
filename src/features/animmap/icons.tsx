/**
 * The animation map's icons, one per motion, the same on every model (J line 1); the model's own get theirs (line 2).
 * 🏠 HOMEHUB: shared with Home's creature cards, whose move buttons wear the same icons (J, 10 Dec: "make buttons
 * icons/emojis the same as in our animations map").
 */
import * as React from "react";
import {
  ArrowDownToLine, ArrowRightToLine, Bird, Boxes, Bug, ChevronsRight, Drumstick, Footprints, Hand, HeartCrack, Megaphone, Moon, MoveUpRight,
  Pause, Rabbit, Repeat, RotateCw, Send, Skull, Sparkles, Spline, Swords, TrendingUp, Utensils, Waves, Wind, Zap,
} from "lucide-react";

export const ANIM_ICONS: Record<string, React.ComponentType<{ size?: number; style?: React.CSSProperties }>> = {
  idle: Pause, walk: Footprints, run: Wind, eat: Utensils, attack: Swords, hurt: HeartCrack, sleep: Moon, swim: Waves, turn: RotateCw,
  "pick-up": Hand, use: Zap, "walk-bob": Footprints,
  charge: Zap, construct: Boxes, web: Spline, swing: Spline, slingshot: MoveUpRight, zip: ArrowRightToLine, slam: ArrowDownToLine, grab: Hand, throw: Send,
  death: Skull, bound: Rabbit, brood: Bug, ram: ChevronsRight,
  roar: Megaphone, bite: Drumstick, move: Repeat,
  /* 🦕 MODELFLOOR: the live map's families that had no icon. */
  fly: Bird, climb: TrendingUp, groom: Sparkles,
};

export const IconOf = ({ icon, size = 18, colour }: { icon: string; size?: number; colour: string }) => { const I = ANIM_ICONS[icon] ?? Repeat; return <I size={size} style={{ color: colour }} />; };
