/**
 * What's new: one line per feature a person can find on screen.
 *
 * J (2026-10-25): a feature that lands should be pointed out the first time
 * he opens the Builder after the update that brings it. Every feature PR adds
 * its line here (AGENTS.md says so). The summary includes off-screen controls too.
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
  { id:"c223-workspace-bmw-hud-router",find:"[data-topbar-pages]",text:"Connected C-Panel + Local Builder Workspace (/workspace) with 5 workspace layouts, Live Call & Multi-Coordinator Parallel Router dock, 2022 BMW 540i ultrawide screen & Android Auto emulator, universal PC Benchmark HUD, and opt-in global Ctrl+M in Polio Helper.",since:"C223_WORKSPACE" },
  { id:"panel-five-fixes",find:"[data-allinone-cpanel]",text:"In the C-Panel's line a picture stays in one piece where you put it, and Ctrl+A takes the note you are in (press again for all). Right-press a heading, a name or a chat's title to colour only that, and Ctrl+Z takes colours and fonts back. All chats has more room for the chats.",since:"PANELFIVE" },
  { id:"c220-month-recovery-saber-rpg-mirror-cpanel",find:"[data-topbar-pages]",text:"3D Lightsaber Physics Lab, Spell Trainer NPC, App/POS 1-to-1 Mirror, C-Panel voice/All-in-One/zoom/fonts, smooth 7-clip guns, and 331 Anatomy citations.",since:"C220_RECOVERY" },
  { id:"chatpost-message-box",find:"[data-allinone-cpanel]",text:"Open an Antigravity chat in All chats and the terminal line at the bottom sends to it, with your pictures, chips and marks, see your message pop up in the chat, and watch it turn from Waiting to Seen. Neon reads it on its next turn.",since:"CHATPOST" },
  { id:"c219-allchats-pills-and-nested-agents",find:"[data-allinone-cpanel]",text:"All chats now collapses consecutive tool calls into one Antigravity-style status pill showing focus, step count, and elapsed time (click to expand every command/file/edit), with spawned child agents looping right underneath as collapsible one-line live status rows (run Update Polio Helper once).",since:"C219_PILLS_AGENTS" },
  { id:"c219-anatomy-11-system-tabs",find:"[data-topbar-pages]",text:"Adult Human Anatomy 3D now has dedicated floating Research tabs for all 11 body systems (solo any system and click Study <System>), verified organ citations, full glass-shatter break physics, and clean Windows-10 icons.",since:"C219_ANATOMY_11" },
  { id:"c219-indepth-tool-calls",find:"[data-allinone-cpanel]",text:"All chats now shows real commands, file paths, line ranges, and edits in depth when you expand any Antigravity, Claude, or Codex tool call instead of generic 'Ran a command' lines (run Update Polio Helper once).",since:"C219_TOOL_DEPTH" },
  { id:"c219-live-status-and-dark-coords",find:"[data-allinone-cpanel]",text:"All chats and coordinator status lines now show what every working Claude, Codex, and Antigravity chat is actually doing with a live turn timer, and coordinators quiet for over 24 hours hide automatically (run Update Polio Helper once to load the live reader).",since:"C219_STATUS_LINES" },
  { id:"c219-ocmap-rightclick",find:"[data-topbar-pages]",text:"Right-dragging to tilt and rotate the Orange County 3D Map (and other 3D views) no longer pops open the right-click wheel.",since:"C219_OCMAP_RMB" },
  { id:"c218-join",find:"[data-topbar-pages]",text:"Antigravity chats now open and read in the C-Panel like Claude and Codex ones (update Polio Helper first). Orange County Map freeway ramps join the roads they lead to. Mod Workshop cars and boats use real boost, top speed and quarter-mile physics. Bringing a site back in keeps every part, and zips made on a Mac open.",since:"C218_JOIN" },
  { id:"c131-peep-eye",find:"[data-held-view]",text:"In your hands, a rifle with a ring sight (the M16, Galil, MP5, AN-94) comes right up to your eye when you aim, so the sight fills the middle of the view. Scoped guns, pistols and Ray Guns stay where they were. Reach in Hold position, under ADS, moves it nearer or farther.",since:"C131_PEEP" },
  { id:"c216-unified-harness-workshop-ocmap",find:"[data-topbar-pages]",text:"Unified Builder & Learning Studio release: Harness Control Center (live priority reorder, Start New Chat launcher, safe Tidy), live Helper streaming & desktop chat titles across all 3 models, Tailscale laptop remote (:3000) with 4-device pairing & Notes inbox, 837-part Human Anatomy 3D, dark North-up Orange County 3D Map (real freeway curves, shields, 305 streets & 42 city borders), full Universal Mod Workshop (Corvette V8, Civic Type R, Red BMW 335i & Speedboat with 3D bay & physics), 6-car US Vehicles lab, Circuits 3D, Heart 3D & Faults 3D.",since:"C216_UNIFIED_RELEASE" },
  { id:"c186-pixelgore-plus-sandbox",find:"[data-mod-physics]",text:"Added PixelGore+ in Crater / Mod Physics: 4×4×4 voxel torso carving exposing ribs, spine, heart, lungs & guts; 5 weapon wound shapes (Bullet, Sword Slash, Axe Cleave, Blunt Crush, Blast); weight-based corpse dragging, 4-stage decay to skeleton/dust, fire charring, water buoyancy, scavenging, gut-to-loot, and arterial bleed-out with paper clotting.",since:"C186_PIXELGORE_PLUS" },
  { id:"c181-learning-studio-anatomy-ocmap",find:"[data-topbar-pages]",text:"New 3D Learning Studio (/learn), Adult Human Anatomy 3D (/anatomy — clickable glowing blood vessel and nervous system lines with explanations), Orange County 3D Map (/oc-map — terrain elevations, live and storm rain zones, and population by all 34 cities or 86 ZIP codes), plus multi-tab floating Research Papers with sourced citations.",since:"C181_LEARNING_SWARM" },
  { id:"c161-night-land",find:"[data-part-picture]",text:"Pictures dropped on a part are always saved, and slow GIF posts and paid pictures are no longer cut off.",since:"C161_LAND" },
  { id:"c138-ads-crisp-flick",find:"[data-gun-settings-button]",text:"Aiming down sights shows more of the gun: iron sights look smaller at the back so the front post and barrel show, open notches (the STG-44) are looked through instead of blocked, and the gun flicks up to your eye and locks in. CoD Crisp is a new aiming look in Gun settings, under Aiming.",since:"C138_ADS" },
  { id:"c129-gun-settings",find:"[data-gun-settings]",text:"Every gun setting is behind one Gun settings button: hold a gun in Play and press B. Search it, reset one group at a time, and size the gun you see apart from the gun others see. The gun stays aimed while you change its sights.",since:"C129_GUNSET" },
  { id:"c129-slam-two-slides",find:"[data-slide-speeds]",text:"Slam works in the sandbox: look down and tap Shift in the air, dive while flying, or land a super jump. It digs a hole and throws the mobs near you (it does not hurt them yet). A normal slide now stops by itself in about a second; the long glide is the Frost Walker boots switch in the Movement panel, with a speed slider for each.",since:"C129_SLIDE" },
  { id:"c129-real-size-fights",find:"[data-fight-sizes]",text:"Bosses stand at their real size and walk with their own walk, and their fights land blows and end. In Fights each mob has a size box, with Real and 1,200 beside it. Every bullet counts, and shot villagers stay down for a minute.",since:"C129_FIGHT" },
  { id:"c131-chat-names-live-chart",find:"[data-notes-conversation]",text:"In the C-Panel group chat every message now carries its chat's own name (the job it is doing, with its model as a small code beside it) instead of every Opus chat reading \"Opus\". Question cards and the lane strip show real names too. In Usage, the green live chart keeps every line equally bright with only an icon at its end: point at a line, or Tab to it, to see its name.",since:"C131_NAMES_CHART" },
  { id:"c131-c118-score-hood-work-keys",find:"[data-task-line-look='expanded']",text:"Your score now goes to the model you are looking at: the Rate panel in the sandbox says \"Rating\" and its name, and the gun panel says what is in hand and what is being rated. Doom's hood sits outside his head and his cape drapes when he flies (the Doom suit in Skins). In C-Panel Work, chats stop saying \"Saved, not started\" when they ran, and each one stands under the coordinator running it. The opened Work list has keyboard shortcuts (press Keys to see them). A villager like Boris steps out of a tree trunk.",since:"C131_C118" },
  { id:"c129-all-chats-customise",find:"[data-cplook-key]",text:"The C-Panel has a new All chats page: read every chat on this PC like a normal conversation, including the ones Neon runs in the background, with the same names your Claude, Codex and Antigravity apps use. The new Customise button changes text size, spacing, colours and pages, with undo and your own saved looks. All chats needs Update Polio Helper once.",since:"C129_JOIN" },
  { id:"c122-polio-studio-desktop-mcp",find:"[data-coord-groupchat]",text:"Fixed the desktop Coordinator Panel unmount-on-blink 'auto-reload' (keeps drafts/scroll across Helper restarts, shrank bundle 23.4 MB → 8.7 MB with atomic versioned builds & manual 'Update ready'), built Phase 1 of standalone local Polio Studio (npm run studio: opens in ~295 ms with 1,879 models, 0/100 black drag frames, and a built-in Lost Ideas Ledger), and shipped a unified zero-browser local MCP server (helper/mcp/studio.ts) plus Helper POST /lanes/answer support for notes.",since:"C122_BUILD_BOTH" },
  { id:"c128-w1-groupchat-j-zombie-hud",find:"[data-coord-groupchat]",text:"Cleaned up Group Chat cards into short plain English (no repeated headers, headings, paths or commit hashes), highlighted @J mentions in gold with a filter chip so coordinators can tag you directly, added clickable Origin chips linking back to your original requests, cleared stale 'Saved, not started / Exit null' zombie cards in C-Panel Work, fixed overlapping green star buttons on the bottom-left (hiding dragged copy + spacing buttons apart + deduplicating), and collapsed repeated 'sandbox sandbox sandbox · S' titles down to one.",since:"C128_WAVE1" },
  { id:"c122-builder-efficiency-and-ideas-ledger",find:"[data-sandrounds-bar]",text:"Eliminated 3D canvas drag black-flashes across 10 views (including mobile), stopped closed 3D views from leaking WebGL contexts and stealing the sandbox picture, added per-view DPR scaling and idle-pause on 13 hot UI timers, and added a live Lost Ideas Ledger (Helper GET /lanes/ideas, MCP ideas.list tool, and helper/cli/ideas.mjs) so no Builder note or coordinator answer slips through the cracks.",since:"C122_OPUS_FABLE_AUDIT" },
  { id:"c124-w3-attach-adspersp-zombies",find:"[data-sandrounds-bar]",text:"Added one-button Play part rating (press U or click Parts right in hand to select, toggle, and rate sights/attachments 1–10 where you stand), Rear shrink / Eye relief optical ADS perspective slider in Gun Tune Aim, articulated hanging blocky zombie jaws with tight caliber-calibrated wounds & no 3-hit sever bypass, fluid varied zombie gaits/flanking/separation/leg-limps, strong player_hurt hit screenshake, single hand-gun hit FX, and a clean scope lens without CSS blur doubling.",since:"C124_WAVE3" },
  { id:"c120-w2-usage-window-hover-slidejump",find:"[data-allinone-cpanel]",text:"Cleaned up C-Panel Usage & added Slide-Into-Jump animation: Cross-model comparison now defaults to a 1h window (with 10m / 1h / Session / All toggles, collapsible summary bar, hidden idle rows & single-row filters), Usage ChatGraph shows all lines equally with icons only at rest and name/token popups strictly on hover, and jumping out of a Titanfall slide plays a kinetic gun/hand/camera leap animation (staying centered in ADS).",since:"C120_WAVE2_USAGE_SLIDEJUMP" },
  { id:"c120-cpanel-compact-small-view",find:"[data-allinone-cpanel]",text:"Overhauled C-Panel for small & narrow widths (320–500px W / ≤520px H): added 3-tier @container compact mode, collapsible Command Hub & Group Chat toolbars, 1-line expandable UsageStrip (no more 35vh wrap), single-bar RunningOnPc controls, removed duplicate LaneSwitch & TaskLine 92px dead padding, responsive 1-column Decisions with sticky vote bar & collapsed Answered/Parked lists, fixed NowGraph/ToWhom/InboxCard/QuestionRow/FloatPanel overflows, and dropped streaming body DOM-scan thrash.",since:"C120_CPANEL_COMPACT_W1" },
  { id:"c120-walljump-gun-camera-flip",find:"[data-mod-physics]",text:"Added Wall-Jump Physics & Immersive Gun/Camera Flips inside Movement (🏃): press Space in mid-air next to any wall to kick off higher with forward momentum (single, double or 3× wall chains, plus Survival Mode No-Fly toggle), with matching-direction FOV-scaled upside-down gun & bare-hand flips (staying dead-centered when ADS'd) and 3 live Camera Flip modes (Quick Whip, snappy 360° Flip, or Level Cam).",since:"C120_WALLJUMP_FLIP" },
  { id:"c117-wave6-hud-and-all-pc-lanes-box",find:"[data-float-model]",text:"Cleared the final 1280×800 HUD touches (Gun Panel clears Rounds behind it; What's New shifts left of open MODELS HERE) and added the All-PC Lanes control box inside C-Panel showing Claude/Codex chats, Gradle/next/browser jobs, memory, coordinator protection, Stop/Stop-idle, and full Pause/Wake when paired with the Helper dock/CLI.",since:"C117_WAVE6_HUD_PCLANES" },
  { id:"c117-wave5-projects-search-p4-banner",find:"[data-float-model]",text:"Wired inline search (FindBox) and horizontal P4 ScrollStrip fades/arrows into Home → Projects, made /home?tab=projects open straight onto the Projects tab, and synced the Builder top banner title whenever you open a model from Home → Models.",since:"C117_WAVE5_PROJECTS_BANNER" },
  { id:"c117-wave4-mob-rmb-highlights-1911-ads",find:"[data-gun-tab]",text:"Suppressed the mob/part radial wheel when releasing right-click after aiming in Play (including while firing), cleared the last 1280×800 overlaps between Gun Panel/Rate and What's New/Models here, fixed Deagle Muzzle/Comp (skips hidden flash) and B23R Upper Receiver (skips hammer) part highlights, and tuned 1911 1P ADS sizing.",since:"C117_WAVE4_POLISH" },
  { id:"c117-wave3-rmb-catalog-feed-orb",find:"[data-model-grid]",text:"Stopped Play RMB ADS release from opening the sandbox radial wheel (locked or unlocked), fixed duplicate Free buttons and 3rd-front Play exit, cleared Models here off Rig's guide, added Helper CORP/CORS headers for local preview thumbnails, made /home model cards load into Builder even when their review round is closed, fixed Mobs/Guns/Places/Experiments categorization and duplicate 1911 labels, added inline search to Add a model & Home Projects (with P4 scroll strip cues), and windowed Lanterns Feed to 25 rows at a time.",since:"C117_WAVE3_RMB_AND_CATALOG" },
  { id:"c117-wave2-hud-leaks-and-pc-lanes",find:"[data-float-model]",text:"Fixed round-switch 3D mesh leaks (old gun rounds no longer stay orphaned in slots A–E), stopped 'sandbox' banner name duplication, cleared Light toggle & Hold-it Rig leaks, resolved top HUD collisions (Agents/NEON, What's New, Test Folder, Rate/Rounds, Rig tooltip, Gun Panel hotbar keys), added Home/Projects links & wider Start cards on /builds, fixed /limits/usage CORS, and added Coordinator all-PC lane visibility & control through Helper (GET /lanes/all-pc, POST /lanes/all-pc/control, helper/cli/pc-lanes.mjs).",since:"C117_WAVE2_HUD_AND_PC_LANES" },
  { id:"clear-panels-no-black",find:"[data-sandrounds-bar]",text:"The sandbox no longer flashes black while you drag or resize the window, and its panels no longer cover each other: Rate sits under Rounds, Test Folder and the gun bar stand clear of the bottom bars, Rig's guide is off its buttons, and the Play strip is off the map.",since:"CLEARPANELS" },
  { id:"c117-builder-p0-scroll-scope-rmb",find:"[data-float-model]",text:"Fixed 3 Builder P0 showstoppers and live review bugs: stopped the C-Panel Start crash loop (safe group-chat parsing + PanelGuard reset), stopped Lanterns Cards from causing WebGL white screens (shared renderer + context recovery), restored /fplab Back/Home nav, fixed 'One rolling line' vertical wrapping, restored real mouse-wheel scrolling in Models here & Animation map, stopped RMB ADS release from opening the radial wheel or jumping the hotbar, added a clean DSR-50 circular ScopeLens mask (hiding the Doom badge in Void/ADS), and set realistic AN-94 2-round burst (30rd) & DSR-50 (5rd) defaults.",since:"C117_WAVE1_BUILDER_RESCUE" },
  { id:"c117-gunplay-recoil-anims-b23r",find:"[data-gun-tab]",text:"Upgraded gunplay firing feel and animations: fixed B23R mid-shot ADS drift and plain-named slide/hand binding, added class-tuned recoil springs with natural climb/drift/recovery, per-clip reload & slide-lock timings, tactical vs. empty reloads, ADS breathing, sprint/inertia poses, press-check inspect, and Ray Gun plasma muzzle venting.",since:"C117_GUN_ANIMS_HIGH" },
  { id:"c115-models-here-and-hijacked-trees",find:"[data-model-grid]",text:"Cleaned up the Models here popup (8 stale legacy folders folded under Legacy / Older, readable names with raw paths on hover, compact dark version pills, wrapping cards & header), cleared oak trees and canopies from Hijacked and sea-vessel footprints (including edge chunks), and rebuilt Deagle v3 with a solid seamless heat-blued compensator collar.",since:"C115_WAVE1" },
  { id:"c113-unified-gun-ui-perf",find:"[data-gun-tab]",text:"Unified 4-tab Gun panel (Aim · Hold · Shooting · Look with This gun/All guns switch), cleaner Home Models & Library with saved filters, World settings, and 4 P0 sandbox lag fixes (merged hit-flash, deduplicated round materials, 25Hz Kill Cam, lazy villager lights).",since:"C113_UI_PERF_WAVE" },
  { id:"c114-1p-3p-gun-scale",find:"[data-gun-ads-row='fpScale']",text:"Added independent 1P Size, 1P Thickness, 3P Size, and 3P Thickness sliders inside Gun Tune (persisted per gun, defaults 1×). Adjusts 1st-person Play/preview and 3rd-person HeldView independently without shifting sights or muzzle flash.",since:"C114_WAVE4" },
  { id:"c114-blue-highlight-fix",find:"[data-model-play-more]",text:"Fixed the whole-gun solid blue highlight wash in Select and part rating: highlights now use clean depth-tested outlines (4–10% part pulse, 3.5% whole-gun tint, no double-stacking or stale glow).",since:"C114_WAVE3" },
  { id:"c114-aperture-ads-and-flying",find:"[data-model-fly]",text:"Fixed tall rear-sight ADS centering by slicing the actual aperture ring hole (AN-94 moved +7.45 mm straight into the ring, Galil centered too, B23R unchanged), and fixed Builder flying (no more roof/bridge teleport, smooth swept flight, clean double-Space mode sync & fall resets).",since:"C114_WAVE1" },
  { id:"ads-sights-live-edit-models",find:"[data-gun-ads-row]",text:"Centered aperture ADS sights (Galil & hooded rifles look through the ring), smaller B23R default ADS, live ADS Size/Distance/Position sliders in Gun Tune & Hold Pose, and live-refreshing Home Models sorted newest-first.",since:"C113_ADS_EDIT_MODELS" },
  { id:"killstreak-tablet-strikes",find:'[data-lab="killstreakTablet"]',text:"Killstreak Tablet & Strikes: one tablet button in your Minecraft hands (looking down, move OK, look locked) to pilot Guided Missile Strikes (cancel loses streak, customizable Map-Safe vs Real-Game Max blast), Recon Drone, RC-XD, and Placeable Cameras.",since:"WAVE35_KILLSTREAK_TABLET" },
  { id:"killcam-ragdoll-lab",find:'[data-lab="killCam"]',text:"Kill Cam & Death Physics Lab: instant 3rd-person death view facing the shooter, natural anatomical body-fall settle (never frozen), and 4s killer-POV Kill Cam replay with fatal-shot slow-mo.",since:"WAVE34_KILLCAM_SND" },
  { id:"snd-ttk-pen-lab",find:'[data-lab="sndMatch"]',text:"Search & Destroy + TTK Lab: customizable Nuketown & BO2 Hijacked spawns/bomb sites, 3v3 plant/defuse & currency/weapon stakes, tunable bullets-to-kill, block penetration, turn-on skill-ceiling, and Mod JSON export.",since:"WAVE34_KILLCAM_SND" },
  { id:"doom-mountain-lift-sim",find:"[data-ballistics-toggle]",text:"Doom Mountain Lift lab (inside Crater Simulator): scroll Strength 1–10, Right-Click green grip, 2nd Right-Click internal green implosion, Hold Left-Click rip/carry showing raw iron & dirt underneath, Release to place, or Right-Click while carrying to throw with cratering.",since:"DOOM_MOUNTAIN_SIM" },
  { id:"fix-cpanel-ux-scroll-usage",find:"[data-notes-conversation]",text:"Usage chart now shows real Helium (Med/High) and Astra token bars, and Group Chat scrolls smoothly without polling snapping you back.",since:"FIX_CPANEL_UX" },
  { id:"blockfx-heliumui",find:"[data-ballistics-toggle]",text:"Textured Minecraft block particles (pixel shards, rising dust cubes & metal/glass sparks) plus dedicated Helium (Med/High) usage metrics and filter in C-Panel.",since:"BLOCKFX+HELIUMUI" },
  { id:"status-line-groupchat-usage",find:"[data-coord-groupchat]",text:"Group Chat shows compact status-line badges (+lines, files, models), full-height notes, terminal model chips, a clear What's New header, and persistent Astra usage history.",since:"STATUSCHAT" },
  { id:"unified-sandbox-labs",find:"[data-ballistics-toggle]",text:"One tabbed Gun Panel, water-edge ragdoll tipping, instant Crater Simulator, 1:1 Ring Lab with glowing ring icons, and right-drag pan.",since:"UNIFIEDSANDBOX" },
  { id:"cpanel-lanes",find:"[data-astra-lanes]",text:"Choose one to four Astra lanes. Idle chats stay tucked away until work starts.",since:"CPANELCLEAN" },
  { id:"cpanel-layout",find:"[data-layout-zoom]",text:"Scale the header, chat and workspace controls separately, or hide duplicate panels.",since:"CPANELCLEAN" },
  { id:"model-brush",find:"[data-model-brush]",text:"Use the model brush for lines, shapes, custom colours and undoable erasing.",since:"CPANELCLEAN" },
  { id:"inspo-wiki",find:"[data-inspo]",text:"Hover a model reference to check or correct its design inspiration.",since:"CPANELCLEAN" },
  { id: "groupchat-v2-vertical-cascade", find: "[data-allinone-cpanel]", text: "Group Chat now stacks live tasks, groups notes and offers ten colours per font.", since: "astra/groupchatv2" },
  { id: "gunview-3p-hands-ads-eggs", find: "[data-held-tools]", text: "Gun View adds third-person hands, grip and reload controls, plus mob spawn eggs.", since: "astra/gunview3p" },
  { id: "skele-bones-mob-deaths", find: "[data-ballistics-toggle]", text: "Skeletons break apart bone by bone. Three mobs have new death animations.", since: "codex/skelebones" },
  { id: "grouphub-unified-chat", find: "[data-allinone-cpanel]", text: "Group Chat brings live status, collapsible chat panes and compact questions together.", since: "codex/grouphub" },
  { id: "chipdirt-grass-interior", find: "[data-ballistics-toggle]", text: "Chipped grass blocks now show dirt inside and shed dirt fragments.", since: "codex/chipdirt" },
  { id: "slide-feel-anim-fov", find: "[data-left-physics-rail]", text: "Movement settings add slide animation, aim feel, field of view and strafe controls.", since: "codex/slidefeel" },
  { id: "cross-model-usage-chart", find: "[data-allinone-cpanel]", text: "Filter the live C-Panel usage chart by Neon, Astra, Opus or Fable.", since: "codex/modelusage" },
  { id: "sandui-magnetic-doom", find: "[data-sandui-edit-folder]", text: "Right-click a C-Panel rail button to pin, rate or remove it. The Edit folder now folds.", since: "codex/sandui" },
  { id: "ads-sight-breathing", find: "[data-held-tools]", text: "Centered ADS sights across stretched parts and smooth natural figure-8 breathing that steadies on aim", since: "codex/sightbreath" },
  { id: "game-impact-chips", find: "[data-ballistics-toggle]", text: "Try smaller block chips, flying debris and live recoil, flash and hand position controls.", since: "codex/gameimpact" },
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
    text: "Swap guns on the anvil, float attachments and inspect parts in one click.",
    since: "neon-anvil-gun-swap",
  },
  {
    id: "neon-cpanel-allinone",
    find: "[data-allinone-cpanel]",
    text: "Drag Command Hub boxes to reorder live chats and model quotas.",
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
    text: "Held View now scales length, thickness and height separately, including vertical grips.",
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
