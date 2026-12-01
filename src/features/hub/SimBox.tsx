"use client";
/**
 * 🏠 HUB 4 (J, 1 Dec, via coordinator 54): "I also have a broken simulation here for the shark its glitching around, i want
 * to see the water … I dont understand whats supposed to be happening I need my simulation box in one button now".
 *
 * One creature in its real scene: 🦈 MOBS's patch of J's saved world (ocean for the shark and spider crab, the steppe for
 * the mammoth), ONLY that creature in it, at the spot its clips were made for, with the 1.8-block person beside it for
 * size. A clip bar names what is playing in plain words (and which state it shows), with play and pause. When a clip
 * moves the creature (a swim path), the camera follows it instead of the creature leaving the frame.
 */
import * as React from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Pause, Play, X } from "lucide-react";
import { clipState, clipWords, type SimWorld } from "./hubData";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.22)";
const SANS = "Inter, system-ui, sans-serif";
const SKY = new THREE.Color("#9cc8e8"), DEEP = new THREE.Color("#0b3550");

type Clip = { name: string; words: string; state: string; seconds: number };
type Hook = { props?: string[]; loaded: boolean; env: boolean; clip: string; clips: string[]; playing: boolean; look: number[]; cam: number[]; creatureY: number; floorY: number | null; person: number[]; error: string };

/** The ground under (x, z) in the scene, or null. */
function groundAt(env: THREE.Object3D, x: number, z: number): number | null {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, 500, z), new THREE.Vector3(0, -1, 0));
  const hits = ray.intersectObject(env, true).filter((h) => !/water/i.test(h.object.name));
  return hits[0]?.point.y ?? null;
}

function person(): THREE.Group {
  const g = new THREE.Group();
  g.name = "sim_person_1_8";
  const skin = new THREE.MeshStandardMaterial({ color: "#e0b48c" }), shirt = new THREE.MeshStandardMaterial({ color: "#3f7fd0" }), legs = new THREE.MeshStandardMaterial({ color: "#2b2f5a" });
  const box = (w: number, h: number, d: number, y: number, m: THREE.Material, x = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, 0); g.add(b); };
  box(0.25, 0.75, 0.25, 0.375, legs, -0.13); box(0.25, 0.75, 0.25, 0.375, legs, 0.13);
  box(0.5, 0.65, 0.25, 1.075, shirt); box(0.4, 0.4, 0.4, 1.6, skin);
  return g;
}

export function SimBox({ id, name, url, world, envUrl, onClose }: { id: string; name: string; url: string; world: SimWorld; envUrl: string; onClose: () => void }) {
  const host = React.useRef<HTMLDivElement>(null);
  const api = React.useRef<{ play: (i: number) => void; pause: (on: boolean) => void } | null>(null);
  const [clips, setClips] = React.useState<Clip[]>([]);
  const [on, setOn] = React.useState(0);
  const [playing, setPlaying] = React.useState(true);
  const [note, setNote] = React.useState("Loading the scene…");
  const [t, setT] = React.useState(0);

  React.useEffect(() => {
    const el = host.current;
    if (!el) return;
    let gone = false, raf = 0;
    const hook: Hook = { loaded: false, env: false, clip: "", clips: [], playing: true, look: [], cam: [], creatureY: 0, floorY: null, person: [], error: "" };
    (window as unknown as { __simBox?: Hook }).__simBox = hook;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = SKY.clone();
    const camera = new THREE.PerspectiveCamera(50, el.clientWidth / el.clientHeight, 0.1, 2000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    scene.add(new THREE.HemisphereLight("#dff1ff", "#3a3020", 1.6));
    const sun = new THREE.DirectionalLight("#fff4dc", 2.2); sun.position.set(30, 80, 20); scene.add(sun);
    const anchor = new THREE.Group(); anchor.position.set(...world.anchor); scene.add(anchor);
    const who = person(); scene.add(who);
    let mixer: THREE.AnimationMixer | null = null, actions: THREE.AnimationAction[] = [], look: THREE.Object3D | null = null;
    const last = new THREE.Vector3(), here = new THREE.Vector3();
    let followed = false;

    const loader = new GLTFLoader();
    const loadFull = (u: string) => new Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>((ok, no) => loader.load(u, (g) => ok({ scene: g.scene, animations: g.animations }), undefined, no));
    const load = (u: string) => loadFull(u).then((g) => g.scene);
    const underFog = new THREE.FogExp2(DEEP.getHex(), 0.014), landFog = new THREE.Fog(SKY.getHex(), 80, 260);

    void (async () => {
      try {
        const [env, mob] = await Promise.all([load(envUrl), loadFull(url)]);
        if (gone) return;
        scene.add(env); hook.env = true;
        env.updateMatrixWorld(true);
        if (world.floor) { const y = groundAt(env, world.anchor[0], world.anchor[2]); hook.floorY = y; if (y !== null) anchor.position.y = y; }
        const py = world.floor ? groundAt(env, world.person[0], world.person[2]) ?? world.person[1] : world.person[1];
        who.position.set(world.person[0], py, world.person[2]);
        hook.person = who.position.toArray();
        anchor.add(mob.scene);
        mob.scene.traverse((o) => { if (!look && o.name.toLowerCase().endsWith(world.look)) look = o; });
        look ??= mob.scene;
        mixer = new THREE.AnimationMixer(mob.scene);
        actions = mob.animations.map((a) => mixer!.clipAction(a));
        const list = mob.animations.map((a) => ({ name: a.name, words: clipWords(a.name), state: clipState(id, a.name), seconds: a.duration }));
        hook.clips = list.map((c) => c.name);
        /* Props a clip uses (the shark's prey, the crab it eats, splashes) show only while a clip that moves them plays: only the creature otherwise. */
        const prefix = (look as THREE.Object3D).name.split("_")[0] ?? "";
        const propRe = new RegExp(`^${prefix}_(prey|chunk|crab|splash|fish)`, "i");
        const props: THREE.Object3D[] = [];
        mob.scene.traverse((o) => { if (o !== look && propRe.test(o.name) && !(o.parent && propRe.test(o.parent.name))) props.push(o); });
        const showProps = (clip: THREE.AnimationClip | undefined) => { for (const o of props) { const n = THREE.PropertyBinding.sanitizeNodeName(o.name); o.visible = !!clip?.tracks.some((t) => t.name.startsWith(`${n}.`)); } hook.props = props.filter((o) => o.visible).map((o) => o.name); };
        setClips(list);
        api.current = {
          play: (i) => { actions.forEach((a, k) => { if (k !== i) a.stop(); }); const a = actions[i]; if (!a) return; showProps(mob.animations[i]); a.reset().play(); a.paused = false; hook.clip = list[i]!.name; followed = false; setOn(i); setPlaying(true); hook.playing = true; },
          pause: (p) => { const a = actions.find((x) => x.isRunning() || x.paused); if (a) a.paused = p; hook.playing = !p; setPlaying(!p); },
        };
        api.current.play(0);
        mixer.update(0);
        look.getWorldPosition(here);
        const box = new THREE.Box3().setFromObject(look);
        const size = Math.min(60, Math.max(4, box.getSize(new THREE.Vector3()).length()));
        controls.target.copy(here);
        camera.position.copy(here).add(new THREE.Vector3(size * 0.9, size * 0.35, size * 0.9));
        if (world.water && here.y < 0) camera.position.y = Math.min(camera.position.y, -1.5);
        last.copy(here); followed = true;
        hook.loaded = true;
        setNote("");
      } catch (e) {
        hook.error = String((e as Error)?.message ?? e);
        if (!gone) setNote(`${name} or its scene did not load`);
      }
    })();

    const clock = new THREE.Clock();
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(clock.getDelta(), 0.1);
      if (mixer) mixer.update(dt);
      if (look) {
        look.getWorldPosition(here);
        if (!followed) { last.copy(here); followed = true; }
        const d = here.clone().sub(last);
        camera.position.add(d); controls.target.add(d);
        last.copy(here);
        hook.look = here.toArray().map((v) => Math.round(v * 100) / 100);
        hook.creatureY = here.y;
      }
      controls.update();
      const under = world.water && camera.position.y < 0;
      scene.background = under ? DEEP : SKY;
      scene.fog = under ? underFog : world.water ? null : landFog;
      hook.cam = camera.position.toArray().map((v) => Math.round(v * 100) / 100);
      renderer.render(scene, camera);
    };
    frame();
    const tick = window.setInterval(() => { const a = actions.find((x) => x.isRunning() || x.paused); if (a) setT(a.time); }, 200);
    const size = () => { renderer.setSize(el.clientWidth, el.clientHeight); camera.aspect = el.clientWidth / el.clientHeight; camera.updateProjectionMatrix(); };
    window.addEventListener("resize", size);
    return () => {
      gone = true; cancelAnimationFrame(raf); window.clearInterval(tick); window.removeEventListener("resize", size);
      controls.dispose(); renderer.dispose(); renderer.domElement.remove();
      scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const mat = m.material as THREE.Material | THREE.Material[] | undefined; (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose()); });
      delete (window as unknown as { __simBox?: Hook }).__simBox;
    };
  }, [id, name, url, envUrl, world]);

  const c = clips[on];
  return (
    <div data-sim-box={id} style={{ position: "absolute", inset: 0 }}>
      <div ref={host} style={{ position: "absolute", inset: 0 }} />
      <div style={{ position: "absolute", left: 12, top: 12, display: "flex", alignItems: "center", gap: 8, padding: "6px 12px", borderRadius: 9, background: "rgba(8,6,20,0.72)", color: INK, font: `700 14px ${SANS}` }}>
        {name} · {world.label}<span style={{ color: DIM, font: `500 12px ${SANS}` }}>the small figure is a person, 1.8 blocks tall</span>
      </div>
      <button type="button" data-sim-close="" title="Back to Lanterns" onClick={onClose} className="tactile"
        style={{ position: "absolute", right: 12, top: 12, width: 32, height: 32, display: "grid", placeItems: "center", borderRadius: 8, border: `1px solid ${EDGE}`, background: "rgba(8,6,20,0.72)", color: INK }}><X size={16} /></button>
      {note ? <div data-sim-note="" style={{ position: "absolute", left: "50%", top: "45%", transform: "translateX(-50%)", padding: "8px 14px", borderRadius: 9, background: "rgba(8,6,20,0.8)", color: INK, font: `600 14px ${SANS}` }}>{note}</div> : null}
      {clips.length ? (
        <div data-sim-clips="" style={{ position: "absolute", left: 12, right: 12, bottom: 12, display: "flex", flexDirection: "column", gap: 8, padding: 10, borderRadius: 12, background: "rgba(8,6,20,0.78)", border: `1px solid ${EDGE}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button type="button" data-sim-play="" aria-pressed={playing} title={playing ? "Pause" : "Play"} onClick={() => api.current?.pause(playing)} className="tactile"
              style={{ width: 34, height: 34, display: "grid", placeItems: "center", borderRadius: 17, border: `1px solid ${EDGE}`, background: "rgba(255,255,255,0.1)", color: INK }}>{playing ? <Pause size={16} /> : <Play size={16} />}</button>
            <span data-sim-now={c?.name ?? ""} style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ color: INK, font: `800 16px ${SANS}` }}>Playing: {c?.words}</span>
              <span style={{ color: DIM, font: `500 12px ${SANS}` }}>{c?.state ? `${c.state} · ` : ""}{t.toFixed(1)} of {c?.seconds.toFixed(1)} s · clip {on + 1} of {clips.length}</span>
            </span>
          </div>
          <div className="no-bars" style={{ display: "flex", gap: 6, overflowX: "auto" }}>
            {clips.map((x, i) => (
              <button key={x.name} type="button" data-sim-clip={x.name} aria-pressed={i === on} title={`${x.words}${x.state ? ` (${x.state})` : ""}, ${x.seconds.toFixed(1)} s`} onClick={() => api.current?.play(i)} className="tactile"
                style={{ flex: "none", height: 30, padding: "0 11px", borderRadius: 15, border: `1px solid ${i === on ? "#7fd4ff" : EDGE}`, background: i === on ? "rgba(127,212,255,0.2)" : "transparent", color: i === on ? INK : DIM, font: `600 12px ${SANS}` }}>{x.words}</button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
