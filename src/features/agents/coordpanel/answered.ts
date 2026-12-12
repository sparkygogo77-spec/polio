/**
 * 🎡 WHEELBACK (J, 12 Dec 2026: "move the indicator below it to the question thing you just made"): how many of J's sent
 * prompts their chats have answered. The C-Panel's line counts them (MessageVoid); the Questions page's key shows them.
 */
import { create } from "zustand";
export const useAnswered = create<{ done: number; of: number }>(() => ({ done: 0, of: 0 }));
export const setAnswered = (done: number, of: number) => { const s = useAnswered.getState(); if (s.done !== done || s.of !== of) useAnswered.setState({ done, of }); };
