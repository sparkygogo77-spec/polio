"use client";
/**
 * 🔧 C129GUNSET: every setting a gun has, in six plain groups with one search box. The same body stands in Play (with the gun in
 * hand, `kit`) and in the gun views (`GunTune`, no kit: only what is kept per model file). Each row writes to the store it always
 * did, so what J saved before still applies: `polio.anvil.tune.v1` (sizes, aiming, shooting, finish, parts), `polio.ballistics.v1.*`
 * (fire mode, bullet, place in the hand), `polio.play.sniperAds.v1`, `polio:ads-sights:v1` and the shared hold pose.
 */
import * as React from "react";
import { RotateCcw, Search } from "lucide-react";
import { Button, Segmented } from "@/core/ui";
import { settingsFor, type PartKind, type Values } from "@/features/models/anvil/forgeRules";
import { dropValues, partOff, partValues, resetPart, setOff, setValue, useTune } from "@/features/models/anvil/tune";
import { HOLD_AXES, usePose } from "@/features/models/held/PoseControls";
import type { HipPose, PoseMode } from "@/features/models/held/place";
import { boundStage } from "@/features/tune/stageSettings";
import { defaultAdsPersp, defaultAdsSize, SIGHT_STORAGE_KEY } from "../adsViewmodelRules";
import { cyclicRate, defaultsFor, deriveBallistics, useBallistics, type Ballistics, type FireMode } from "../ballistics";
import { adsGunOf, recoilWeaponOf } from "../gun";
import { viewsFor } from "../handRules";
import type { PlayKit } from "../kit";
import { rifleDefaults } from "../rifleDefaults";
import { SightEditor } from "../AdsViewmodelPanel";
import { RecoilPelletsPanel } from "../RecoilPelletsPanel";
import { SniperAdsPanel, SNIPER_WORDS } from "../SniperAdsPanel";
import { Knobs, NAMES, partsOf } from "./Knobs";
import { ADS_TUNE_SLIDERS, HandToggle, Row, SCALE_TUNE_SLIDERS } from "./rows";
import { AIM_LOOKS, fitOf, GROUPS, HAND_FITS, lookSize, matches, type FitNow, type GroupId } from "./rules";

const FINISH = ["shine", "metal", "shade"];
const PRESETS: [string, string, Record<string, number>][] = [
  ["fmj", "FMJ", { damage: 65, range: 1.35 }], ["fastmag", "Fast Mag", { reload: 1.7 }],
  ["extmag", "Ext Mag", { rounds: 24, reload: 0.85 }], ["rapid", "Rapid Switch", { rate: 1050 }],
];
const SHOOTING: [string, string][] = [["damage", "Damage"], ["rate", "Fire rate"], ["rounds", "Magazine"], ["reload", "Reload speed"], ["range", "Range"], ["volume", "Loudness"]];
/* "All guns" is the shared aiming pose, which `gun.ts` adds to each gun's own numbers. One pose step is `per` of the slider's unit. */
const ALL_GUNS: Record<string, { key: keyof HipPose; base: number; per: number }> = {
  adsSize: { key: "size", base: 1, per: 0.01 }, adsDist: { key: "reach", base: 0, per: 0.01 },
  adsX: { key: "out", base: 0, per: 0.005 }, adsY: { key: "down", base: 0, per: -0.005 },
};
const PLACE = [["handX", "Left/Right"], ["handY", "Up/Down"], ["handZ", "Near/Far"]] as const;
const AIM_NAMES: Record<string, string> = { adsSize: "Size aiming", adsDist: "Distance", adsPersp: "Rear shrink", adsX: "Left/Right", adsY: "Up/Down" };
const SIZE_NAMES: Record<string, string> = { fpScale: "Size", fpWidth: "Thickness", tpScale: "Size", tpWidth: "Thickness" };
/** Which group an attachment's own numbers belong to. */
const PART_GROUP: Record<string, GroupId> = { sight: "sights", rail: "sights", guard: "sights", side: "sights", grip: "kick", mag: "fire", muzzle: "fire" };
const tidy = (v: number) => Math.round(v * 1e4) / 1e4 || 0;
/** What J had before he tried a hand fit, for as long as the page is open. */
const before = new Map<string, FitNow>();

type Item = { id: string; group: GroupId; under?: string; words?: string; node: React.ReactNode };
const Lead = ({ children }: { children: React.ReactNode }) => <p className="text-small text-fg-muted">{children}</p>;

export function GunSettingsBody({ url, name, kit, group, setGroup, query, setQuery }: {
  url: string; name: string; kit?: PlayKit | null; group: GroupId; setGroup: (g: GroupId) => void; query: string; setQuery: (q: string) => void;
}) {
  useTune((s) => s.all);
  const [, draw] = React.useReducer((n: number) => n + 1, 0);
  const changed = () => { const st = boundStage(); if (st) { st.isDirty = true; st.wakeFights(); } draw(); };
  const [scope, setScope] = React.useState<"this" | "all">("this");
  const [stance, setStance] = React.useState<Exclude<PoseMode, "ads">>("rest");
  const [adsPose, saveAds] = usePose("ads", changed), [hold, saveHold] = usePose(stance, changed);
  const [sightTurn, freshSight] = React.useReducer((n: number) => n + 1, 0);

  const gun = kit?.gun, full = gun?.gunName() ?? `${name} ${url}`, id = gun?.gunId() ?? "";
  const saved = useBallistics((s) => s.guns[id]);
  const b = saved ?? defaultsFor(full);
  const patch = (p: Partial<Ballistics>) => { useBallistics.getState().update(id, full, p); changed(); };
  const v: Values = partValues(url, "gun"), list = settingsFor("Gun"), made: Values = rifleDefaults(`${name} ${url}`) ?? {};
  const persp = v.adsPersp ?? defaultAdsPersp(full, !!gun?.hasOptic || !!gun?.usesBakedScope);
  const put = (key: string, n: number) => { setValue(url, "gun", key, n); changed(); };
  const drop = (ids: readonly string[]) => { dropValues(url, "gun", [...ids]); changed(); };
  const parts = kit ? partsOf(kit) : [], sniper = !!gun?.ads.holdsSniper();

  /* the gun reads its sight as it comes up to the eye: down and up again, and held there only if it was */
  const resight = () => { if (gun) { const up = gun.info().locked; gun.aimDown(false); gun.aimDown(true); gun.aimDown(false); if (up) gun.lockAim(); } changed(); };

  const items: Item[] = [];
  const add = (g: GroupId, key: string, words: string, node: React.ReactNode, under?: string) => items.push({ group: g, id: key, words, node, under });
  const own = (g: GroupId, key: string, label: string, words = "", under?: string) => {
    const s = list.find((x) => x.id === key);
    if (s) add(g, key, `${label} ${s.label} ${words}`, <Row data-gun-tune-row={key} label={label} min={s.min} max={s.max} step={s.step} value={v[key] ?? made[key] ?? s.value} unit={s.unit === "×" ? "×" : ""} onChange={(n) => put(key, n)} />, under);
  };
  const ball = (g: GroupId, key: Exclude<keyof Ballistics, "mode">, label: string, min: number, max: number, step: number, unit = "", words = "", under?: string) => {
    if (kit) add(g, key, `${label} ${words}`, <Row data-gun-ballistics-row={key} label={label} min={min} max={max} step={step} value={b[key] ?? defaultsFor(full)[key]!} unit={unit} onChange={(n) => patch({ [key]: n })} />, under);
  };
  const scale = (key: string, under: string) => {
    const s = SCALE_TUNE_SLIDERS.find((x) => x.id === key)!;
    add("size", key, `${s.label} ${SIZE_NAMES[key]} scale width big small`, <Row data-gun-ads-row={key} label={SIZE_NAMES[key]!} min={s.min} max={s.max} step={s.step} unit={s.unit} value={v[key] ?? s.fallback} onChange={(n) => put(key, n)} />, under);
  };

  /* ---- size and place */
  const FIRST = "First person · what you see", THIRD = "Third person · what others see";
  const now: FitNow = { handX: b.handX ?? 0, handY: b.handY ?? 0, handZ: b.handZ ?? 0, fpScale: v.fpScale ?? 1, fpWidth: v.fpWidth ?? 1 }, fitted = fitOf(now), mine = before.get(url);
  const wear = (f: FitNow) => { const { fpScale, fpWidth, ...hand } = f; setValue(url, "gun", "fpScale", fpScale); setValue(url, "gun", "fpWidth", fpWidth); patch(hand); };
  const reset1p = () => { dropValues(url, "gun", ["fpScale", "fpWidth"]); if (kit) { const base = defaultsFor(full); patch({ handX: base.handX, handY: base.handY, handZ: base.handZ }); } changed(); };
  const reset3p = () => { dropValues(url, "gun", ["tpScale", "tpWidth"]); changed(); };
  if (kit) add("size", "handFit", "hand fit start position hold " + HAND_FITS.map((f) => f.label).join(" "), <div className="space-y-1">
    <Lead>Pick how it sits in your hand, then fine-tune below.</Lead>
    <div className="flex flex-wrap gap-1" role="group" aria-label="Hand fit">
      {HAND_FITS.map((f) => <Button key={f.id} size="xs" data-gun-fit={f.id} title={f.note} aria-pressed={fitted?.id === f.id} variant={fitted?.id === f.id ? "subtle" : "default"}
        onClick={() => { if (!fitted) before.set(url, now); wear({ ...f.hand, ...f.size }); }}>{f.label}</Button>)}
      {mine && fitted ? <Button size="xs" variant="ghost" data-gun-fit="mine" title="The place you had before" onClick={() => wear(mine)}><RotateCcw /> Yours</Button> : null}
    </div></div>, FIRST);
  scale("fpScale", FIRST); scale("fpWidth", FIRST);
  for (const [key, label] of PLACE) ball("size", key, label, -0.25, 0.25, 0.01, "", "gun position place move x y z", FIRST);
  add("size", "reset1p", "reset first person 1p size place", <Button size="xs" variant="ghost" data-gun-reset-1p="" onClick={reset1p}><RotateCcw /> Reset 1P only</Button>, FIRST);
  scale("tpScale", THIRD); scale("tpWidth", THIRD);
  add("size", "reset3p", "reset third person 3p size", <Button size="xs" variant="ghost" data-gun-reset-3p="" onClick={reset3p}><RotateCcw /> Reset 3P only</Button>, THIRD);
  add("size", "finish", "look finish colour material texture shine metal brightness paint", <div className="space-y-1.5" data-gun-finish="">
    {kit ? <div className="flex flex-wrap gap-1" role="group" aria-label="Look it over">
      {viewsFor("gun").map((w) => <Button key={w.id} size="xs" variant="ghost" onClick={() => { kit.lookOver = { yaw: w.yaw, pitch: w.pitch, zoom: w.zoom }; changed(); }}>{w.label}</Button>)}
      <Button size="xs" onClick={() => { kit.lookOver = null; changed(); }}>In hand</Button>
    </div> : null}
    <Knobs url={url} part="gun" kind="Gun" only={FINISH} done={changed} />
  </div>, "Finish");

  /* ---- aiming */
  add("aim", "adsScope", "this gun all guns", <Segmented size="xs" aria-label="Change aiming for" value={scope} onChange={(s) => setScope(s as typeof scope)}
    options={[{ value: "this", label: "This gun" }, { value: "all", label: "All guns" }]} />);
  if (scope === "this") add("aim", "aimLook", "aiming look smaller slimmer rear sights bulky", <div className="flex flex-wrap gap-1" role="group" aria-label="Aiming look">
    {AIM_LOOKS.map((l) => { const size = lookSize(full, l.size), on = Math.abs(persp - l.persp) < 1e-6 && Math.abs((v.adsSize ?? lookSize(full, 1)) - size) < 1e-6;
      return <Button key={l.id} size="xs" data-gun-aim-look={l.id} aria-pressed={on} variant={on ? "subtle" : "default"} onClick={() => { setValue(url, "gun", "adsPersp", l.persp); put("adsSize", size); }}>{l.label}</Button>; })}
  </div>);
  for (const s of ADS_TUNE_SLIDERS) {
    const label = AIM_NAMES[s.id]!, words = `${s.label} ads aim down sights`, all = ALL_GUNS[s.id];
    if (scope === "this") add("aim", s.id, words, <Row data-gun-ads-row={s.id} data-gun-ads-scope="this" label={label} min={s.min} max={s.max} step={s.step} unit={s.unit}
      title={s.id === "adsPersp" ? "Makes the near end of the gun smaller, so the rear sight lines up with the front one" : undefined}
      value={v[s.id] ?? (s.id === "adsSize" ? defaultAdsSize(full) : s.id === "adsPersp" ? persp : s.fallback)} onChange={(n) => put(s.id, n)} />);
    else if (all) add("aim", s.id, words, <Row data-gun-ads-row={s.id} data-gun-ads-scope="all" label={label} step={s.step} unit={s.unit}
      {...(s.id === "adsSize" ? { min: 0.5, max: 1.5 } : { min: s.min, max: s.max })}
      value={tidy(all.base + adsPose[all.key] * all.per)} onChange={(n) => saveAds({ ...adsPose, [all.key]: tidy((n - all.base) / all.per) })} />);
  }
  if (scope === "this") own("aim", "aim", "Zoom speed", "ads");
  if (gun && sniper) add("aim", "scope", SNIPER_WORDS, <SniperAdsPanel ads={gun.ads} embedded />, "Sniper scope · kept per kind of scope");

  /* ---- sights */
  add("sights", "sightEditor", "sight editor iron optic front rear ring dot glow elevation windage merge reticle", <SightEditor key={sightTurn} gun={adsGunOf(full)} name={name} onSaved={resight} />);

  /* ---- kick */
  own("kick", "kick", "Kick", "recoil");
  ball("kick", "kickScale", "Kick strength", 0.2, 3, 0.1, "×", "kickback recoil");
  if (kit) add("kick", "kickPreview", "recoil pellets pattern preview spread", <details><summary className="cursor-pointer select-none text-accent">Kick and pellet pattern</summary>
    <RecoilPelletsPanel embedded start={recoilWeaponOf(full)} /></details>);

  /* ---- firing */
  if (kit) {
    const stats = deriveBallistics(full, b, gun!.state.w.damage), limit = cyclicRate({ ...b, rpm: 1200 }, gun!.state.w.rpm_max, gun!.state.len.g_fire ?? 0);
    add("fire", "mode", "fire mode semi burst auto", <Segmented aria-label="Fire mode" className="w-full [&_button]:flex-1 [&_button]:justify-center"
      options={["Semi", "Burst", "Auto"].map((value) => ({ value, label: value }))} value={b.mode} onChange={(mode) => patch({ mode: mode as FireMode })} />);
    if (b.mode === "Burst") { ball("fire", "burstCount", "Burst shots", 2, 5, 1); ball("fire", "gapMs", "Burst gap", 0, 1000, 10, " ms"); }
    ball("fire", "rpm", "Rate limit", 60, 1200, 10, "", "rpm cap shots a minute");
    add("fire", "rpmNow", "rpm rate", <Lead>Fires {Math.round(Math.min(limit, b.rpm))} shots a minute now.</Lead>);
    items.push({ id: "stats", group: "fire", under: "Bullet", words: "muzzle velocity impact damage destruction radius head burst tusk", node: <Lead>{stats.velocity} m/s · {stats.damage} damage · {stats.impact.toFixed(2)}× push · breaks {stats.radius} {stats.radius === 1 ? "block" : "blocks"} out · head burst {stats.canBurst ? "on" : "off"}</Lead> });
  }
  add("fire", "presets", "presets fmj fast mag ext mag rapid switch", <div className="flex flex-wrap gap-1" role="group" aria-label="Presets">
    {PRESETS.map(([key, label, values]) => <Button key={key} size="xs" variant="ghost" data-round-preset={key} onClick={() => { for (const [k, n] of Object.entries(values)) setValue(url, "gun", k, n); changed(); }}>{label}</Button>)}</div>, "Shooting");
  for (const [key, label] of SHOOTING) own("fire", key, label, "bullets ammo sound", "Shooting");
  ball("fire", "bulletMm", "Bullet size", 4, 25, 0.01, "mm", "ballistics calibre", "Bullet");
  ball("fire", "power", "Gun power", 0.5, 6, 0.1, "×", "ballistics", "Bullet");
  ball("fire", "chipScale", "Destruction", 0.2, 3, 0.1, "×", "chip force blocks", "Bullet");
  ball("fire", "flashScale", "Muzzle flash", 0, 3, 0.1, "×", "", "Bullet");
  if (gun) add("fire", "moves", "moves animations play fire reload inspect", <div className="flex flex-wrap gap-1">{gun.info().clips.filter((c) => c !== "g_idle").map((c) =>
    <Button key={c} size="xs" variant="ghost" onClick={() => gun.playMove(c)}>{c.replace(/^g_/, "").replace(/_/g, " ")}</Button>)}</div>, "Play a move");

  /* ---- hands */
  add("hands", "oneHand", "one two hands handed 1h 2h", <div className="flex items-center justify-between"><span className="text-fg-muted">Hands on the gun</span><HandToggle /></div>);
  if (kit) add("hands", "toFit", "hand fit", <Button size="xs" variant="ghost" onClick={() => { setQuery(""); setGroup("size"); }}>Where this gun sits in the hand →</Button>);
  add("hands", "stance", "hold rest walk flight all guns", <Segmented size="xs" aria-label="Hold while" value={stance} onChange={(s) => setStance(s as typeof stance)}
    options={[{ value: "rest", label: "Rest" }, { value: "walk", label: "Walk" }, { value: "fly", label: "Flight" }]} />, "How you hold every gun");
  for (const [key, label, unit] of [["size", "Size", "%"] as const, ...HOLD_AXES]) add("hands", `hold-${key}`, `${label} hold pose all guns arm`, <Row data-gun-hold-row={key} label={label} unit={unit} min={-10} max={15} step={1}
    value={hold[key]} onChange={(n) => saveHold({ ...hold, [key]: n })} />, "How you hold every gun");

  /* ---- attachments, each in the group it changes */
  const partKind = (p: { kind: PartKind }) => p.kind;
  for (const p of parts) {
    const g = PART_GROUP[p.id] ?? "fire", label = NAMES[p.id] ?? p.kind, off = partOff(url).includes(p.id);
    add(g, `part-${p.id}`, `${label} attachment part ${settingsFor(p.kind).map((s) => s.label).join(" ")}`, <details data-gun-part={p.id} className="rounded-md border border-border px-2 py-1">
      <summary className="cursor-pointer select-none">{label} on this gun{off ? " · off" : ""}</summary>
      <div className="flex flex-col gap-1.5 pt-1.5">
        <Button size="xs" className="self-start" onClick={() => { setOff(url, p.id, !off); changed(); }}>{off ? "Attach" : "Detach"}</Button>
        <Knobs url={url} part={p.id} kind={partKind(p)} done={changed} />
      </div></details>, "Attachments");
  }

  const reset = (g: GroupId) => {
    const base = defaultsFor(full), back = (...keys: (keyof Ballistics)[]) => { if (kit) patch(Object.fromEntries(keys.map((k) => [k, base[k]]))); };
    if (g === "size") { dropValues(url, "gun", SCALE_TUNE_SLIDERS.map((s) => s.id)); back("handX", "handY", "handZ"); }
    if (g === "aim") { if (scope === "all") saveAds(); else { dropValues(url, "gun", [...ADS_TUNE_SLIDERS.map((s) => s.id), "aim"]); if (sniper) gun!.ads.resetProfile(); } }
    if (g === "sights") {
      try { const all = JSON.parse(localStorage.getItem(SIGHT_STORAGE_KEY) ?? "{}"); if (all.worn) { delete all.worn[adsGunOf(full)]; localStorage.setItem(SIGHT_STORAGE_KEY, JSON.stringify(all)); } } catch { /* storage blocked */ }
      resight(); freshSight();
    }
    if (g === "kick") { dropValues(url, "gun", ["kick"]); back("kickScale"); }
    if (g === "fire") { drop(SHOOTING.map(([k]) => k)); back("mode", "burstCount", "gapMs", "rpm", "bulletMm", "power", "chipScale", "flashScale"); }
    if (g === "hands") saveHold();
    for (const p of parts) if ((PART_GROUP[p.id] ?? "fire") === g) resetPart(url, p.id);
    changed();
  };

  const q = query.trim();
  /* every group stays mounted, so a row can be found whichever one is open */
  return <div data-gun-settings-body="" className="flex flex-col gap-2">
    <label className="flex h-7 items-center gap-1.5 rounded-md border border-border px-2 text-fg-muted">
      <Search className="size-3.5 shrink-0" />
      <input type="search" data-gun-settings-search="" aria-label="Find a gun setting" placeholder="Find a setting" value={query} onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Escape") setQuery(""); }} className="min-w-0 flex-1 bg-transparent text-fg outline-none" />
    </label>
    <div className="grid grid-cols-3 gap-1" role="tablist" aria-label="Gun settings">
      {GROUPS.map((g) => <Button key={g.id} size="xs" role="tab" data-gun-tab={g.id} aria-selected={!q && group === g.id} variant={!q && group === g.id ? "subtle" : "ghost"} className="px-1"
        onClick={() => { setQuery(""); setGroup(g.id); }}>{g.label}</Button>)}
    </div>
    {GROUPS.map((g) => {
      const mineRows = items.filter((i) => i.group === g.id), show = q ? mineRows.filter((i) => matches(q, i.words, i.under, g.label)) : mineRows;
      const subs = [...new Set(show.map((i) => i.under))];
      return <section key={g.id} role="tabpanel" aria-label={g.label} data-gun-group={g.id} hidden={q ? !show.length : group !== g.id} className="space-y-1.5">
        <div className="flex items-center justify-between">
          <b>{g.label}</b>
          <Button size="xs" variant="ghost" data-gun-group-reset={g.id} aria-label={`Reset ${g.label}`} onClick={() => reset(g.id)}
            title={g.id === "size" ? "Size and place as made. The finish has its own reset." : g.id === "aim" && scope === "all" ? "Aiming for all guns, as made" : g.id === "hands" ? "This hold, for all guns, as made" : `${g.label} as made, for this gun`}><RotateCcw /> Reset</Button>
        </div>
        {subs.map((u) => <div key={u ?? ""} className={u ? "space-y-1 border-t border-border pt-1.5" : "space-y-1"}>
          {u ? <h3 className="font-semibold text-accent">{u}</h3> : null}
          {show.filter((i) => i.under === u).map((i) => <div key={i.id} data-gun-setting={i.id}>{i.node}</div>)}
        </div>)}
      </section>;
    })}
    {q && !items.some((i) => matches(q, i.words, i.under, GROUPS.find((g) => g.id === i.group)!.label)) ? <p role="status" className="text-fg-muted">No gun setting matches “{q}”.</p> : null}
    {!kit ? <Lead>Fire mode, bullet and place in the hand are here while you hold the gun in Play.</Lead> : null}
  </div>;
}
