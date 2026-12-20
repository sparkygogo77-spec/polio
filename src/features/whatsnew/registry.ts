/**
 * What's new: one line per feature a person can find on screen.
 *
 * J (2026-10-25): a feature that lands should be pointed out the first time
 * he opens the Builder after the update that brings it. Every feature PR adds
 * its line here (AGENTS.md says so). An entry whose control is not on screen
 * is skipped quietly, and shown later when its panel opens.
 *
 * Pure: no React, no store, so `tests/whats-new.mjs` imports it directly.
 */

export interface WhatsNewEntry {
  /** Stable for ever: a browser remembers it has seen this id. */
  id: string;
  /** The control to point at: a selector, or a function that finds it. */
  find: string | (() => Element | null | undefined);
  /** One short line in J's words, said after "New: ". */
  text: string;
  /** The PR (or commit) that brought it. */
  since: string;
}

export const WHATS_NEW: WhatsNewEntry[] = [
  { id: "groupchat-v2-vertical-cascade", find: "[data-allinone-cpanel]", text: "Group Chat V2: vertical chronological tasklists + coordinator status, toggleable status triggers, 10-color font palettes, reverse char cascade, grouped 1-line notes & context chips (OG hover notes retired)", since: "astra/groupchatv2" },
  { id: "gunview-3p-hands-ads-eggs", find: "[data-held-tools]", text: "Gun View 3P: stacked ±10% box clicks, fixed 1P hand grip + One-Handed (1H) toggle, reload-while-ADS with shake, 3P slide with gun, full held Design Lab tuning, auto-hotbar & 8 night mob spawn eggs", since: "astra/gunview3p" },
  { id: "skele-bones-mob-deaths", find: "[data-ballistics-toggle]", text: "Destructible skeleton bone-by-bone physics (ribs, skull, wall-slam & explosion bone piles) + unique deaths for all natural mobs", since: "codex/skelebones" },
  { id: "grouphub-unified-chat", find: "[data-allinone-cpanel]", text: "Unified Group Chat hub: live thinking/status lines, collapsible chat panes, compact 1–2 line questions, and 5-color numbered notes", since: "codex/grouphub" },
  { id: "chipdirt-grass-interior", find: "[data-ballistics-toggle]", text: "Chipped grass blocks now expose brown dirt inside carved layers and lower debris shards instead of repeating grass stripes", since: "codex/chipdirt" },
  { id: "slide-feel-anim-fov", find: "[data-left-physics-rail]", text: "Smooth 1P slide hand animation (left hand drops, gun extends & cants), zero walk-bob, Start/Peak/End FOV curve, and hipfire spread inside 🏃 Move", since: "codex/slidefeel" },
  { id: "cross-model-usage-chart", find: "[data-allinone-cpanel]", text: "Cross-Model Live Usage Chart in C-Panel Usage: compare Neon, Astra Med/High, Opus, and Fable with one-click filters", since: "codex/modelusage" },
  { id: "sandui-magnetic-doom", find: "[data-sandui-edit-folder]", text: "Magnetic C-Panel rail buttons (including permanent green Doom), right-click pin/rate/remove, and collapsible bottom Edit folder", since: "codex/sandui" },
  { id: "ads-sight-breathing", find: "[data-held-tools]", text: "Centered ADS sights across stretched parts and smooth natural figure-8 breathing that steadies on aim", since: "codex/sightbreath" },
  { id: "game-impact-chips", find: "[data-ballistics-toggle]", text: "Real mc-allin sub-voxel block chipping, flying 3D debris shards, and live gun feel sliders (kick, flash, hand X/Y/Z)", since: "codex/gameimpact" },
  { id: "water-spawn-rating", find: "[data-anvil-bar]", text: "Dry-land spawning (never underwater), solid block collision, and clean right-hand rating target", since: "codex/waterfix" },
  { id: "left-physics-panels", find: "[data-left-physics-rail]", text: "Move (Slide), Speed (Speedster) & Ring powers now live on the left rail (max 2 panels open at top-right)", since: "codex/leftpanels" },
  { id: "unified-gun-tabs", find: "[data-ballistics-toggle]", text: "Single 3-tab Gun Panel (Fire / Ballistics / Feel) plus proportional ±10% box buttons on the Anvil", since: "codex/unifiedgun" },
  { id: "portal-shield-reflect", find: "[data-mod-physics]", text: "Place linked momentum portals and reflect bullets off Hard-Light shields inside Mod Physics", since: "codex/portalreflect" },
  { id: "attach-rate-13", find: "[data-anvil-bar]", text: "Rate all 13 individual gun attachments 1–10 on the Anvil and hide ≤4/10 models in one click", since: "codex/attachrate" },
  { id: "cpanel-group-default", find: "[data-allinone-cpanel]", text: "All Group Chat is now default with embedded open Questions, per-run tokens, and live Neon/Astra tasklist dots", since: "codex/cpanelpolish" },
  { id: "tree-rip-powerslam", find: "[data-mod-physics]", text: "Uproot/fell trees, throw spinning axes, and carve 3-mode Power Landing trenches (Stop/Dissolve/Plough)", since: "codex/treerip+powerslam" },
  { id: "mod-physics-panel", find: "[data-mod-physics]", text: "Toggle Titanfall Slide, Speedster Time-Slow, Water Running, 16-Seg Verlet Rope, or drop a Black Hole", since: "codex/modphysics" },
  { id: "anvil-preview-cycle", find: "[data-anvil-spin]", text: "Smooth animated Float Attachments with part spin + full Preview Cycle (float, reload, drop & pickup)", since: "codex/ragdolllimb" },
  { id: "ballistics", find: "[data-ballistics-toggle]", text: "Pick Semi, Burst or Auto and drag the RPM cap for this gun", since: "codex/ballistics" },
  { id: "sandbox-super-speed", find: "[data-super-speed]", text: "Turn on Super Speed here for this Play session", since: "codex/ballistics" },
  { id: "hotbarinv", find: "[data-play-hotbar]", text: "Press E for inventory, 1–9 to equip a slot, and Q to drop a model.", since: "codex/hotbarinv" },
  { id: "recoilpart", find: "[data-anvil-finish]", text: "Preview gun finishes, pick a part to count its boxes, or attach an image to a note", since: "codex/recoilpart" },
  {
    id: "neon-anvil-gun-swap",
    find: "[data-anvil-bar]",
    text: "Guns only: swap guns live on the anvil (‹ / › or Models here), float attachments, and inspect parts in one click",
    since: "neon-anvil-gun-swap",
  },
  {
    id: "neon-cpanel-allinone",
    find: "[data-allinone-cpanel]",
    text: "Draggable Command Hub: drag boxes to reorganize, watch live running LLMs at the top, and track all-model quotas",
    since: "neon-cpanel-allinone",
  },
  {
    id: "neon-conversation-switch",
    find: "[data-notes-conversation]",
    text: "Switch directly between ⚡ NEON, ✦ Astra A1, and Group Chat with live numbered note replies",
    since: "neon-conversation-switch",
  },
  {
    id: "neon-held-scale",
    find: "[data-held-tools]",
    text: "Held View part scaler now adjusts Length, Thickness, and Height (including vertical grips) with clean wrapping controls",
    since: "neon-held-scale",
  },
  {
    id: "c96-sandbox-news",
    find: "[data-topbar-news]",
    text: "Replay recent updates from the ⋯ menu, even with the sandbox open",
    since: "c96-sandbox-news",
  },
  {
    id: "parts-bind",
    find: "[data-instance-row]",
    text: "A part that is a component says so: edit the component and they all follow, or change just this one",
    since: "parts-bind",
  },
  {
    id: "export",
    find: () => [...document.querySelectorAll("[cmdk-item]")].find((el) => el.textContent?.includes("Export…")),
    text: "Export: the site as a Next.js + Tailwind app, exact look or clean code, as a zip or to its repo",
    since: "#412",
  },
  {
    id: "variations",
    find: "[data-variations-open]",
    text: "Make variations: better versions of this site, each a copy, beside the original",
    since: "#411",
  },
  {
    id: "idea",
    find: "[data-offer-idea]",
    text: "Start from an idea: say what the site is, and Claude plans it from catalogue parts",
    since: "#406",
  },
  {
    id: "system-tab",
    find: '[data-side-panel] [aria-label="System"]',
    text: "The System tab: this site's tokens and components in one place",
    since: "#398",
  },
  {
    id: "house-style",
    find: "[data-house-toggle]",
    text: "House style: one look every site can share; a change here reaches them all",
    since: "#408",
  },
  {
    id: "move",
    find: () => document.querySelector("[data-side-panel] [data-move-up]")?.parentElement,
    text: "Move up and Move down: trade places with the part beside it, what it holds with it",
    since: "#393",
  },
  {
    id: "hover",
    find: '[data-part-section="hover"] > [data-section-head]',
    text: "Hover: what this part does under the pointer, captured or set by you",
    since: "#395",
  },
  {
    id: "wheel-move-hover",
    find: () => document.querySelector('[data-tray-item="move-up"]')?.closest("[data-tray]"),
    text: "Move and Hover are on the wheel too, in its tray",
    since: "#402",
  },
  {
    id: "builds-start",
    find: "[data-start-row]",
    text: "Start something: import a site, start from an idea, make variations, a blank site, or the agents, from Builds",
    since: "builds-home",
  },
  {
    id: "builds-status",
    find: "[data-site-status]",
    text: "Each site's card says where it is live, its last export, which style it uses, its copies, and the agents on it",
    since: "builds-home",
  },
  /* The PR number is not known when the branch is pushed: "agents-entry" stands in for it. */
  {
    id: "agents",
    find: "[data-agents-button]",
    text: "Agents: the green key opens the coordinator's panel on the left of the board; the board stays whole beside it",
    since: "agents-entry",
  },
  {
    id: "ask-agents",
    find: '[data-tray-item="ask-agents"]',
    text: "Ask agents about this part: change it, suggest features, check security, build its backend, explain",
    since: "agents-entry",
  },
];

/**
 * The entry's control, if it is on screen: there, drawn, and inside the
 * window. Never throws: a bad selector or a finder that breaks is a control
 * that is not here.
 */
export function onScreen(entry: Pick<WhatsNewEntry, "find">, root: Pick<Document, "querySelector"> = document): Element | null {
  let el: Element | null | undefined = null;
  try {
    el = typeof entry.find === "string" ? root.querySelector(entry.find) : entry.find();
  } catch {
    return null;
  }
  if (!el || typeof (el as Element).getBoundingClientRect !== "function") return null;
  const r = el.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return null;
  if (r.bottom <= 0 || r.right <= 0 || r.top >= window.innerHeight || r.left >= window.innerWidth) return null;
  const seen = (el as Element & { checkVisibility?: (o: object) => boolean }).checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true });
  return seen === false ? null : el;
}
