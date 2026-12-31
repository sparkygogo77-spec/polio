import { createPortal } from "react-dom";
import { AnatomyPanel } from "../models/wounds/AnatomyPanel";
import { IntelligentMobsPanel } from "./IntelligentMobsPanel";
import { SniperAdsPanel } from "./SniperAdsPanel";
import { MoonRingLabPanel } from "./MoonRingLabPanel";
import { DoomBossCoopPanel } from "./DoomBossCoopPanel";
import { MomentumLabPanel } from "./MomentumLabPanel";
import { MpSyncPanel } from "./MpSyncPanel";
import { RecoilPelletsPanel } from "./RecoilPelletsPanel";
import { AdsViewmodelPanel } from "./AdsViewmodelPanel";
import { WizardSkillTreePanel } from "./WizardSkillTreePanel";
import { UnrealBundlePanel } from "./UnrealBundlePanel";
import { IronManRigPanel } from "./IronManRigPanel";
import { VillagerBurnPanel } from "./VillagerBurnPanel";
import { TitanoboaBossPanel } from "./TitanoboaBossPanel";
import { NuketownMatchPanel } from "./NuketownMatchPanel";
import { KillCamPanel } from "./KillCamPanel";
import { SndMatchPanel } from "./SndMatchPanel";
import { KillstreakTabletPanel } from "./KillstreakTabletPanel";
import { LanternStoryPanel } from "./LanternStoryPanel";
import { UniversalUiPanel } from "../hub/uiStudio/UniversalUiPanel";
import type { UiLayoutDoc } from "../hub/uiStudio/types";
import { FpsStutterHud } from "./FpsStutterHud";
import * as React from "react";
import { Button, Slider, Switch } from "@/core/ui";
import { yields, type Crater } from "./craterSim";
import { corps, type Corps } from "./hotbar";
import { controls, powers, importRing, exportRing, initialRing, type Ring } from "./ringLab";
import type { PlayKit } from "./kit";
import { sniperSight } from "./sniperAds";
import { MountainLiftPanel } from "./MountainLiftPanel";
import { ModHubPanel } from "./ModHubPanel";
import { useModHubHost } from "./modHubPresets";
import { HIGHLIGHT_CSS, HIGHLIGHT_EVENT, HIGHLIGHT_MS, type HighlightDetail } from "../agents/coordpanel/groupChatModel";

type Props = { kit?: PlayKit | null };
const labs = {
  mobs: "Intelligent Mobs & MIB AI Lab",
  sniper: "Sniper ADS Tuning",
  anatomy: "Anatomy Wound Lab",
  moon: "Moon & Ring Lab",
  doomBoss: "Doom Boss Co-op Lab",
  momentum: "Momentum Knockback Lab",
  mpSync: "2-Player Sync Harness",
  recoilPellets: "Recoil & Pellets Lab",
  adsView: "ADS Viewmodel Lab",
  wizard: "Wizard Skill Tree",
  ironMan: "Iron Man Mark III Rig",
  villagerBurn: "Villager Burn & Singe Lab",
  titanoboa: "Titanoboa 200-Blk Boss",
  nuketown: "Nuketown BO1 Match Lab",
  killCam: "Kill Cam & Death Physics Lab",
  sndMatch: "Search & Destroy + TTK Lab",
  killstreakTablet: "Killstreak Tablet (Drone · Missile · RC-XD · Cams)",
  story: "Lantern 5-Act Story",
  unrealBundle: "Unreal Engine 5 Bundle",
  uiStudio: "Universal UI Studio",
  spellTrainer: "Spells, Skill Trees & Trainers",
};
type LabId = keyof typeof labs;
type DockId = LabId | "fps";

/** Sniper controls show only with a sniper in hand (or when this sandbox cannot say what is held). */
function sniperInHand(kit?: PlayKit | null): boolean {
  const held = kit?.hotbar?.held;
  return !held || (held.kind === "gun" && !!sniperSight(`${held.label} ${held.id} ${held.url ?? ""}`, "", false));
}

/* 🗄 LAB DOCK (J, 20 Dec 2026: "panels and UI optimization to save space"): short chips in collapsible groups that flow on
   one wrapping line, a search, and pinned favourites. The full name is each chip's tooltip and spoken name. */
const short: Record<DockId, string> = {
  mobs: "Mobs & MIB AI", sniper: "Sniper ADS", anatomy: "Wounds", moon: "Moon & Ring", doomBoss: "Doom Boss",
  momentum: "Knockback", mpSync: "2P Sync", recoilPellets: "Recoil", adsView: "ADS View", wizard: "Wizard Tree",
  ironMan: "Iron Man", villagerBurn: "Villager Burn", titanoboa: "Titanoboa", nuketown: "Nuketown", killCam: "Kill Cam", sndMatch: "S&D + TTK", killstreakTablet: "Tablet & Strikes", story: "Story",
  unrealBundle: "UE5 Bundle", uiStudio: "UI Studio", spellTrainer: "Spell Trainer", fps: "FPS HUD",
};
const fullName = (id: DockId) => (id === "fps" ? "FPS & Stutter HUD" : labs[id]);
const groups: [string, DockId[]][] = [
  ["Combat & Guns", ["killstreakTablet", "killCam", "sndMatch", "sniper", "adsView", "recoilPellets", "momentum", "ironMan", "nuketown"]],
  ["Mobs & Bosses", ["mobs", "doomBoss", "titanoboa", "villagerBurn", "anatomy"]],
  ["World & Physics", ["moon", "mpSync", "fps"]],
  ["UI & Studio", ["uiStudio", "spellTrainer", "wizard", "story"]],
  ["Exports", ["unrealBundle"]],
];
const DOCK_KEY = "polio:lab-dock.v1";
type DockPrefs = { pins: DockId[]; shut: string[] };
function readDock(): DockPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(DOCK_KEY) ?? "{}") as Partial<DockPrefs>;
    return {
      pins: Array.isArray(raw.pins) ? raw.pins.filter(id => Object.hasOwn(short, id)) : [],
      shut: Array.isArray(raw.shut) ? raw.shut.filter(g => typeof g === "string") : [],
    };
  } catch { return { pins: [], shut: [] }; }
}

/* ✨ EDGE TRACE: a shipped-work thumbnail in the group chat about the sandbox lands here. It unfolds whatever hides the dock,
   opens the lab the message names (`target.selector` with data-lab=…, or a lab's name as `target.label`) and runs the glowing
   border round that lab's panel, or round the dock when no lab is named. */
const PANEL_ROOTS = "[role=dialog], aside, section[aria-label], [data-moon-ring-panel], [data-iron-man-rig]";
const onScreen = (el: HTMLElement) => el.offsetWidth > 0 && el.offsetHeight > 0;

export function labNamedBy(d: Pick<HighlightDetail, "selector" | "label">): DockId | null {
  const id = /\[data-lab=["']?(\w+)/.exec(d.selector ?? "")?.[1];
  if (id && Object.hasOwn(short, id)) return id as DockId;
  const label = (d.label ?? "").trim().toLowerCase();
  return (Object.keys(short) as DockId[]).find(k => label === fullName(k).toLowerCase() || label === short[k].toLowerCase()) ?? null;
}

/** Listens while the dock is mounted; hands back the clean-up (a React 19 ref callback). */
function listenForTrace(dock: HTMLElement, owner: React.RefObject<PlayKit | null>, show: (id: DockId) => void) {
  if (!document.getElementById("polio-highlight-css")) {
    const style = document.createElement("style");
    style.id = "polio-highlight-css";
    style.textContent = HIGHLIGHT_CSS;
    document.head.appendChild(style);
  }
  const timers = new Set<number>();
  let lit: HTMLElement | null = null;
  const later = (run: () => void, ms: number) => {
    const t = window.setTimeout(() => { timers.delete(t); run(); }, ms);
    timers.add(t);
  };
  const quiet = () => { timers.forEach(t => window.clearTimeout(t)); timers.clear(); lit?.removeAttribute("data-highlight-pulse"); lit = null; };
  const on = (e: Event) => {
    const d = (e as CustomEvent<HighlightDetail>).detail;
    if (!d || d.handled || d.panel !== "sandbox") return;
    if (d.from === "modhub" && "kit" in d && d.kit !== owner.current) return;
    const lab = labNamedBy(d);
    /* A message that names some other spot in the sandbox keeps the general listener. */
    if (!lab && !/data-highlight-target=["']?sandbox/.test(d.selector)) return;
    const shut: HTMLDetailsElement[] = [];
    for (let p = dock.parentElement; p; p = p.parentElement) if (p instanceof HTMLDetailsElement && !p.open) shut.push(p);
    shut.forEach(p => { p.open = true; });
    if (!onScreen(dock)) { shut.forEach(p => { p.open = false; }); return; }
    d.handled = true;
    quiet();
    const before = new Set(document.querySelectorAll(PANEL_ROOTS));
    if (lab && !dock.querySelector<HTMLButtonElement>(`[data-lab="${lab}"]`)?.disabled) show(lab);
    let tries = 0;
    const seek = () => {
      const panel = lab && Array.from(document.querySelectorAll<HTMLElement>(PANEL_ROOTS)).find(x => !before.has(x) && onScreen(x));
      if (lab && !panel && tries++ < 6) { later(seek, 80); return; }
      const el = lit = panel || dock;
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
      el.setAttribute("data-highlight-pulse", d.panel);
      later(quiet, d.ms || HIGHLIGHT_MS);
    };
    later(seek, 60);
  };
  /* Capture: ahead of the C-Panel's listener, whose timers die with it when the press leaves Home for the workspace. */
  window.addEventListener(HIGHLIGHT_EVENT, on, true);
  return () => { window.removeEventListener(HIGHLIGHT_EVENT, on, true); quiet(); };
}

function LabDock({ kit, on, hidden, disabled, press, show }: Props & { on: (id: DockId) => boolean; hidden: (id: DockId) => boolean; disabled: (id: DockId) => boolean; press: (id: DockId) => void; show: (id: DockId) => void }) {
  /* One ref callback for the dock's life (`show` only sets state, so the first one stays right). */
  const owner = React.useRef(kit ?? null);
  React.useLayoutEffect(() => { owner.current = kit ?? null; }, [kit]);
  const [dockRef] = React.useState(() => (el: HTMLDivElement | null) => (el ? listenForTrace(el, owner, show) : undefined));
  const [prefs, setPrefs] = React.useState<DockPrefs>(readDock);
  const [query, setQuery] = React.useState("");
  const [pinning, setPinning] = React.useState(false);
  const save = (next: DockPrefs) => {
    setPrefs(next);
    try { localStorage.setItem(DOCK_KEY, JSON.stringify(next)); } catch { /* private mode: kept for this visit */ }
  };
  const flip = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter(y => y !== x) : [...list, x]);
  const pin = (id: DockId) => save({ ...prefs, pins: flip(prefs.pins, id) });
  const q = query.trim().toLowerCase();
  const found = (id: DockId, group: string) => !q || `${fullName(id)} ${short[id]} ${group}`.toLowerCase().includes(q);
  const shown: [string, DockId[]][] = [["Pinned", prefs.pins], ...groups.map(([name, ids]): [string, DockId[]] => [name, ids.filter(id => !prefs.pins.includes(id))])]
    .map(([name, ids]): [string, DockId[]] => [name as string, (ids as DockId[]).filter(id => !hidden(id) && found(id, name as string))])
    .filter(([, ids]) => ids.length);
  const chip = (id: DockId) => <Button key={id} size="xs" data-lab={id} data-lab-pinned={prefs.pins.includes(id) ? "" : undefined}
    className="px-1.5" variant={on(id) ? "subtle" : "default"} title={`${fullName(id)}${prefs.pins.includes(id) ? " · pinned" : ""} · right-click to ${prefs.pins.includes(id) ? "unpin" : "pin"}`}
    aria-label={pinning ? `${prefs.pins.includes(id) ? "Unpin" : "Pin"} ${fullName(id)}` : fullName(id)}
    aria-pressed={pinning ? prefs.pins.includes(id) : on(id)} disabled={!pinning && disabled(id)}
    onContextMenu={(e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); pin(id); }}
    onClick={() => (pinning ? pin(id) : press(id))}>{short[id]}</Button>;
  return <div ref={dockRef} data-lab-dock="" data-highlight-target="sandbox" className="space-y-1">
    <div className="flex gap-1">
      <input type="search" aria-label="Find a lab" placeholder="Find a lab…" value={query}
        className="h-6 min-w-0 flex-1 rounded-md border border-border bg-transparent px-2 text-small text-fg"
        onChange={e => setQuery(e.target.value)}
        onKeyDown={e => {
          e.stopPropagation();
          if (e.key === "Escape") setQuery("");
          const first = shown[0]?.[1].find(id => !disabled(id));
          if (e.key === "Enter" && q && first) press(first);
        }}/>
      <Button size="xs" data-lab-pin-mode="" variant={pinning ? "subtle" : "ghost"} aria-pressed={pinning}
        title="Pin favourites: turn on, then press the labs you want kept on top" onClick={() => setPinning(v => !v)}>{pinning ? "Done" : "Pin"}</Button>
    </div>
    <div className="space-y-1.5">
      {shown.map(([name, ids]) => {
        /* a search shows its matches even in a shut group */
        const shut = !q && !pinning && prefs.shut.includes(name);
        return <div key={name} data-lab-section={name} className="w-full space-y-1">
          <button type="button" data-lab-group={name} aria-expanded={!shut} className="tactile flex w-full items-center gap-1 pt-0.5 text-left text-small font-semibold text-fg-muted"
            title={`${shut ? "Show" : "Hide"} ${name}`} onClick={() => save({ ...prefs, shut: flip(prefs.shut, name) })}>
            {shut ? "▸" : "▾"} {name}{shut ? ` (${ids.length})` : ""}
          </button>
          {!shut && <div className="flex flex-wrap items-center gap-1">{ids.map(chip)}</div>}
        </div>;
      })}
      {!shown.length && <span role="status" className="text-small text-fg-muted">No lab matches.</span>}
    </div>
  </div>;
}

/** The trainer's code is fetched the first time it is opened, not with the sandbox. */
type TrainerProps = { onClose: () => void; onOpenInStudio: (doc: UiLayoutDoc) => void };
function SpellTrainer(props: TrainerProps) {
  const [Panel, setPanel] = React.useState<React.ComponentType<TrainerProps> | null>(null);
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => {
    let here = true;
    import("../hub/uiStudio/SpellTrainerPanel").then(m => { if (here) setPanel(() => m.SpellTrainerPanel); }, () => { if (here) setFailed(true); });
    return () => { here = false; };
  }, []);
  if (failed) return <p role="alert" className="text-small text-fg-muted">The trainer could not load. Close it and open it again.</p>;
  return Panel && createPortal(<Panel {...props}/>, document.body);
}

/** `first`: the lab open from the start (Mod Hub's shortcuts bring their own dock when none is on screen). */
export function SandboxLabs({ kit, first }: Props & { first?: string }) {
  const [active, setActive] = React.useState<LabId | null>(() => (first && Object.hasOwn(labs, first) ? first as LabId : null));
  const [studioDoc, setStudioDoc] = React.useState<UiLayoutDoc | null>(null);
  const [fpsOn, setFpsOn] = React.useState(false);
  const [, redraw] = React.useState(0);
  const sniper = sniperInHand(kit);
  /* The hotbar is plain data, so look now and then for a swap to or from a sniper while the dock is open. */
  const watchHand = (el: HTMLElement | null) => {
    if (!el || !kit) return;
    const t = window.setInterval(() => { if (sniperInHand(kit) !== sniper) redraw(n => n + 1); }, 400);
    return () => window.clearInterval(t);
  };
  const close = () => setActive(null);
  const openInStudio = (doc: UiLayoutDoc) => {
    setStudioDoc(doc);
    setActive("uiStudio");
  };
  return <>
    <span hidden ref={watchHand}/>
    <LabDock kit={kit} on={id => (id === "fps" ? fpsOn : active === id)} hidden={id => id === "sniper" && !sniper} disabled={id => !kit && (id === "mobs" || id === "sniper")}
      press={id => (id === "fps" ? setFpsOn(v => !v) : setActive(active === id ? null : id))}
      show={id => (id === "fps" ? setFpsOn(true) : setActive(id))}/>
    {fpsOn && <FpsStutterHud />}
    {active === "mobs" && kit && <IntelligentMobsPanel kit={kit} onClose={close}/>}
    {active === "moon" && <MoonRingLabPanel onClose={close}/>}
    {active === "doomBoss" && <DoomBossCoopPanel onClose={close}/>}
    {active === "momentum" && <MomentumLabPanel onClose={close}/>}
    {active === "mpSync" && <MpSyncPanel onClose={close}/>}
    {active === "recoilPellets" && <RecoilPelletsPanel />}
    {active === "adsView" && <AdsViewmodelPanel onClose={close}/>}
    {active === "wizard" && <WizardSkillTreePanel onClose={close}/>}
    {active === "ironMan" && <IronManRigPanel onClose={close}/>}
    {active === "villagerBurn" && <VillagerBurnPanel onClose={close}/>}
    {active === "titanoboa" && <TitanoboaBossPanel onClose={close}/>}
    {active === "nuketown" && <NuketownMatchPanel onClose={close}/>}
    {active === "killCam" && <KillCamPanel kit={kit} onClose={close}/>}
    {active === "sndMatch" && <SndMatchPanel onClose={close}/>}
    {active === "killstreakTablet" && <KillstreakTabletPanel kit={kit} onClose={close}/>}
    {active === "story" && <LanternStoryPanel onClose={close}/>}
    {active === "unrealBundle" && <UnrealBundlePanel onClose={close}/>}
    {active === "uiStudio" && <UniversalUiPanel key={studioDoc?.id ?? "default"} initialDoc={studioDoc} onClose={close}/>}
    {active === "spellTrainer" && <SpellTrainer onClose={close} onOpenInStudio={openInStudio}/>}
    {(active === "anatomy" || (active === "sniper" && kit && sniper)) && createPortal(
      <section aria-label={labs[active]} onKeyDown={e => e.stopPropagation()}
        className="pointer-events-auto fixed right-4 top-14 z-[60] max-h-[80vh] w-88 max-w-[95vw] overflow-auto overscroll-contain rounded-xl border border-border bg-panel p-2 text-plain text-fg shadow-xl">
        <header className="mb-2 flex items-center justify-between">
          <strong>{labs[active]}</strong>
          <Button size="xs" variant="ghost" onClick={close}>Close</Button>
        </header>
        {active === "anatomy" ? <AnatomyPanel/> : kit && <SniperAdsPanel ads={kit.gun.ads} embedded/>}
      </section>, document.body)}
  </>;
}

export function CraterSimulator({kit}: Props) {
  const [settings, set] = React.useState<Crater>({radius:3,depth:2,rim:true,layers:true,debris:24});
  const [result, report] = React.useState("Aim at terrain or drop ahead.");
  const [mountain, setMountain] = React.useState(false);
  const modHub = useModHubHost("labs");
  return <section className="space-y-3">
    <div className="grid grid-cols-2 gap-1">{Object.entries(yields).map(([name,[radius,depth]]) =>
      <Button key={name} size="xs" aria-pressed={settings.radius===radius && settings.depth===depth}
        onClick={() => set({...settings,radius,depth})}>{name}</Button>)}</div>
    {(["radius","depth","debris"] as const).map(key => <div key={key} className="capitalize">
      {key} &middot; {settings[key]}
      <Slider aria-label={key} min={key==="debris"?0:1} max={key==="debris"?64:16} step={1}
        value={[settings[key]]} onValueChange={([v])=>set({...settings,[key]:v})}/>
    </div>)}
    {(["rim","layers"] as const).map(key => <label key={key} className="flex justify-between">
      {key==="rim"?"Scorched rim":"Dirt and stone layers"}
      <Switch checked={settings[key]} onCheckedChange={v=>set({...settings,[key]:v})}/>
    </label>)}
    <div className="flex gap-1">
      <Button size="xs" disabled={!kit} onClick={()=>report(kit!.crater(settings)+" blocks removed")}>Drop Crater</Button>
      <Button size="xs" disabled={!kit} onClick={()=>{kit!.edits.resetTerrain();report("Terrain restored");}}>Reset Terrain</Button>
    </div>
    <p role="status">{result}</p>
    <SandboxLabs kit={kit}/>
    {/* 🏠 MOD_HUB_SANDBOX: unified 5-preset sandbox home & settings hub over this same sandbox */}
    <Button size="xs" data-mod-hub-lab="" variant={modHub.open ? "subtle" : "ghost"} aria-pressed={modHub.open} className="w-full" onClick={modHub.toggle}>
      Mod Hub Sandbox</Button>
    {modHub.here && <ModHubPanel kit={kit} onClose={modHub.close}/>}
    {/* 🌋 DOOM_MOUNTAIN_SIM: the Doom Mountain Lift lab floats over this same sandbox */}
    <Button size="xs" variant={mountain?"subtle":"ghost"} aria-pressed={mountain} className="w-full" onClick={()=>setMountain(m=>!m)}>
      Doom Mountain Lift</Button>
    {mountain && <MountainLiftPanel kit={kit} onClose={()=>setMountain(false)}/>}
  </section>;
}

export function RingLab({kit}: Props) {
  const [r,set] = React.useState(kit?.ring ?? initialRing);
  const file = React.useRef<HTMLInputElement>(null);
  const [error,report] = React.useState("");
  const apply = (next: Ring) => {
    set(next);
    if (!kit) return;
    kit.profile = exportRing(next,kit.profile);
    kit.ring = next;
    if (kit.hotbar.held.id !== "lab-ring") kit.equip({id:"lab-ring",kind:"ring",label:next.corps,colour:corps[next.corps]});
    else Object.assign(kit.hotbar.held,{label:next.corps,colour:corps[next.corps]});
  };
  return <section className="space-y-2">
    <h3 className="font-bold">Ring Lab</h3>
    <div className="grid grid-cols-3 gap-1">{(Object.keys(corps) as Corps[]).map(c =>
      <Button size="xs" key={c} variant={c===r.corps?"subtle":"ghost"} aria-pressed={c===r.corps}
        className="h-auto flex-col whitespace-normal px-1 text-small" onClick={()=>apply({...r,corps:c})}>
        <span className="size-3 rounded-full" style={{background:corps[c]}}/>{c}</Button>)}</div>
    <div className="grid grid-cols-4 gap-1">{powers.map(power =>
      <Button size="xs" className="px-0 text-small" key={power} aria-pressed={power===r.power}
        variant={power===r.power?"subtle":"ghost"} onClick={()=>apply(importRing({...kit?.profile,lab:kit?.profile?.lab??{},builderRing:{...r,power}},r))}>{power}</Button>)}</div>
    {(Object.keys(controls) as (keyof typeof controls)[]).map(k=>{
      const [label,min,max,step]=controls[k];
      return <div key={k}><div className="flex justify-between">{label}<b>{r[k]}{k==="cooldown"?" s":"%"}</b></div>
        <Slider aria-label={label} min={min} max={max} step={step} value={[r[k]]} onValueChange={([v])=>apply({...r,[k]:v})}/>
      </div>;
    })}
    <Button size="xs" onClick={()=>{apply(r);kit?.castRing();}}>Preview {r.power}</Button>
    <div className="flex gap-1">
      <Button size="xs" onClick={()=>{
        const a=document.createElement("a");
        a.href=URL.createObjectURL(new Blob([JSON.stringify(exportRing(r,kit?.profile),null,2)],{type:"application/json"}));
        a.download="lanternring-profile-J.json"; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
      }}>Export Mod JSON</Button>
      <Button size="xs" onClick={()=>file.current?.click()}>Import Mod JSON</Button>
      <input hidden type="file" accept=".json" ref={file} onChange={async e=>{
        const input=e.currentTarget, selected=input.files?.[0]; if (!selected) return;
        try {
          const profile=JSON.parse(await selected.text()), next=importRing(profile,r);
          if (kit) kit.profile=profile;
          apply(next);report("");
        } catch {report("Could not read this Ring Lab profile.");}
        input.value="";
      }}/>
    </div>
    <p className="text-small text-fg-muted">Import your current profile first to keep other settings. Minecraft applies supported options and timers. Builder keeps extra powers and colors.</p>
    {error && <p role="alert">{error}</p>}
  </section>;
}
