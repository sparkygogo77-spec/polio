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
import { LanternStoryPanel } from "./LanternStoryPanel";
import { UniversalUiPanel } from "../hub/uiStudio/UniversalUiPanel";
import { SpellTrainerPanel } from "../hub/uiStudio/SpellTrainerPanel";
import type { UiLayoutDoc } from "../hub/uiStudio/types";
import { FpsStutterHud } from "./FpsStutterHud";
import * as React from "react";
import { Button, Slider, Switch } from "@/core/ui";
import { yields, type Crater } from "./craterSim";
import { corps, type Corps } from "./hotbar";
import { controls, powers, importRing, exportRing, initialRing, type Ring } from "./ringLab";
import type { PlayKit } from "./kit";
import { MountainLiftPanel } from "./MountainLiftPanel";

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
  story: "Lantern 5-Act Story",
  unrealBundle: "Unreal Engine 5 Bundle",
  uiStudio: "Universal UI Studio",
  spellTrainer: "Frost/Fire & Trainer Layouts",
};

function SandboxLabs({ kit }: Props) {
  const [active, setActive] = React.useState<keyof typeof labs | null>(null);
  const [studioDoc, setStudioDoc] = React.useState<UiLayoutDoc | null>(null);
  const [fpsOn, setFpsOn] = React.useState(false);
  const close = () => setActive(null);
  const openInStudio = (doc: UiLayoutDoc) => {
    setStudioDoc(doc);
    setActive("uiStudio");
  };
  return <>
    {(Object.keys(labs) as (keyof typeof labs)[]).map(id =>
      <Button key={id} size="xs" className="w-full" variant={active === id ? "subtle" : "ghost"}
        disabled={!kit && (id === "mobs" || id === "sniper")} aria-pressed={active === id}
        onClick={() => setActive(active === id ? null : id)}>{labs[id]}</Button>)}
    <Button size="xs" className="w-full" variant={fpsOn ? "subtle" : "ghost"} aria-pressed={fpsOn}
      onClick={() => setFpsOn(v => !v)}>FPS & Stutter HUD{fpsOn ? " · on" : ""}</Button>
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
    {active === "story" && <LanternStoryPanel onClose={close}/>}
    {active === "unrealBundle" && <UnrealBundlePanel onClose={close}/>}
    {active === "uiStudio" && <UniversalUiPanel key={studioDoc?.id ?? "default"} initialDoc={studioDoc} onClose={close}/>}
    {active === "spellTrainer" && <SpellTrainerPanel onClose={close} onOpenInStudio={openInStudio}/>}
    {(active === "anatomy" || (active === "sniper" && kit)) && createPortal(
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
    {/* 🌋 DOOM_MOUNTAIN_SIM: the Doom Mountain Lift lab floats over this same sandbox */}
    <Button size="xs" variant={mountain?"subtle":"ghost"} aria-pressed={mountain} className="w-full" onClick={()=>setMountain(m=>!m)}>
      {"\u26f0 Doom Mountain Lift"}{mountain?" \u00b7 open":""}</Button>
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
        <span className="size-3 rounded-full" style={{background:corps[c],boxShadow:"0 0 6px "+corps[c]}}/>{c}</Button>)}</div>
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
