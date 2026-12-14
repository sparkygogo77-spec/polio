/**
 * 🌳 ANIMTREE (J, 13 Dec 2026: "the circles should be icons representing unfinished models to come that are universal across
 * mobs to representing the exact same action, fleeing, eating, killing, foraging, no small things like walking or running").
 * One picture per action, the same on every mob, drawn as blocks: the world stands them up, the bar draws them flat.
 */
import type { ActionId } from "./treeRules";

export type Action = { id: ActionId; name: string; colour: string; /** the small moves that belong in it */ inside: string[]; px: string[] };
export const ACTIONS: Record<ActionId, Action> = {
  fleeing: { id: "fleeing", name: "Fleeing", colour: "#5dd6ff", inside: ["walk", "run", "turn"], px: [
    ".......##..", ".......##..", "..######...", ".#..##..#..", "....##...#.", "....##.....", "...####....", "..##..##...", ".##....##..", "##......#..", ".......##.."] },
  hiding: { id: "hiding", name: "Hiding", colour: "#7be08a", inside: ["walk", "turn", "idle"], px: [
    "...........", "...#...#...", "..###.###..", ".#########.", ".##.###.##.", "###.###.###", "###########", "###########", "###########", ".....#.....", ".....#....."] },
  eating: { id: "eating", name: "Eating", colour: "#ffb35c", inside: ["bite", "chew", "tear"], px: [
    "......####.", ".....######", ".....######", "....#######", "....######.", "...#####...", "...###.....", "..##.......", "###........", "###........", ".#........."] },
  killing: { id: "killing", name: "Killing", colour: "#ff6b6b", inside: ["attack", "hold", "finish"], px: [
    "..#######..", ".#########.", "###########", "#..##.##..#", "#...#.#...#", "##.##.##.##", ".####.####.", "..#######..", "..#.#.#.#..", "..#.#.#.#..", "..........."] },
  foraging: { id: "foraging", name: "Foraging", colour: "#c8e06a", inside: ["walk", "sniff", "graze"], px: [
    "......##...", ".....####..", "..##.###...", ".####.#....", "..###.#....", "....#.#.##.", ".....##.###", "......#####", "......#.##.", "......#....", "...#######."] },
};
/** The lit squares of a picture: [across, up] from its middle foot. */
export const squares = (a: Action): [number, number][] => a.px.flatMap((row, y) => [...row].flatMap((c, x) => (c === "#" ? [[x - 5, 10 - y] as [number, number]] : [])));
/** An action's picture as one SVG path, 11 by 11. */
export const flat = (a: Action) => squares(a).map(([x, y]) => `M${x + 5} ${10 - y}h1v1h-1z`).join("");
