"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Crosshair, Download, GripVertical, MapPin, Minus, Plus, RotateCcw, X } from "lucide-react";
import { Button, Input, Segmented, Slider, Switch, Tabs, TabsContent, TabsList, TabsTrigger } from "@/core/ui";
import { useMobCtx } from "../hub/mob/mobCtx";
import { createDefenseBuild } from "./defenseBuild";
import { materialOf } from "./shred";
import {
  DEFAULT_SND_RULES, SND_MAPS, createSndMatch, sndConfigError, stepSnd,
  type Point, type SndAction, type SndMapConfig, type SndMatch, type SndRules, type Team,
} from "./sndMatch";
import {
  AMBUSH_WINDOW_MS, DEFAULT_DUEL, HARD_BLOCKS, HIT_ZONES, SKILL_PRESETS, SOFT_BLOCKS,
  bulletDamage, simulateAmbush, type DuelOptions, type GunRules, type MpCombatRules, type SoftBlock,
} from "./mpCombatRules";

import { deriveCombatPreview, useModHub } from "./modHubPresets";

const sides = ["A", "B"] as const;
const fmt = (n: number) => Number(n.toFixed(2));
const pct = (n: number) => Math.round(n * 100) + "%";
const label = (s: string) => s[0]!.toUpperCase() + s.slice(1).replaceAll("_", " ");
const card = "space-y-2 rounded-lg border border-border bg-elevated/40 p-2.5";
const row = "flex flex-wrap items-center justify-between gap-2";
const heading = "text-large font-semibold";
const options = (keys: string[]) => keys.map(value => ({ value, label: value }));
type Change<T> = (value: T) => void;

function Tune({ name, value, change, max, min = 0, step = 1, format = String }: {
  name: string; value: number; change: Change<number>; max: number; min?: number; step?: number;
  format?: (value: number) => string;
}) {
  return <div className="grid grid-cols-[minmax(6rem,1fr)_1.65fr] items-center gap-2">
    <span>{name}</span>
    <Slider aria-label={name} min={min} max={max} step={step} value={[value]}
      readout={format} onValueChange={v => change(v[0]!)} />
  </div>;
}

function Toggle({ name, checked, change }: { name: string; checked: boolean; change: Change<boolean> }) {
  return <label className="flex items-center gap-2">
    <Switch size="sm" aria-label={name} checked={checked} onCheckedChange={change} />{name}
  </label>;
}

function Numeric({ name, value, change, step = 1 }: { name: string; value: number; change: Change<number>; step?: number }) {
  // Allow transient blanks and minus signs when typing world coordinates.
  const [draft, setDraft] = React.useState<string | null>(null);
  return <label className="min-w-0 space-y-1 text-fg-muted">{name}
    <Input mono className="mt-1 text-fg" type="number" step={step} value={draft ?? value}
      onChange={e => {
        setDraft(e.target.value);
        if (Number.isFinite(e.target.valueAsNumber)) change(e.target.valueAsNumber);
      }} onBlur={() => setDraft(null)} />
  </label>;
}

function Coordinates({ name, point, change }: { name: string; point: Point; change: Change<Point> }) {
  return (["x", "y", "z"] as const).map(k =>
    <Numeric key={k} name={name + " " + k.toUpperCase()} value={point[k]} change={n => change({ ...point, [k]: n })} />);
}

type MapKey = keyof typeof SND_MAPS | "custom";
const defenseMaps = ["nuketown", "hijacked", "arena", "moon_crater"];
const liveKit = () => useMobCtx.getState().c?.stage()?.playKit();

function DefenseBuild({ initialMap }: { initialMap: MapKey }) {
  const [preset, setPreset] = React.useState(initialMap === "hijacked" ? "hijacked" : "nuketown");
  const kit = liveKit();
  const budget = kit?.edits.defenseBudget;
  const map = budget?.snapshot().map ?? preset;
  const preview = React.useMemo(() => createDefenseBuild(map), [map]);
  const stock = budget ?? preview;
  const inventory = stock.inventory();
  const remaining = inventory.reduce((sum, item) => sum + item.count, 0);
  const [, refresh] = React.useReducer(n => n + 1, 0);
  // Play owns the mutable stock, including while the lab is closed.
  React.useEffect(() => {
    const timer = window.setInterval(() => {
      const current = liveKit();
      if (current !== kit || current?.edits.defenseBudget !== budget ||
        budget?.inventory().some((item, i) => item.count !== inventory[i]!.count)) refresh();
    }, 250);
    return () => window.clearInterval(timer);
  }, [kit, budget, inventory]);

  function apply(next: string, enabled: boolean) {
    setPreset(next);
    kit?.edits.setDefenseBudget(enabled ? createDefenseBuild(next) : undefined);
    refresh();
  }
  return <section className={card} aria-label="Defense Build">
    <div className={row}>
      <h3 className={heading}>Defense Build</h3>
      <label className="flex items-center gap-1.5">
        {budget ? remaining + "/" + stock.cap + " left" : kit ? "Free build" : "Preview"}
        <Switch size="sm" aria-label="Limit defense blocks" disabled={!kit} checked={!!budget}
          onCheckedChange={enabled => apply(map, enabled)} />
      </label>
      <Button size="xs" variant="ghost" disabled={!budget} onClick={() => apply(map, true)}><RotateCcw />Reset</Button>
    </div>
    <Segmented aria-label="Defense map preset" size="xs" className="h-auto w-full flex-wrap justify-center"
      options={defenseMaps.map(value => ({ value, label: label(value) }))} value={map}
      onChange={next => apply(next, !!budget)} />
    <p className="text-fg-muted">{budget ? "Choose a block to equip. Breaking it returns it to stock." :
      kit ? "Turn on limits to use this stock." : "Enter Play to enable limited stock."}</p>
    <div className="grid gap-0.5">
      {inventory.map(({ block, count, limit, density }) => <Button key={block} size="xs" variant="ghost"
        className="h-auto flex-wrap justify-between gap-1 py-1" disabled={!budget || !count}
        onClick={() => kit?.equip({ id: block, label: label(block), kind: "block", colour: materialOf(block).colour })}>
        <span className="flex-1 text-left">{label(block)}</span>
        <span className="rounded bg-accent-soft px-1.5 text-small text-accent">
          {density}{block === "planks" ? " · ¼ log" : block === "iron_block" ? " · Stops & embeds" : ""}
        </span>
        <span className="w-10 text-right tabular-nums">{count}/{limit}</span>
      </Button>)}
    </div>
  </section>;
}

function MapEditor({ map, change }: { map: SndMapConfig; change: Change<SndMapConfig> }) {
  const [side, setSide] = React.useState<Team>("A");
  const [site, setSite] = React.useState(false);
  const [index, setIndex] = React.useState(0);
  const spawns = map.spawns[side], target = map.sites[side];
  const selected = Math.min(index, spawns.length - 1);
  const point = site ? target.center : spawns[selected]!;
  const { min, max } = map.bounds;
  const w = max.x - min.x, h = max.z - min.z;
  const setSpawns = (points: Point[]) => change({ ...map, spawns: { ...map.spawns, [side]: points } });
  const setSiteData = (data: typeof target) => change({ ...map, sites: { ...map.sites, [side]: data } });
  const place = (p: Point) => site ? setSiteData({ ...target, center: p }) :
    setSpawns(spawns.map((v, i) => i === selected ? p : v));
  const marker = site ? "Site " + side : "Spawn " + side + (selected + 1);
  const size = Math.max(w, h) / 55;
  return <section className={card}>
    <div className={row}>
      <Segmented aria-label="Marker" size="xs" value={site ? "Site" : "Spawn"} options={options(["Spawn", "Site"])}
        onChange={v => setSite(v === "Site")} />
      <Segmented aria-label="Side" size="xs" value={side} onChange={v => setSide(v as Team)}
        options={sides.map(value => ({ value, label: (site ? "Site " : "Team ") + value }))} />
      {!site && <div className="flex items-center gap-1">
        <Button size="iconXs" aria-label="Remove spawn" disabled={spawns.length <= 1} onClick={() => {
          setSpawns(spawns.filter((_, i) => i !== selected));
          setIndex(Math.max(0, selected - 1));
        }}><Minus /></Button>
        <Button size="iconXs" aria-label="Add spawn" disabled={spawns.length >= 32} onClick={() => {
          setSpawns([...spawns, { ...point, x: point.x + (side === "A" ? 2 : -2) }]);
          setIndex(spawns.length);
        }}><Plus /></Button>
      </div>}
    </div>
    {w > 0 && h > 0 && <Button className="relative block h-auto w-full cursor-crosshair overflow-hidden rounded-md bg-panel p-0"
      aria-label={"Place " + marker + " on map"} onClick={e => {
        if (!e.detail) return;
        const rect = e.currentTarget.getBoundingClientRect();
        place({ x: Math.round(min.x + (e.clientX - rect.left) / rect.width * w), y: point.y,
          z: Math.round(min.z + (e.clientY - rect.top) / rect.height * h) });
      }}>
      <svg viewBox={[min.x, min.z, w, h].join(" ")} preserveAspectRatio="none" aria-hidden
        style={{ width: "100%", height: "9rem" }}>
        {Array.from({ length: 9 }, (_, i) => <path key={i} className="text-border" fill="none" stroke="currentColor"
          strokeWidth={size * 0.09} d={`M${min.x + w * (i + 1) / 10} ${min.z}v${h} M${min.x} ${min.z + h * (i + 1) / 10}h${w}`} />)}
        {sides.map(s => {
          const b = map.sites[s];
          return <g key={s} className={s === "A" ? "text-accent" : "text-warn"} fill="currentColor">
            <circle cx={b.center.x} cy={b.center.z} r={Math.max(0, b.radius)} fillOpacity=".18"
              stroke="currentColor" strokeWidth={size * 0.35} />
            <text x={b.center.x} y={b.center.z} textAnchor="middle" dominantBaseline="central" fontSize={size * 2.7}>{s}</text>
            {map.spawns[s].map((p, i) => <circle key={i} cx={p.x} cy={p.z} r={size * 0.7} />)}
          </g>;
        })}
        <circle cx={point.x} cy={point.z} r={(site ? Math.max(0, target.radius) : 0) + size * 1.35}
          fill="none" stroke="currentColor" strokeWidth={size * 0.35} />
      </svg>
    </Button>}
    <p className="text-fg-muted">Click to place <strong className="text-fg">{marker}</strong> · X across, Z down, Y height in blocks</p>
    {!site && <div className="flex flex-wrap gap-1">{spawns.map((_, i) =>
      <Button key={i} size="xs" aria-pressed={selected === i} variant={selected === i ? "subtle" : "ghost"}
        onClick={() => setIndex(i)}>{side}{i + 1}</Button>)}</div>}
    <div key={marker} className={site ? "grid grid-cols-4 gap-2" : "grid grid-cols-3 gap-2"}>
      <Coordinates name={site ? "Site" : "Spawn"} point={point} change={place} />
      {site && <Numeric name="Radius" value={target.radius} change={radius => setSiteData({ ...target, radius })} />}
    </div>
    <div className="grid grid-cols-3 gap-2">
      <Coordinates name="Min" point={min} change={v => change({ ...map, bounds: { min: v, max } })} />
      <Coordinates name="Max" point={max} change={v => change({ ...map, bounds: { min, max: v } })} />
    </div>
  </section>;
}

function RulesEditor({ rules: r, change }: { rules: SndRules; change: Change<SndRules> }) {
  const patch = (delta: Partial<SndRules>) => change({ ...r, ...delta });
  return <section className={card}>
    <div className={row}><h3 className={heading}>Round rules</h3><span className="text-accent">{r.teamSize}v{r.teamSize} · First to {r.roundsToWin}</span></div>
    <div className="grid grid-cols-3 gap-2">
      <Numeric name="Per team" value={r.teamSize} change={teamSize => patch({ teamSize })} />
      <Numeric name="Wins" value={r.roundsToWin} change={roundsToWin => patch({ roundsToWin })} />
      <Numeric name="Swap every" value={r.swapEvery} change={swapEvery => patch({ swapEvery })} />
      {([["countdownMs", "Prep"], ["roundMs", "Round"], ["bombMs", "Fuse"], ["plantMs", "Plant"],
        ["roundEndMs", "Break"], ["swapMs", "Swap"]] as const).map(([k, name]) =>
        <Numeric key={k} name={name + " (s)"} step={0.5} value={r[k] / 1000} change={n => patch({ [k]: n * 1000 })} />)}
    </div>
    <div className={row}>Defuse hold<Segmented size="xs" aria-label="Defuse hold" value={String(r.defuseMs)}
      options={[{ value: "5000", label: "5 s" }, { value: "7500", label: "7.5 s" }]}
      onChange={v => patch({ defuseMs: Number(v) })} /></div>
    <div className={row}>
      <Toggle name="Lock to map" checked={r.lockIn} change={lockIn => patch({ lockIn })} />
      <Toggle name="Allow leaving" checked={r.allowLeave} change={allowLeave => patch({ allowLeave })} />
    </div>
    <div className={row}>Exit or disconnect
      <Segmented size="xs" aria-label="Exit penalty" value={r.leavePenalty}
        options={[{ value: "forfeit", label: "Team forfeits" }, { value: "lose_stake", label: "Lose stake" }]}
        onChange={v => patch({ leavePenalty: v as SndRules["leavePenalty"] })} />
    </div>
    <div className="grid grid-cols-2 items-end gap-2 border-t border-border pt-2">
      <Numeric name="Coins per player" value={r.currencyPerPlayer} change={currencyPerPlayer => patch({ currencyPerPlayer })} />
      <div className="py-1"><Toggle name="Stake rare gun" checked={r.requireWeapon} change={requireWeapon => patch({ requireWeapon })} /></div>
    </div>
    <p className="text-fg-muted">Winners split {2 * r.teamSize * r.currencyPerPlayer} coins{r.requireWeapon && ` and ${r.teamSize * 2} guns with their camos and attachments`}.</p>
  </section>;
}

function MatchPreview({ map, rules }: { map: SndMapConfig; rules: SndRules }) {
  const [m, setMatch] = React.useState<SndMatch | null>(null);
  function start() {
    const players = sides.flatMap(team => Array.from({ length: rules.teamSize }, (_, i) => {
      const id = team + (i + 1);
      return { team, id, currency: rules.currencyPerPlayer, wagerWeaponId: id,
        inventory: [{ instanceId: id, gunId: "M4", camoId: "gold", attachments: ["reflex"] }] };
    }));
    setMatch(stepSnd(createSndMatch(map, rules, players), { type: "start" }));
  }
  if (!m) return <Button className="w-full" onClick={start}>Simulate {rules.teamSize}v{rules.teamSize} with sample stakes</Button>;
  const dispatch = (...actions: SndAction[]) => setMatch(actions.reduce(stepSnd, m));
  const attackers = m.players.filter(p => p.team === m.attacking && p.alive);
  const defenders = m.players.filter(p => p.team !== m.attacking && p.alive);
  const carrier = m.bomb?.kind === "carried" ? m.bomb.id : null;
  const remaining = m.hold?.remainingMs ?? m.remainingMs;
  return <section className={card}>
    <div className={row}>
      <span className={heading}>Round {m.round} · A {m.score.A} – {m.score.B} B</span>
      <Button size="xs" variant="ghost" onClick={() => setMatch(null)}><RotateCcw /> Reset preview</Button>
    </div>
    <p aria-live="polite" className="text-accent">
      {m.winner ? `Team ${m.winner} won${m.forfeitedBy ? " by forfeit" : ""}` :
        `${label(m.phase)} · ${m.remainingMs / 1000}s · ${m.attacking} attacks`}
      {m.hold && ` · ${label(m.hold.kind)} ${m.hold.site} in ${remaining / 1000}s`}
    </p>
    {m.lastRound && <p>Last round · {m.lastRound.winner} won by {m.lastRound.reason}</p>}
    {m.winner ? <p>Paid out {m.payouts.reduce((sum, p) => sum + p.currency, 0)} coins and {m.payouts.filter(p => p.weapon).length} guns.</p> :
      <div className="flex flex-wrap gap-1">
        <Button size="xs" variant="subtle" onClick={() => dispatch({ type: "tick", ms: remaining })}>
          Advance {remaining / 1000}s</Button>
        {m.hold ? <Button size="xs" onClick={() => dispatch({ type: "cancel", id: m.hold!.id })}>Cancel hold</Button> : <>
          {m.phase === "live" && carrier && sides.map(site => <Button size="xs" key={site}
            onClick={() => dispatch({ type: "move", id: carrier, position: map.sites[site].center },
              { type: "plant", id: carrier, site })}>Plant {site}</Button>)}
          {m.bomb?.kind === "planted" && defenders[0] && <Button size="xs" onClick={() => {
            if (m.bomb?.kind === "planted") dispatch({ type: "move", id: defenders[0]!.id, position: m.bomb.position },
              { type: "defuse", id: defenders[0]!.id });
          }}>Defuse {m.bomb.site}</Button>}
        </>}
        {(m.phase === "live" || m.phase === "planted") && sides.map(team =>
          <Button key={team} size="xs" onClick={() => dispatch(...(team === m.attacking ? attackers : defenders)
            .map(p => ({ type: "eliminate" as const, id: p.id })))}>Wipe {team}</Button>)}
        {rules.allowLeave && <Button size="xs" variant="danger" onClick={() => dispatch({
          type: "leave", id: m.players.find(p => !p.left)!.id,
        })}>Leave as {m.players.find(p => !p.left)!.id}</Button>}
        {m.bomb?.kind === "dropped" && attackers[0] && <Button size="xs" onClick={() => {
          if (m.bomb?.kind === "dropped") dispatch({ type: "move", id: attackers[0]!.id, position: m.bomb.position },
            { type: "pickup", id: attackers[0]!.id });
        }}>Recover bomb</Button>}
      </div>}
  </section>;
}

function CombatLab({ rules: r, change, gunId, selectGun }: {
  rules: MpCombatRules; change: Change<MpCombatRules>; gunId: string; selectGun: Change<string>;
}) {
  const [duel, setDuel] = React.useState<DuelOptions>(DEFAULT_DUEL);
  const [block, selectBlock] = React.useState<SoftBlock>("wood_planks");
  const g = r.guns[gunId]!, b = g.blocks[block];
  const patch = (delta: Partial<MpCombatRules>) => change({ ...r, ...delta });
  const editGun = (delta: Partial<GunRules>) => patch({ guns: { ...r.guns, [gunId]: { ...g, ...delta } } });
  const editBlock = (key: SoftBlock, delta: Partial<typeof b>) =>
    editGun({ blocks: { ...g.blocks, [key]: { ...g.blocks[key], ...delta } } });
  const body = bulletDamage(r, gunId), head = bulletDamage(r, gunId, "head");
  const through = bulletDamage(r, gunId, "upper_chest", { layers: [{ block, thickness: 1 }] });
  const result = simulateAmbush(r, gunId, duel);
  const percent = { max: 1, step: 0.05, format: pct };
  return <>
    <section className={card}>
      <div className={row}><h3 className={heading}>Damage per hit</h3>
        <Segmented size="xs" aria-label="Gun profile" options={options(Object.keys(r.guns))} value={gunId} onChange={selectGun} />
      </div>
      <div className="grid grid-cols-3 gap-2 rounded-md bg-accent-soft p-2 text-center text-accent">
        <span><strong>{fmt(body.hp)}</strong> HP</span><span><strong>{fmt(body.hearts)}</strong> hearts</span><span><strong>{body.shots}</strong> chest hits</span>
      </div>
      <p className="text-fg-muted">{head.shots} head hits · {((body.shots ?? 1) - 1) * duel.shotIntervalMs} ms chest TTK before burst protection</p>
      <Tune name="Base body hits" min={1} max={12} value={r.bulletsToKillBody} change={bulletsToKillBody => patch({ bulletsToKillBody })} />
      <Tune name={gunId + " power"} min={0.1} max={4} step={0.05} value={g.bulletPowerScale} change={bulletPowerScale => editGun({ bulletPowerScale })} />
      <Tune name="Max HP" min={10} max={300} step={5} value={r.playerMaxHp} change={playerMaxHp => patch({ playerMaxHp })} />
      <Tune name="Max hearts" min={1} max={50} value={r.playerMaxHearts} change={playerMaxHearts => patch({ playerMaxHearts })} />
    </section>
    <section className={card}>
      <h3 className={heading}>Hit multipliers & movement</h3>
      {HIT_ZONES.map(zone => <Tune key={zone} name={label(zone)} min={0.1} max={3} step={0.05}
        value={r.hitZones[zone]} change={v => patch({ hitZones: { ...r.hitZones, [zone]: v } })} />)}
      <Tune name="Flinch kick" max={5} step={0.1} value={r.flinchKick} change={flinchKick => patch({ flinchKick })} />
      <Tune name="Hit slowdown" {...percent} value={r.movementSlowOnHit} change={movementSlowOnHit => patch({ movementSlowOnHit })} />
    </section>
    <section className={card}>
      <div className={row}><h3 className={heading}>Turn-on lab</h3>
        <div className="flex gap-1">{Object.entries(SKILL_PRESETS).map(([name, skill]) =>
          <Button key={name} size="xs" variant={JSON.stringify(skill) === JSON.stringify(r.skill) ? "subtle" : "ghost"}
            onClick={() => patch({ skill })}>{label(name)}</Button>)}</div>
      </div>
      <Tune name="250 ms body cap" {...percent} min={0.05} value={r.skill.antiOneShotCap}
        change={antiOneShotCap => patch({ skill: { ...r.skill, antiOneShotCap } })} />
      <Tune name="Head bonus" min={1} max={2.5} step={0.05} value={r.skill.headshotSkillMultiplier}
        change={headshotSkillMultiplier => patch({ skill: { ...r.skill, headshotSkillMultiplier } })} />
      <Tune name="Strafe boost" {...percent} value={r.skill.evasionStrafeBoost}
        change={evasionStrafeBoost => patch({ skill: { ...r.skill, evasionStrafeBoost } })} />
      <Tune name="Grace (ms)" max={1500} step={50} value={r.skill.turnSnapGrace}
        change={turnSnapGrace => patch({ skill: { ...r.skill, turnSnapGrace } })} />
      <div className="space-y-2 border-t border-border pt-2">
        <div className={row}><strong>Ambush simulation</strong>
          <Toggle name="Strafe" checked={duel.strafe} change={strafe => setDuel({ ...duel, strafe })} /></div>
        <Tune name="Turn delay (ms)" max={1000} step={25} value={duel.reactionMs} change={reactionMs => setDuel({ ...duel, reactionMs })} />
        <Tune name="Shot gap (ms)" min={50} max={500} step={10} value={duel.shotIntervalMs} change={shotIntervalMs => setDuel({ ...duel, shotIntervalMs })} />
        {([["ambusherAccuracy", "Attacker aim"], ["counterAccuracy", "Return aim"], ["counterHeadshots", "Return head %"]] as const)
          .map(([key, name]) => <Tune key={key} name={name} {...percent} value={duel[key]} change={n => setDuel({ ...duel, [key]: n })} />)}
        <div aria-live="polite" className="rounded-md bg-panel p-2">
          <strong className={result.winner === "defender" ? "text-up" : "text-fg"}>
            {result.winner === "draw" ? "Draw" : label(result.winner) + " wins"} · {result.elapsedMs} ms
          </strong>
          <p>Attacker {fmt(result.ambusherHp)} HP · Defender {fmt(result.defenderHp)} HP</p>
          <p className="text-fg-muted">{result.attackHits} hits taken · {result.counterHits} returned · {result.heads} headshots</p>
        </div>
      </div>
    </section>
    <section className={card} key={gunId}>
      <h3 className={heading}>{gunId} · Power retained</h3>
      {g.collateralRetention.map((v, i) => <Tune key={i} name={i ? "After 2 players" : "After 1 player"} {...percent}
        value={v} change={n => editGun({ collateralRetention: i ? [g.collateralRetention[0]!, Math.min(g.collateralRetention[0]!, n)] :
          [n, Math.min(n, g.collateralRetention[1]!)] })} />)}
      <p className="text-fg-muted">Select a material to tune its thickness and power loss.</p>
      <div className="flex flex-wrap gap-2">
        {SOFT_BLOCKS.map(k => <div key={k} className="flex items-center gap-1">
          <Switch size="sm" aria-label={"Penetrate " + label(k)} checked={g.blocks[k].enabled} onCheckedChange={enabled => editBlock(k, { enabled })} />
          <Button size="xs" variant={block === k ? "subtle" : "ghost"} onClick={() => selectBlock(k)}>{label(k)}</Button>
        </div>)}
      </div>
      <p className="text-accent">{label(block)} · {fmt(through.hp)} HP through one block</p>
      <Tune name="Per block" {...percent} value={b.retention} change={retention => editBlock(block, { retention })} />
      <Tune name="Max blocks" min={1} max={8} step={0.5} value={b.maxThickness} change={maxThickness => editBlock(block, { maxThickness })} />
      <p className="text-fg-muted">Always stops bullets · {HARD_BLOCKS.map(label).join(", ")}</p>
    </section>
  </>;
}

export function SndMatchPanel({ onClose }: { onClose: () => void }) {
  const [initial] = React.useState(() => useModHub.getState().config);
  const [maps, setMaps] = React.useState({ ...SND_MAPS, custom: { ...SND_MAPS.nuketown, id: "custom" } });
  const [key, setKey] = React.useState<MapKey>(initial.combat.sndMap);
  const [rules, setRules] = React.useState(() => ({ ...DEFAULT_SND_RULES, ...initial.combat.sndRules }));
  const [combat, setCombat] = React.useState(() => deriveCombatPreview(initial).rules);
  const [gun, setGun] = React.useState("M4");
  const [position, setPosition] = React.useState<{ left: number; top: number }>();
  const drag = React.useRef<{ x: number; y: number } | null>(null);
  const map = maps[key], error = sndConfigError(map, rules);
  const update = (value: SndMapConfig) => setMaps({ ...maps, [key]: value });

  function download() {
    if (error) return;
    const spec = {
      version: 1, target: "Fabric", mode: "search_and_destroy", coordinates: "map-local blocks, Y up",
      map, rules, combat: { ...combat, ambushWindowMs: AMBUSH_WINDOW_MS, impenetrable: HARD_BLOCKS },
    };
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(spec, null, 2)], { type: "application/json" }));
    link.download = "snd-" + map.id.replace(/[^a-zA-Z0-9_-]/g, "_") + ".json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  if (typeof document === "undefined") return null;
  return createPortal(
    <aside aria-label="Search and Destroy lab" style={position ?? { right: "2vw", top: "6dvh" }}
      onWheel={e => e.stopPropagation()}
      className="fixed z-[160] flex max-h-[88dvh] w-[min(26rem,96vw)] flex-col overflow-hidden rounded-xl border border-border bg-panel text-plain text-fg shadow-2xl">
      <header className="flex items-center gap-2 px-3 pt-3">
        <div className="flex flex-1 cursor-grab touch-none items-center gap-2 select-none"
          onPointerDown={e => {
            const box = e.currentTarget.closest("aside")!.getBoundingClientRect();
            drag.current = { x: e.clientX - box.left, y: e.clientY - box.top };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onLostPointerCapture={() => { drag.current = null; }}
          onPointerMove={e => {
            if (!drag.current) return;
            const box = e.currentTarget.closest("aside")!;
            setPosition({ left: Math.max(0, Math.min(innerWidth - box.offsetWidth, e.clientX - drag.current.x)),
              top: Math.max(0, Math.min(innerHeight - box.offsetHeight, e.clientY - drag.current.y)) });
          }}>
          <GripVertical size={15} className="text-fg-muted" /><h2 className="text-large font-semibold">Search & Destroy</h2>
        </div>
        <span className="text-fg-muted">{rules.teamSize}v{rules.teamSize} · {gun}</span>
        <Button size="iconXs" aria-label="Close S&D lab" variant="ghost" onClick={onClose}><X /></Button>
      </header>
      <Tabs defaultValue="map" className="flex min-h-0 flex-col px-3 pt-2">
        <TabsList aria-label="S&D lab" className="h-auto w-full shrink-0">
          <TabsTrigger value="map" className="h-7 flex-1 px-1 text-plain"><MapPin size={13} />S&D & map</TabsTrigger>
          <TabsTrigger value="combat" className="h-7 flex-1 px-1 text-plain"><Crosshair size={13} />TTK, penetration & turn-on</TabsTrigger>
        </TabsList>
        <TabsContent value="map" className="mt-2 space-y-2 overflow-y-auto overscroll-contain pb-3">
          <Segmented aria-label="Map" className="w-full justify-center" value={key} onChange={v => setKey(v as MapKey)}
            options={[{ value: "nuketown", label: "Nuketown" }, { value: "hijacked", label: "BO2 Hijacked" }, { value: "custom", label: "Custom" }]} />
          {key === "custom" && <Input aria-label="Custom map ID" placeholder="Map ID" value={map.id}
            onChange={e => update({ ...map, id: e.target.value })} />}
          <DefenseBuild initialMap={key} />
          <MapEditor key={key} map={map} change={update} />
          <RulesEditor rules={rules} change={setRules} />
          {!error && <MatchPreview key={JSON.stringify([map, rules])} rules={rules} map={map} />}
        </TabsContent>
        <TabsContent value="combat" className="mt-2 space-y-2 overflow-y-auto overscroll-contain pb-3">
          <CombatLab rules={combat} change={setCombat} gunId={gun} selectGun={setGun} />
        </TabsContent>
      </Tabs>
      <footer className={row + " shrink-0 border-t border-border p-3"}>
        <span className="min-w-0 flex-1 truncate text-fg-muted">{label(key)} · {Object.keys(combat.guns).length} gun profiles</span>
        <Button size="sm" variant="primary" disabled={!!error} onClick={download}><Download />Export Mod JSON</Button>
        {error && <p role="alert" className="w-full text-warn">{error}</p>}
      </footer>
    </aside>, document.body,
  );
}
