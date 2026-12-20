"use client";
/**
 * 🧭 SANDUI (J, 11 Dec, on the New mob page: "i need this new mob page and pages like this to be within the sandbox as an
 * interface, this will be a builder interface, but i access it within the sandbox … for new features like this i should
 * see where as a project it is accessed from like an interface and a button should take me to it open in the sandbox").
 *
 * The interfaces the sandbox can pop up, each with where it lives: in the Builder (how he reaches it there) and in the
 * sandbox project. A new Builder page joins the sandbox by one entry here.
 */
import * as React from "react";
import { requestRound } from "@/features/previews/rounds";
import type { HeldItem } from "../../play/hotbar";
import type { Wide } from "../pane/panels";

const MobConsole = React.lazy(() => import("@/features/mobmaker/MobConsole").then((m) => ({ default: m.MobConsole })));
const SizeChart = React.lazy(() => import("@/features/sizechart/SizeChart").then((m) => ({ default: m.SizeChart })));
const BuilderQuestions = React.lazy(() => import("./Questions").then((m) => ({ default: m.BuilderQuestions })));
const DayPanel = React.lazy(() => import("./DayPanel").then((m) => ({ default: m.DayPanel })));
const LightPanel = React.lazy(() => import("@/features/models/light/LightPanel").then((m) => ({ default: m.LightPanel })));
const SandQuestions = React.lazy(() => import("./SandQuestions").then((m) => ({ default: m.SandQuestions })));

import { openTree } from "@/features/animmap/tree/store";

export type Iface = {
  revision?: number;
  id: string;
  name: string;
  emoji: string;
  colour: string;
  /** how he reaches it in the Builder */
  builder: string;
  /** where it sits in the sandbox project */
  sandbox: string;
  /** one of the big tools that already pull over the sandbox's left side (they open there, not as a pop-up) */
  wide?: Wide;
  /** 🌳 ANIMTREE: it stands in the world itself, no window */
  run?: () => void;
  /** whether it has a sandbox version of its own once dropped in (else the same page shows in both) */
  ownVersion?: boolean;
  size?: { w: number; h: number };
  render?: (p: { equip: (item: HeldItem) => boolean; owner: "builder" | "sandbox"; close: () => void; look: (id: string) => void; /** ❓ SANDQ: a member does a clip now */ play: (id: string, clip: string) => void }) => React.ReactNode;
};

const Singe = React.lazy(() => import("@/features/singe/Singe"));

const ChatPreviews = React.lazy(() => import("@/features/previews/TestServers"));

export const IFACES: Iface[] = [
  {
    id: "chat-previews", name: "Sandbox rounds", emoji: "🖥️", colour: "#89dfc5",
    builder: "C › Messages › Sandbox rounds",
    sandbox: "Sandbox › Interfaces › Sandbox rounds",
    size: { w: 580, h: 400 }, render: ({close}) => <ChatPreviews close={close} />,
  },
  {
    id: "wounds", name: "Shoot mobs", emoji: "🎯", colour: "#ffcf90",
    builder: "C › Messages › Shoot mobs", sandbox: "Play in first person with moving creatures",
    run: () => requestRound("wounds"),
  },
  {
    id: "doom", name: "Doctor Doom", emoji: "🎭", colour: "#74efae",
    builder: "Builder › Sandbox › Interfaces › Doctor Doom", sandbox: "Try the four powers, flight and the mask",
    run: () => { window.dispatchEvent(new Event("builder-doom")); },
  },
  {
    id: "singe", name: "Singed", emoji: "🔥", colour: "#ffab69",
    builder: "Builder › Sandbox › Interfaces › Singed",
    sandbox: "Sandbox › Interfaces › Singed",
    size: { w: 590, h: 610 },
    render: () => <Singe />,
  },
  {
    id: "mob", name: "New mob", emoji: "🧬", colour: "#c084fc",
    builder: "Builder › Home › Lanterns › New › Mob (its own tab)",
    sandbox: "Sandbox › Interfaces › New mob",
    size: { w: 760, h: 620 },
    render: ({ close }) => <MobConsole onClose={close} />,
  },
  {
    /* 📏 SIZECHART: every mob at true size beside who kills whom; a size changed over the world is worn in it at once */
    id: "mobs", name: "Size chart", emoji: "📏", colour: "#ffcf5d",
    builder: "Builder › Home › All pages › Size chart (its own tab)",
    sandbox: "Sandbox › Interfaces › Size chart",
    size: { w: 1080, h: 660 },
    render: () => <SizeChart />,
  },
  {
    id: "questions", name: "Questions", emoji: "❓", colour: "#ffd166",
    builder: "Builder › C-Panel › To look at › picture rounds",
    sandbox: "Sandbox › Interfaces › Questions (its own, separate from the Builder's)",
    ownVersion: true,
    size: { w: 720, h: 600 },
    render: ({ owner, look, play, equip }) => (owner === "sandbox" ? <SandQuestions equip={equip} look={look} play={play} /> : <BuilderQuestions />),
  },
  {
    /* 🔨 ANVILFORGE: the real sun's hour */
    id: "sun", name: "Sun", emoji: "☀️", colour: "#ffd166",
    builder: "Builder › Home › any model › Sandbox",
    sandbox: "Sandbox › Interfaces › Sun",
    size: { w: 400, h: 190 },
    render: () => <DayPanel />,
  },
  {
    /* 💎 LIGHTLAB: traced light, the split view, lamps and lava to move, the new blocks */
    id: "light", name: "Light", emoji: "💎", colour: "#7fe8ff",
    builder: "Builder › Home › any model › Sandbox",
    sandbox: "Sandbox › Light (its key in the bar), or Interfaces › Light",
    size: { w: 430, h: 640 },
    render: () => <LightPanel />,
  },
  { id: "animtree", name: "Animation map in the world", emoji: "🌳", colour: "#46e6ff", builder: "Builder › Home › any model › Sandbox", sandbox: "Walk along the Godzilla and T-rex fight, in this world", run: () => openTree() },
  { id: "bull", name: "Rage Bull lab", emoji: "🐂", colour: "#ff3b3b", builder: "Builder › Home › Rage Bull", sandbox: "Sandbox › tools (left side)", wide: "bull" },
  { id: "animmap", name: "Animation map", emoji: "🕸️", colour: "#9fa8ff", builder: "Builder › Home › Animation map", sandbox: "Sandbox › tools (left side)", wide: "animmap" },
];

export const ifaceOf = (id: string) => IFACES.find((x) => x.id === id) ?? null;
