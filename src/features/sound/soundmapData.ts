/**
 * 🔊 SOUNDMAP (J, 6 Dec 2026: "animations here might also require that sound board matching the visuals at the bottom
 * a sound track that i can edit"). Every animation step and state of the Lanterns project's models, and the sound the
 * mod plays on it: which sound, when (game ticks from the step's start, 20 a second), how loud and at what pitch.
 *
 * Read from the mod (read-only, `LanternLive/mc-allin`, 7 Dec): `web/WebState.java` (each state's entry sound, played
 * by `client/WebFeel.java:167` at 0.5, armed 0.9), `client/WebShooterClient.java`, `web/WebShooters.java`,
 * `web/WebGrab.java`, `RingSounds.java`, `ConstructHammers.java`, `ChargeWarnings.java`; the mod's own `sounds.json`
 * holds only lasso_hum and the two sonic booms (none of them on these models). Steps are 🎞 ANIMMAP's chain ids
 * (`src/features/animmap/maps/*.animmap.json`); the spider, shark and mammoth come from the sound studio's presets.
 *
 * source: "made" (a sound of our own: the mod's `lanternring:` or the studio's), "minecraft" (borrowed from the game),
 * "missing" (nothing plays: `suggest` says what would fit). Import-free so `tests/soundmap.mjs` runs it in plain Node.
 */
export type Source = "made" | "minecraft" | "missing";
export type MapRow = {
  /** The model (🎞 ANIMMAP's thing id) and the animation (its anim id, or "states" for a state with no animation). */
  model: string; anim: string;
  /** The chain step (or variant) id the sound belongs to: the key the track and the mod file use. */
  step: string;
  label: string;
  /** `minecraft:…`, `lanternring:…` or `studio:<preset id>`; none when missing. */
  sound?: string;
  /** When, in game ticks from the step's start (20 a second). */
  tick: number;
  volume: number; pitch: number;
  source: Source;
  /** The mod file (and line) it is played from, or where it was guessed. */
  where?: string;
  /** For a missing one: an existing sound that fits, or what to make. */
  suggest?: string;
  /** The tick is a guess (the mod plays it on an event, not a frame). */
  guessed?: boolean;
};

const mc = (id: string) => `minecraft:${id}`;
const row = (model: string, anim: string, step: string, label: string, sound: string | null, tick: number, volume: number, pitch: number, where: string, more: Partial<MapRow> = {}): MapRow =>
  sound ? { model, anim, step, label, sound, tick, volume, pitch, source: sound.startsWith("minecraft:") ? "minecraft" : "made", where, ...more }
    : { model, anim, step, label, tick, volume: 1, pitch: 1, source: "missing", where, ...more };
const gap = (model: string, anim: string, step: string, label: string, suggest: string, where = "nothing plays in the mod") => row(model, anim, step, label, null, 0, 1, 1, where, { suggest });

const RING = "green-ring", WEB = "webshooters";

export const ROWS: MapRow[] = [
  /* ---- 💍 green ring ---- */
  gap(RING, "idle", "idle", "Idle", "Silent is fine; or a faint minecraft:block.beacon.ambient (0.1) while the ring is charged."),
  gap(RING, "pick-up", "pick-up", "Pick up", "minecraft:entity.item.pickup with minecraft:block.amethyst_block.chime (1.4) on top: the ring's own ring."),
  gap(RING, "use", "use", "Use", "minecraft:block.amethyst_block.resonate (0.8, pitch 1.2): the ring's voice, as every construct already starts with it."),
  gap(RING, "walk-bob", "walk-bob", "Walk bob", "Silent: the game's footsteps already play."),
  gap(RING, "charge", "charge-in", "Charging: lantern up, ring lined up", "minecraft:block.beacon.power_select (0.6, pitch 0.8) as the lantern comes up; 🎞 ANIMMAP named it \"lantern lift\".", "LanternCharge.java plays nothing"),
  gap(RING, "charge", "charge-loop", "Charging: light builds", "Make one: a low hum that rises as the light fills (stand-in: minecraft:block.beacon.ambient, pitch 0.8 rising to 1.4). 🎞 ANIMMAP named it \"charge buzz\".", "LanternCharge.java plays nothing"),
  gap(RING, "charge", "charge-out", "Charging: ring jumps off", "minecraft:block.beacon.activate (0.8, pitch 1.4) with minecraft:block.amethyst_block.chime: charged and off. 🎞 ANIMMAP named it \"ring snap\".", "LanternCharge.java plays nothing"),
  row(RING, "construct", "construct-wall", "Construct: the Wall", mc("block.amethyst_block.place"), 0, 1.0, 0.6, "RingSounds.wall (HeldConstructs.java:420)"),
  row(RING, "construct", "construct-wall", "Construct: the Wall", mc("block.amethyst_block.resonate"), 0, 0.8, 1.0, "RingSounds.wall"),
  row(RING, "construct", "construct-wall", "Construct: the Wall", mc("block.beacon.power_select"), 0, 0.4, 1.8, "RingSounds.wall"),
  row(RING, "construct", "construct-shield", "Construct: Shield in front", mc("item.trident.return"), 0, 0.8, 1.5, "RingSounds.shieldUp (PowerRingItem.java:324)"),
  row(RING, "construct", "construct-shield", "Construct: Shield in front", mc("block.amethyst_block.resonate"), 0, 0.6, 1.8, "RingSounds.shieldUp"),
  row(RING, "construct", "construct-hammer", "Construct: Hammer round the fist", mc("block.beacon.activate"), 0, 0.6, 1.6, "ConstructHammers.java:116"),
  row(RING, "construct", "construct-hammer", "Construct: Hammer round the fist", mc("item.mace.smash_ground_heavy"), 16, 1.6, 0.7, "ConstructHammers.java:164 (on the hit)", { guessed: true }),
  row(RING, "construct", "construct-hammer", "Construct: Hammer round the fist", mc("block.amethyst_block.resonate"), 16, 1.0, 0.6, "ConstructHammers.java:165 (on the hit)", { guessed: true }),
  row(RING, "states", "ring-low", "State: charge low", mc("block.note_block.bell"), 0, 0.7, 0.8, "RingSounds.low (ChargeWarnings.java:41)"),
  row(RING, "states", "ring-low", "State: charge low", mc("block.note_block.bell"), 0, 0.5, 0.6, "RingSounds.low"),
  row(RING, "states", "ring-empty", "State: charge empty", mc("block.respawn_anchor.deplete"), 0, 0.8, 1.2, "RingSounds.depleted (ChargeWarnings.java:38)"),
  row(RING, "states", "ring-empty", "State: charge empty", mc("block.conduit.deactivate"), 0, 0.7, 0.8, "RingSounds.depleted"),

  /* ---- 🕸 webshooters (one WebState each) ---- */
  gap(WEB, "idle", "web-idle", "Idle: nothing out", "Silent is fine (WebState IDLE has none).", "WebState.IDLE: none"),
  row(WEB, "shoot", "web-fired", "Web shot: line flying", mc("entity.slime.squish_small"), 0, 0.5, 1.9, "WebShooterClient.java:411 (the shot)"),
  row(WEB, "shoot", "web-attached", "Web shot: line stuck", mc("block.slime_block.step"), 0, 0.4, 1.8, "WebShooterClient.java:342 (the line bites)"),
  gap(WEB, "swing", "web-swinging", "Swinging on the line", "FEEL's wind already plays; for the arm, a soft minecraft:item.elytra.flying (0.2) or a rope creak to make.", "WebState.SWINGING: none"),
  row(WEB, "slingshot", "web-pulling", "Slingshot: pulling back", mc("item.crossbow.loading_start"), 0, 0.5, 1, "WebState.PULLING via WebFeel.java:167"),
  row(WEB, "slingshot", "web-armed", "Slingshot: armed", mc("item.crossbow.loading_end"), 0, 0.9, 1, "WebState.ARMED via WebFeel.java:167"),
  row(WEB, "slingshot", "web-launched", "Slingshot: let go, flung", mc("item.crossbow.shoot"), 0, 0.8, 1.3, "WebShooterClient.java:603 (fling)"),
  row(WEB, "zip", "web-zip", "Zip to a surface", mc("entity.fishing_bobber.retrieve"), 0, 0.5, 1, "WebState.ZIP via WebFeel.java:167"),
  row(WEB, "slam", "web-slam", "Ground slam: dragged down", mc("item.trident.riptide_1"), 0, 0.5, 1, "WebState.SLAM via WebFeel.java:167"),
  row(WEB, "slam", "web-slam", "Ground slam: landing", mc("item.mace.smash_ground_heavy"), 12, 1.4, 0.9, "WebShooters.java:256 (on landing)", { guessed: true }),
  row(WEB, "grab", "web-grab", "Grab: holding it", mc("item.lead.tied"), 0, 0.5, 1, "WebState.GRAB via WebFeel.java:167"),
  row(WEB, "grab", "web-grab", "Grab: it sticks", mc("entity.slime.squish"), 0, 0.8, 1.2, "WebGrab.java:278"),
  row(WEB, "grab", "web-throw", "Grab: throwing it", mc("item.trident.throw"), 0, 0.5, 1, "WebState.THROW via WebFeel.java:167"),
  row(WEB, "grab", "web-throw", "Grab: the throw's whoosh", mc("entity.wind_charge.throw"), 0, 1.0, 0.8, "WebGrab.java:298 (let go)"),

  /* ---- 🕷 spider clips with no sound yet (its made ones come from the studio's presets) ---- */
  gap("spider", "walk", "spider_walk", "Walk", "minecraft:entity.spider.step on each foot fall (0.15)."),
  gap("spider", "run", "spider_run", "Run", "minecraft:entity.spider.step, quicker and louder (0.3, pitch 1.2)."),
  gap("spider", "dash", "spider_dash", "Dash", "Make one: a short dry skitter-whoosh (stand-in: minecraft:entity.phantom.swoop, pitch 1.8)."),
  gap("spider", "bound", "spider_bound", "Bound", "minecraft:entity.spider.step on take-off and landing, a soft thud on landing."),
  gap("spider", "pounce", "spider_pounce", "Pounce", "The studio's Hiss, short, on the leap; minecraft:entity.spider.ambient as a stand-in."),
  gap("spider", "drop", "spider_drop_from_ceiling", "Drop from the ceiling", "The studio's Web spin played backwards (silk paying out), then a landing thud."),
  gap("spider", "death", "spider_death", "Death", "minecraft:entity.spider.death."),
  gap("spider", "brood", "spider_brood_burst", "Brood burst", "Make one: a wet crack and a skitter of many small legs (stand-in: minecraft:entity.silverfish.ambient ×3)."),
];

/** Things of the project with no recorded animations yet (so nothing to put a sound on). */
export const NO_ANIMS: { model: string; label: string }[] = [
  { model: "red-ring", label: "Red ring" }, { model: "kraken", label: "Kraken" }, { model: "arena", label: "Boss arena" },
];

export const MODEL_LABELS: Record<string, string> = {
  "green-ring": "Green ring (and the dark lantern)", webshooters: "Webshooters", spider: "Spider", shark: "Shark", mammoth: "Mammoth",
};
