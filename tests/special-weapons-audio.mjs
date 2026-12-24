/**
 * LIVE-27: the special weapons' sound engine is tried again after a failed start, one bad voice never silences the
 * rest, and every sound lets go of its nodes and its timer, whether it ends, breaks or is reset.
 * The stand-in engine below throws where a real browser does (bad numbers, ramps out of order, a closed engine).
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/special-weapons-audio.mjs
 *
 * Covers: src/features/play/specialWeaponsAudio.ts
 */
import test, { afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { chainBuzz, plasmaSplash, playSound, raygunPew, resetSpecialAudio, wunderCrack } from "../src/features/play/specialWeaponsAudio.ts";

mock.timers.enable({ apis: ["setTimeout"] });

let engines = [];
const finite = (...ns) => { for (const n of ns) if (!Number.isFinite(n)) throw new TypeError("non-finite value"); };
class Param {
  events = []; #v = 0;
  get value() { return this.#v; }
  set value(v) { finite(Math.fround(v)); this.#v = v; }
  setValueAtTime(v, t) { finite(Math.fround(v), t); if (t < 0) throw new RangeError("time"); this.events.push([v, t]); }
  exponentialRampToValueAtTime(v, t) {
    finite(Math.fround(v), t);
    if (v === 0 || t < 0) throw new RangeError("ramp");
    // stricter than a browser: the ramp must come after the moment before it
    if (this.events.length && t <= this.events.at(-1)[1]) throw new RangeError("ramp out of order");
    this.events.push([v, t]);
  }
}
class Node_ {
  linked = false; cuts = 0; gain = new Param(); frequency = new Param(); detune = new Param(); Q = new Param(); onended = null;
  constructor(ctx, kind) { this.ctx = ctx; this.kind = kind; }
  connect(to) { this.linked = true; return to; }
  disconnect() { this.cuts++; if (this.ctx.state === "closed") throw new Error("closed"); this.linked = false; }
  start(t) { finite(t); this.started = t; }
  stop(t = 0) { if (this.started === undefined) throw new Error("not started"); this.stopped = t; }
}
class Engine {
  state = "running"; currentTime = 1; sampleRate = 1000; destination = {}; nodes = [];
  constructor() { engines.push(this); }
  #make(kind) { if (this.failOn === kind) throw new Error(`no ${kind}`); const n = new Node_(this, kind); this.nodes.push(n); return n; }
  createGain() { return this.#make("gain"); }
  createOscillator() { return this.#make("osc"); }
  createBufferSource() { return this.#make("buffer"); }
  createBiquadFilter() { return this.#make("filter"); }
  createBuffer(_, len) { return { getChannelData: () => new Float32Array(len) }; }
  async resume() { if (this.locked) throw new Error("locked"); }
  async close() { this.state = "closed"; }
}
const linked = (e) => e.nodes.filter((n) => n.linked).length;
const running = (e) => e.nodes.filter((n) => n.started !== undefined);
const voice = (over = {}) => ({ wave: "sine", from: 400, to: 200, at: 0, dur: 0.1, gain: 0.5, ...over });
const sound = (...voices) => ({ name: "t", dur: 0.1, voices });
const fresh = () => { globalThis.AudioContext = Engine; };

afterEach(() => { resetSpecialAudio(); delete globalThis.AudioContext; engines = []; });

test("no engine, or one that throws at first, gives false; the next sound tries again and then keeps it", () => {
  assert.equal(playSound(raygunPew()), false, "no engine at all");
  let tries = 0;
  globalThis.AudioContext = class extends Engine { constructor() { if (++tries === 1) throw new Error("not yet"); super(); } };
  assert.equal(playSound(raygunPew()), false);
  assert.equal(playSound(raygunPew()), true);
  assert.equal(playSound(raygunPew()), true);
  assert.equal(tries, 2, "the working engine is reused");
  engines[0].state = "closed";
  assert.equal(playSound(raygunPew()), true, "a closed engine is replaced");
  assert.equal(engines.length, 2);
});

test("a zero-length or broken voice does not silence the ones after it, and nothing stays connected", () => {
  fresh();
  const odd = [{ dur: 0 }, { dur: -1 }, { attack: 0 }, { attack: 9 }, { attack: NaN }, { at: -3 }, { gain: 0 }];
  const skipped = [{ dur: NaN }, { dur: Infinity }, { at: NaN }, { gain: NaN }, { from: NaN }];
  assert.equal(playSound(sound(...[...odd, ...skipped].map(voice), voice({ from: 777 }))), true);
  const [e] = engines;
  assert.equal(running(e).length, odd.length + 1);
  assert.equal(running(e).at(-1).frequency.events[0][0], 777, "the last voice plays");
  for (const n of running(e)) assert.ok(n.stopped > n.started);
  assert.ok(linked(e) > 0);
  mock.timers.tick(301);
  assert.equal(linked(e), 0);
});

test("a bad pitch, time, length or loudness skips that voice alone; a bad attack is made good", () => {
  fresh();
  const tones = (over, label) => {
    const from = engines[0]?.nodes.length ?? 0;
    assert.equal(playSound(sound(voice({ detune: 0, ...over }), voice({ from: 777 }))), true, label);
    const nodes = engines[0].nodes.slice(from), on = running({ nodes });
    assert.equal(on.at(-1).frequency.events[0][0], 777, `${label}: the next voice`);
    return on.length;
  };
  for (const bad of [NaN, Infinity, -Infinity, 1e39, undefined]) {
    for (const field of ["from", "to", "at", "dur", "gain"]) assert.equal(tones({ [field]: bad }, `${field} ${bad}`), 1);
    assert.equal(tones({ attack: bad }, `attack ${bad}`), 2);
  }
});

test("a bad filter, wobble, detune or volume costs only that: the voice and the next one still play", () => {
  fresh();
  const filter = { type: "lowpass", from: 900, to: 300, q: 2 }, wobble = { rate: 5, depth: 3 };
  /** What a voice with `over` made: its filter and wobble, once it and the good voice after it are known to play. */
  const play = (over, label) => {
    const from = engines[0]?.nodes.length ?? 0;
    assert.equal(playSound(sound(voice({ from: 555, ...over }), voice({ from: 777 }))), true, label);
    const nodes = engines[0].nodes.slice(from), tone = (hz) => nodes.filter((n) => n.started !== undefined && n.frequency.events[0]?.[0] === hz);
    assert.ok(tone(555).length > 0, `${label}: its own tone`); assert.equal(tone(777).length, 1, `${label}: the next voice`);
    for (const n of nodes) if (n.started !== undefined) assert.ok(n.stopped > n.started, label);
    return { cut: nodes.find((n) => n.kind === "filter"), lfo: nodes.find((n) => n.started !== undefined && !n.frequency.events.length), tones: tone(555) };
  };
  const cuts = (f) => f.frequency.events.map(([hz]) => hz);
  for (const bad of [NaN, Infinity, -Infinity, 1e39, undefined]) {
    const q = play({ filter: { ...filter, q: bad } }, `filter.q ${bad}`).cut;
    assert.equal(q.Q.value, 1); assert.deepEqual(cuts(q), [900, 300]);
    assert.deepEqual(cuts(play({ filter: { ...filter, from: bad } }, `filter.from ${bad}`).cut), [300, 300]);
    assert.deepEqual(cuts(play({ filter: { ...filter, to: bad } }, `filter.to ${bad}`).cut), [900, 900]);
    assert.equal(play({ filter: { ...filter, from: bad, to: bad } }, `filter.from and to ${bad}`).cut, undefined);
    assert.equal(play({ wobble: { ...wobble, rate: bad } }, `wobble.rate ${bad}`).lfo, undefined);
    assert.equal(play({ wobble: { ...wobble, depth: bad } }, `wobble.depth ${bad}`).lfo, undefined);
    assert.equal(play({ detune: bad }, `detune ${bad}`).tones.length, 1);
    const from = engines[0].nodes.length;
    assert.equal(playSound(sound(voice()), bad), true, `volume ${bad}`); assert.equal(engines[0].nodes[from].gain.value, 0.6);
  }
  const good = play({ filter, wobble, detune: 8 }, "all good");
  assert.equal(good.cut.Q.value, 2); assert.equal(good.lfo.frequency.value, 5); assert.equal(good.tones.length, 2);
});

test("each voice frees its own nodes when its last tone ends; the master goes with the timer", () => {
  fresh();
  playSound(sound(voice({ detune: 8, wobble: { rate: 5, depth: 3 }, filter: { type: "lowpass", from: 900, to: 300, q: 1 } })));
  const [e] = engines, tones = e.nodes.filter((n) => n.onended);
  assert.equal(tones.length, 2);
  const all = linked(e);
  tones[0].onended();
  assert.equal(linked(e), all, "its twin still sounds");
  tones[1].onended();
  assert.deepEqual(e.nodes.filter((n) => n.linked), [e.nodes[0]], "only the master is left");
  mock.timers.tick(299);
  assert.equal(linked(e), 1);
  mock.timers.tick(2);
  assert.equal(linked(e), 0);
});

test("a throw part way stops what had started and disconnects everything", () => {
  fresh();
  playSound(sound(voice()));
  const [e] = engines;
  resetSpecialAudio();
  globalThis.AudioContext = class extends Engine { failOn = "filter"; };
  assert.equal(playSound(sound(voice({ wobble: { rate: 5, depth: 3 } }), voice({ filter: { type: "lowpass", from: 900, to: 300, q: 1 } }))), false);
  const broken = engines[1];
  assert.notEqual(broken, e);
  assert.equal(running(broken).length, 2);
  for (const n of running(broken)) assert.equal(n.stopped, 0, "stopped at once");
  assert.equal(linked(broken), 0);
});

test("resetSpecialAudio clears the timers and closes the engine; late timers on a closed engine never throw", async () => {
  fresh();
  for (const d of [raygunPew(), wunderCrack(), plasmaSplash()]) assert.equal(playSound(d), true);
  const [e] = engines;
  resetSpecialAudio();
  assert.equal(linked(e), 0);
  assert.equal(e.state, "closed");
  const cuts = e.nodes.map((n) => n.cuts);
  mock.timers.tick(10000);
  assert.deepEqual(e.nodes.map((n) => n.cuts), cuts, "no timer was left to fire");
  resetSpecialAudio(); // twice is fine

  assert.equal(playSound(raygunPew()), true, "sound works again after a reset");
  engines[1].state = "closed";
  mock.timers.tick(10000);

  globalThis.AudioContext = class extends Engine { state = "suspended"; locked = true; };
  assert.equal(playSound(raygunPew()), true);
  await new Promise(setImmediate); // a refused resume() must not surface as an unhandled rejection
});

test("the real sounds keep every tone and their exact timing", () => {
  fresh();
  for (const d of [raygunPew(true), raygunPew(false), plasmaSplash(), wunderCrack(), chainBuzz([{ hop: 0, intensity: 1 }, { hop: 1, intensity: 0.6 }])]) {
    const from = engines[0]?.nodes.length ?? 0;
    assert.equal(playSound(d), true);
    const nodes = engines[0].nodes.slice(from);
    const amps = nodes.filter((n) => n.kind === "gain" && n.gain.events.length === 3);
    assert.equal(amps.length, d.voices.length, d.name);
    d.voices.forEach((v, i) => {
      const t = 1.005 + v.at;
      assert.deepEqual(amps[i].gain.events, [[0.0001, t], [v.gain, t + v.attack], [0.0001, t + v.dur]], `${d.name} voice ${i}`);
    });
  }
});
