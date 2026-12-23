"use client";

import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { letGo } from "@/features/hub/floor/contextCare";
import { Activity, ArrowLeftRight, Box, ChevronLeft, ChevronRight, Eye, EyeOff, Layers, Pause, Play, Radio, RotateCcw, Trophy } from "lucide-react";
import { Button } from "@/core/ui/button";
import { isOpen, pictureKind, pictureUrl, readFeed, type Decision, type PictureRound } from "../agents/lanes";
import { modelTake } from "../agents/shownOption";
import { roundOpen, voteOf } from "../phone/phone";
import { VirtualList } from "@/core/ui/virtual-list";
import { bridgeQuestions, LOCAL, answer, helperOrigin, note, orbit, pinch, rating, swipe, type RequestData, type View } from "./mobileLogic";
import { abSwipeAction, createBracket, detectPipeline, displayCandidateName, pickWinner, tallyPipelineWins, type AbCandidate, type AbRound, type BracketState } from "./abSwiper";

const storageKey = "builder.mobile.helper";
const field = "w-full min-w-0 rounded-md border border-border bg-elevated px-3 py-3 text-base";
const panel = "grid gap-3 rounded-xl border border-border bg-panel p-4";
const tabs = [["Decisions", Layers], ["A/B Swipe", ArrowLeftRight], ["Models", Box], ["Live", Activity]] as const;
type Message = { id: string; fromId: string; text: string };
type Row = Decision | PictureRound;
type Model = { name: string; url: string; clip?: string };

function board(data: { feed?: Record<string, unknown>; verdicts?: Record<string, Record<string, { score?: number }>> }) {
  const raw = data.feed;
  if (!raw) throw Error("No board");
  const active = (rows: unknown) => Array.isArray(rows)
    ? rows.filter(r => r && !r.hidden && !r.archived) : rows;
  const feed = readFeed({ ...raw, coordinators: active(raw.coordinators), decisions: active(raw.decisions), iterations: active(raw.iterations) });
  if (!feed) throw Error("Invalid board");
  const questions = feed.questions.filter(isOpen);
  const rounds = (feed.rounds ?? []).reverse();
  const rows: Row[] = [...questions, ...rounds.filter(roundOpen)];
  const wave = typeof raw.wave === "string" || typeof raw.wave === "number" ? String(raw.wave) : "";
  return { rows, questions, rounds, wave, coords: feed.coordinators.filter(c => !c.retired), scores: data.verdicts };
}

async function get(url: string, signal: AbortSignal) {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]) });
  if (!res.ok) throw Error("Unavailable");
  return res.json();
}

export default function MobileBuilderView() {
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    try { setOrigin(helperOrigin(localStorage.getItem(storageKey) ?? "")); }
    catch { setOrigin(LOCAL); }
  }, []);
  return origin ? <Workspace key={origin} origin={origin} connect={setOrigin} /> : null;
}

function Workspace({ origin, connect }: { origin: string; connect: (url: string) => void }) {
  const [tab, setTab] = useState(0);
  const [settings, setSettings] = useState(false);
  const [address, setAddress] = useState(origin);
  const [status, setStatus] = useState("Connecting");
  const [data, setData] = useState<ReturnType<typeof board>>();
  const [bridge, setBridge] = useState<ReturnType<typeof bridgeQuestions>>([]);
  const [replied, setReplied] = useState<string[]>([]);
  const [picker, openPicker] = useState(false);
  const [search, filter] = useState("");
  const [messages, setMessages] = useState<Message[]>();
  const [refresh, reload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, say] = useState("");
  const [current, select] = useState("");
  const [model, show] = useState("");
  const [local, setLocal] = useState<Model>();
  const [abRoundId, setAbRoundId] = useState("");
  const [abHistory, setAbHistory] = useState<{ winnerPipeline: string; loserPipeline: string }[]>([]);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const online = status === "Live";
  const rows = data?.rows ?? [];
  const index = Math.max(0, rows.findIndex(r => r.id === current));
  const row = rows[index];
  const models: Model[] = local ? [local] : [];
  const seen = new Set<string>();
  const abRounds: AbRound[] = [];
  for (const r of [...(data?.rounds ?? []), ...(data?.questions ?? [])]) {
    const candidates: AbCandidate[] = [];
    for (const o of r.options) {
      const take = modelTake(o, origin);
      const pipeline = detectPipeline([o.label, o.desc, take?.name, take?.url].filter(Boolean).join(" "));
      candidates.push({
        key: o.key,
        label: o.label || o.key,
        desc: o.desc,
        picture: o.picture,
        modelUrl: take?.url,
        clip: "clip" in o ? o.clip : undefined,
        pipeline,
      });
      if (!take || seen.has(take.url)) continue;
      seen.add(take.url);
      models.push({ ...take, name: o.key + " · " + take.name, clip: "clip" in o ? o.clip : undefined });
    }
    if (candidates.length >= 2) {
      abRounds.push({
        id: r.id,
        title: "question" in r ? r.question : r.title,
        kind: "question" in r ? "decision" : "round",
        candidates,
      });
    }
  }
  const activeAbRound = abRounds.find(r => r.id === abRoundId) ?? abRounds[0];
  const selected = models.find(m => m.url === model) ?? models[0];
  useEffect(() => () => { if (local) URL.revokeObjectURL(local.url); }, [local]);

  useEffect(() => {
    const stop = new AbortController();
    const read = (path: string) => get(path, stop.signal);
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const latest = board(await read(origin + "/lanes"));
        if (stop.signal.aborted) return;
        setData(latest);
        setStatus("Live");
      } catch {
        if (stop.signal.aborted) return;
        setStatus("Offline");
        try {
          const fallback = board(await read("/api/lanes"));
          if (!stop.signal.aborted) { setData(fallback); setStatus("Read only"); }
        } catch { /* Keep the last readable board. */ }
      }
      if (!stop.signal.aborted) timer = setTimeout(poll, 10000);
    }
    void poll();
    return () => { stop.abort(); clearTimeout(timer); };
  }, [origin, refresh]);

  useEffect(() => {
    if (!online || tab !== 3) return;
    const stop = new AbortController();
    async function chat() {
      try {
        const result = await get(origin + "/lanes/groupchat", stop.signal);
        if (!stop.signal.aborted) setMessages(result.messages.slice(-8).reverse());
      } catch { if (!stop.signal.aborted) setMessages(undefined); }
    }
    async function ideasDoc() {
      try {
        const doc = await get(origin + "/lanes/doc?file=handovers%2Fideas-bridge.md", stop.signal);
        if (!stop.signal.aborted) setBridge(bridgeQuestions(doc.text));
      } catch { /* Decision rows still work without the document endpoint. */ }
    }
    void ideasDoc();
    const docs = setInterval(ideasDoc, 30000);
    void chat();
    const timer = setInterval(chat, 10000);
    return () => { stop.abort(); clearInterval(timer); clearInterval(docs); };
  }, [origin, online, tab]);

  async function send(req: RequestData) {
    if (busy || !online) return false;
    setBusy(true);
    say("Sending…");
    try {
      const response = await fetch(origin + req.path, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(req.body), signal: AbortSignal.timeout(12000),
      });
      const reply = await response.json();
      if (!response.ok || !reply.ok) { say(reply.error || "Helper declined the request."); return false; }
      say("Saved to Helper");
      reload(n => n + 1);
      return true;
    } catch { say("No confirmation. Check Helper before retrying."); return false; }
    finally { setBusy(false); }
  }

  function save() {
    try {
      const url = helperOrigin(address);
      try { localStorage.setItem(storageKey, url); } catch { say("Storage unavailable on this phone."); }
      setSettings(false);
      connect(url);
      reload(n => n + 1);
    } catch { say("Enter a valid IP address or host with an optional port."); }
  }

  const ideas = data?.questions.filter(q => /\bideas?\b|refiner|^q[1-4]$/i.test([q.id,q.about,q.lane,q.question].join(" ")) || /^q[1-4]$/i.test(q.id)).slice(0,4);
  const coord = data?.coords[0];
  const openIdeas = bridge.filter(q => !replied.includes(q.id) && !ideas?.some(d => d.id.toUpperCase() === q.id));
  function move(dx: number, dy = 0) {
    const next = rows[swipe(index, rows.length, dx, dy)];
    if (next && next !== row) { select(next.id); say(""); }
  }
  return <main className="mx-auto flex h-dvh max-w-2xl flex-col bg-bg text-base text-fg [&_button]:min-h-11 [&_button]:text-sm"
    style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}>
    <header className="flex shrink-0 items-center justify-between border-b border-border px-4 py-2">
      <strong className="tracking-tight">Mobile Builder</strong>
      <Button variant={online ? "up" : "subtle"} aria-expanded={settings} onClick={() => { setSettings(!settings); say(""); }}>
        <Radio /> Helper · {status}
      </Button>
    </header>
    {notice && <p role="status" className="bg-accent-soft px-4 py-2 text-sm">{notice}</p>}
    <div key={settings ? "settings" : tab} className="min-h-0 flex-1 overflow-auto overscroll-contain [overflow-wrap:anywhere]">
      {settings ? <section className="grid gap-4 p-4">
        <label htmlFor="host">Helper IP or URL</label>
        <input id="host" className={field} value={address} autoCapitalize="none" spellCheck={false} placeholder="192.168.1.42" onChange={e => setAddress(e.target.value)} />
        <p className="text-sm text-fg-muted">Use a trusted address that reaches your PC’s Helper. The default 127.0.0.1 points to this device. A PC running Helper on loopback alone needs a private relay. HTTPS pages may block HTTP connections.</p>
        <Button variant="primary" disabled={busy} onClick={save}>Save and connect</Button>
        <Button onClick={() => setAddress(LOCAL)}>Use this device</Button>
        <Button asChild variant="ghost"><a href="/builder">Back to Builder</a></Button>
      </section> : tab === 0 ? <section className="grid gap-4 p-4">
        {!online && <div className={panel}>
          <strong>{status === "Connecting" ? "Looking for Helper…" : data ? "Viewing a read-only board" : "Helper is offline"}</strong>
          <p className="text-sm text-fg-muted">Connect to send picks, ratings and notes. You can open a GLB from your phone in Models.</p>
          <Button variant="subtle" onClick={() => setSettings(true)}>Set Helper address</Button>
        </div>}
        {row ? <>
          <div className="flex items-center justify-between">
            <Button aria-label="Previous" disabled={!index} onClick={() => move(80)}><ChevronLeft /></Button>
            <span className="text-sm text-fg-muted">{index + 1} of {rows.length} · Swipe to browse</span>
            <Button aria-label="Next" disabled={index === rows.length - 1} onClick={() => move(-80)}><ChevronRight /></Button>
          </div>
          <div className="touch-pan-y" onTouchStart={e => {
            const t = e.touches[0];
            touch.current = t && e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
          }} onTouchEnd={e => {
            const t = e.changedTouches[0], start = touch.current;
            if (t && start) move(t.clientX - start.x, t.clientY - start.y);
            touch.current = null;
          }}>
            <Review key={row.id} row={row} origin={origin} disabled={busy || !online} send={send}
              scores={data?.scores?.[row.id]} base={status === "Read only" ? "/api/lanes/file" : origin + "/lanes/file"}
              view={url => { openPicker(false); show(url); setTab(2); }} />
          </div>
        </> : online && <p>All caught up. No open decisions or rounds.</p>}
      </section> : tab === 1 ? <AbCompareTab
        rounds={abRounds}
        active={activeAbRound}
        onSelectRound={setAbRoundId}
        rawRow={activeAbRound ? [...(data?.rounds ?? []), ...(data?.questions ?? [])].find(r => r.id === activeAbRound.id) : undefined}
        base={status === "Read only" ? "/api/lanes/file" : origin + "/lanes/file"}
        disabled={busy || !online}
        scores={activeAbRound ? data?.scores?.[activeAbRound.id] : undefined}
        send={send}
        sessionHistory={abHistory}
        onRecordPick={entry => setAbHistory(prev => [...prev, entry])}
      /> : tab === 2 ? <section className="flex h-full min-h-96 flex-col">
        <div className="flex gap-2 p-2">
          <Button className="min-w-0 flex-1" aria-expanded={picker} onClick={() => openPicker(!picker)}>
            <span className="truncate">{picker ? "Close model list" : selected?.name || "No staged models"}</span> ▾
          </Button>
          <Button onClick={() => document.getElementById("glb")?.click()}>Open GLB</Button>
          <input hidden id="glb" type="file" accept=".glb" onChange={e => {
            const file = e.target.files?.[0];
            if (file) { const url = URL.createObjectURL(file); setLocal({ url, name: file.name }); show(url); openPicker(false); }
            e.target.value = "";
          }} />
        </div>
        {picker ? <div className="flex min-h-0 flex-1 flex-col gap-2 px-2">
          <input className={field} placeholder="Search models" aria-label="Search models" value={search} onChange={e => filter(e.target.value)} />
          <VirtualList items={models.filter(m => m.name.toLowerCase().includes(search.toLowerCase()))}
            getKey={m => m.url} estimateSize={48} empty="No matching models"
            renderItem={m => <Button variant="ghost" className="w-full justify-start" onClick={() => { show(m.url); openPicker(false); }}>
              <span className="truncate">{m.name}</span>
            </Button>} />
        </div> : selected ? <Viewer key={selected.url} model={selected} /> : <p className="m-auto max-w-xs p-4 text-center text-fg-muted">Open a GLB from your phone or connect Helper to browse staged models.</p>}
      </section> : <section className="grid gap-3 p-4">
        {!online && <Button onClick={() => setSettings(true)}>Connect Helper for live updates</Button>}
        <h2 className="font-semibold">Coordinators {data?.wave && "· Wave " + data.wave}</h2>
        {data?.coords.map(c => {
          const live = c.chats.filter(x => !x.hidden && !x.archived && x.state !== "done");
          return <article className={panel} key={c.id}>
            <strong>{c.name}</strong>
            <p className="text-sm text-accent">{live.filter(x => x.state === "work").length} working · {live.filter(x => x.state === "need").length} waiting for you</p>
            {c.note && <p>{c.note}</p>}
            {live.filter(x => x.state === "work").slice(0,3).map(x => <p key={x.id} className="text-sm">{x.name} · {x.last || x.note || x.title}</p>)}
          </article>;
        })}
        {!data?.coords.length && <p className="text-fg-muted">No active coordinators available.</p>}
        <h2 className="font-semibold">Ideas Refiner</h2>
        {openIdeas.map(q => <article key={q.id} className={panel}>
          <strong>{q.id} · {q.question}</strong>
          <span className="text-sm text-fg-muted">Tap to send a note to {coord?.name || "the coordinator"}</span>
          {q.options.map(o => <Button key={o.key} className="h-auto whitespace-normal py-3" disabled={!online || busy || !coord}
            onClick={async () => {
              if (coord && await send(note(coord.id, "Ideas Refiner " + q.id + " — " + o.key + ". " + o.label))) {
                setReplied(prev => [...prev,q.id]);
              }
            }}>{o.key} · {o.label}</Button>)}
        </article>)}
        {!openIdeas.length && !ideas?.length && <p className="text-fg-muted">No open idea questions available.</p>}
        {ideas?.map((q) => <article key={q.id} className={panel}>
          <strong>{q.question}</strong>
          {q.options.map(o => <Button key={o.key} className="h-auto whitespace-normal py-3" disabled={!online || busy} onClick={() => void send(answer(q.id,o.key))}>{o.key} · {o.label}</Button>)}
          {!q.options.length && <Button onClick={() => { select(q.id); setTab(0); }}>Write reply</Button>}
        </article>)}
        <h2 className="font-semibold">Group Chat</h2>
        {messages?.map(m => <article className={panel} key={m.id}><strong className="text-sm text-accent streamer-hidden">{m.fromId}</strong>{m.text}</article>)}
        {!messages?.length && <p className="text-fg-muted">{messages ? "No recent messages." : "Chat unavailable."}</p>}
      </section>}
    </div>
    <nav className="grid shrink-0 grid-cols-4 gap-1 border-t border-border bg-panel p-2">
      {tabs.map(([label, Icon], i) => <Button key={label} className="h-16 flex-col" variant={!settings && tab === i ? "subtle" : "ghost"}
        aria-pressed={!settings && tab === i} onClick={() => { setTab(i); setSettings(false); say(""); }}><Icon className="size-5" />{label}</Button>)}
    </nav>
  </main>;
}

function Review({ row, origin, base, disabled, send, scores, view }: {
  row: Row; origin: string; base: string; disabled: boolean; send: (req: RequestData) => Promise<boolean>;
  scores?: Record<string, { score?: number }>; view: (url: string) => void;
}) {
  const [key, pick] = useState("");
  const [words, write] = useState("");
  const options = "sets" in row && row.sets.length > 1
    ? row.options.filter(o => row.sets.some(s => !s.chosen && s.options.includes(o.key))) : row.options;
  const choice = options.find(o => o.key === key) ?? options[0];
  const take = choice && modelTake(choice, origin);
  const detail = "question" in row ? row.why : row.note;
  const free = !choice && "question" in row;
  return <article className="grid gap-3">
    <h1 className="text-xl font-semibold leading-tight">{"question" in row ? row.question : row.title}</h1>
    {detail && <p className="text-sm text-fg-muted">{detail}</p>}
    {choice && <>
      <div className="grid grid-cols-2 gap-2">
        {options.map(o => <Button key={o.key} aria-pressed={o === choice} variant={choice === o ? "subtle" : "default"}
          className="h-auto justify-start whitespace-normal py-3 text-left" onClick={() => pick(o.key)}>
          <strong>{o.key}</strong>{o.label !== o.key && o.label}
        </Button>)}
      </div>
      {pictureKind(choice.picture) === "image" && <img className="max-h-64 w-full rounded-lg object-contain" src={pictureUrl(base, choice.picture)} alt={choice.label} />}
      {choice.desc && <p className="text-sm">{choice.desc}</p>}
      {take && <Button onClick={() => view(take.url)}><Box /> Inspect {choice.key} in 3D</Button>}
      <div className={panel}>
        <strong className="text-sm">Rate {choice.key} · Tap to save</strong>
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: 10 }, (_,i) => i+1).map(n => <Button key={n} disabled={disabled}
            className="rounded-full px-0" variant={scores?.[choice.key]?.score === n ? "primary" : "default"}
            onClick={() => void send(rating(row.id, choice.key, n))}>{n}</Button>)}
        </div>
        <Button variant="primary" disabled={disabled} onClick={() => void send("question" in row ? answer(row.id,choice.key) : voteOf(row,choice.key))}>
          Pick {choice.key}
        </Button>
      </div>
    </>}
    <textarea aria-label="Quick note" className={field} rows={2} value={words} onChange={e => write(e.target.value)} placeholder={free ? "Your reply" : "Quick note about this review"} />
    <Button disabled={!words.trim() || disabled} onClick={async () => {
      if (await send(free ? answer(row.id,words) : note(row.id,words))) write("");
    }}>{free ? "Send answer" : "Send note"}</Button>
  </article>;
}

const presets: Record<string, View> = {
  "3/4": { yaw: -0.75, pitch: 0.32, zoom: 1 },
  Side: { yaw: 0, pitch: 0, zoom: 1 },
  ADS: { yaw: -Math.PI / 2, pitch: 0, zoom: 2 },
};

function Viewer({ model, sharedView }: { model: Model; sharedView?: MutableRefObject<View> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const localView = useRef<View>(presets["3/4"]!);
  const cameraView = sharedView ?? localView;
  const playing = useRef(true);
  const [paused, pause] = useState(false);
  const [clips, setClips] = useState<string[]>([]);
  const [clip, choose] = useState("");
  const [message, setMessage] = useState("Loading model…");
  const play = useRef<(name: string) => void>(() => {});
  const fingers = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => {
    const stop = new AbortController();
    const cleanup: (() => void)[] = [];
    async function start() {
      const [T, { GLTFLoader }] = await Promise.all([import("three"), import("three/examples/jsm/loaders/GLTFLoader.js")]);
      const el = canvas.current;
      if (!el || stop.signal.aborted) return;
      const renderer = new T.WebGLRenderer({ canvas: el, alpha: true, antialias: true });
      cleanup.push(() => letGo(renderer));
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      const response = await fetch(model.url, { signal: AbortSignal.any([stop.signal, AbortSignal.timeout(45000)]) });
      if (!response.ok) throw Error("Model unavailable");
      const manager = new T.LoadingManager();
      manager.setURLModifier(url => {
        if (/^(blob:|data:)/.test(url)) return url;
        throw Error("Use an embedded GLB");
      });
      const gltf = await new GLTFLoader(manager).parseAsync(await response.arrayBuffer(), "");
      const root = gltf.scene;
      function disposeModel() {
        root.traverse(obj => {
          if (!(obj instanceof T.Mesh)) return;
          obj.geometry.dispose();
          for (const mat of [obj.material].flat()) {
            for (const val of Object.values(mat)) if (val instanceof T.Texture) val.dispose();
            mat.dispose();
          }
        });
      }
      if (stop.signal.aborted) { disposeModel(); return; }
      cleanup.push(disposeModel);
      const bounds = new T.Box3().setFromObject(root);
      const { center, radius } = bounds.getBoundingSphere(new T.Sphere());
      if (!(radius > 0)) throw Error("Empty model");
      const scene = new T.Scene();
      const sun = new T.DirectionalLight(0xffffff, 2.4);
      sun.position.set(3,5,4);
      scene.add(root, sun, new T.HemisphereLight(0xffffff, 0x909090, 2));
      const camera = new T.PerspectiveCamera(42, 1, radius / 1000, radius * 100);
      const mixer = new T.AnimationMixer(root);
      const names = gltf.animations.map(a => a.name);
      play.current = name => {
        const action = gltf.animations.find(a => a.name === name);
        if (!action) return;
        mixer.stopAllAction();
        mixer.clipAction(action).reset().play();
        mixer.update(0);
        choose(name);
      };
      setClips(names);
      play.current(names.find(x => x === model.clip) ?? names.find(x => /idle/i.test(x)) ?? names[0] ?? "");
      const observer = new ResizeObserver(() => {
        const w = el.clientWidth, h = el.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w,h,false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        /* 🧾 C122: a new size empties the canvas, and this runs after the frame was drawn: draw again now, or the phone
           paints one empty picture for every step (the address bar sliding away while J scrolls). */
        renderer.render(scene, camera);
      });
      observer.observe(el);
      cleanup.push(() => { observer.disconnect(); mixer.stopAllAction(); mixer.uncacheRoot(root); });
      setMessage("");
      let last = performance.now();
      const size = bounds.getSize(new T.Vector3());
      renderer.setAnimationLoop(now => {
        if (playing.current) mixer.update(Math.min(0.1, Math.max(0, now-last)/1000));
        last = now;
        const v = cameraView.current;
        const distance = radius * 1.1 / Math.sin(Math.atan(Math.tan(Math.PI * 42 / 360) * Math.min(1,camera.aspect))) / v.zoom;
        if (v === presets.ADS) {
          // Look down the +X axis just above the receiver.
          camera.position.set(bounds.min.x - radius * 0.5, bounds.max.y - size.y * 0.06, center.z);
          camera.lookAt(center.x, camera.position.y, center.z);
        } else {
          camera.position.setFromSphericalCoords(distance, Math.PI / 2 - v.pitch, v.yaw).add(center);
          camera.lookAt(center);
        }
        renderer.render(scene,camera);
      });
      cleanup.push(() => renderer.setAnimationLoop(null));
    }
    void start().catch(() => { if (!stop.signal.aborted) setMessage("Couldn’t display this model. Check WebGL or open a self-contained GLB."); });
    return () => { stop.abort(); cleanup.reverse().forEach(fn => fn()); };
  }, [model.url, model.clip]);

  const points = fingers.current;
  function gap() {
    const [a,b] = [...points.values()];
    return a && b ? Math.hypot(a.x-b.x,a.y-b.y) : 0;
  }
  return <>
    <div className="relative min-h-0 flex-1 bg-panel">
      <canvas ref={canvas} aria-label="Drag to orbit, pinch to zoom" className="absolute inset-0 size-full touch-none"
        onPointerDown={e => {
          e.currentTarget.setPointerCapture(e.pointerId);
          points.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onLostPointerCapture={e => points.delete(e.pointerId)}
        onPointerMove={e => {
          const prev = points.get(e.pointerId);
          if (!prev) return;
          const before = gap();
          points.set(e.pointerId, { x:e.clientX, y:e.clientY });
          const v = cameraView.current;
          cameraView.current = points.size === 1 ? orbit(v,e.clientX-prev.x,e.clientY-prev.y) : pinch(v,before,gap());
        }} />
      <p className="pointer-events-none absolute inset-x-3 bottom-3 text-center text-sm text-fg-muted">{message || "Drag to orbit · Pinch to zoom"}</p>
    </div>
    <div className="grid grid-cols-3 gap-2 p-2">
      {Object.entries(presets).map(([name,v]) => <Button key={name} onClick={() => cameraView.current = v}>{name}</Button>)}
      <select aria-label="Animation" className={field + " col-span-2"} disabled={!clips.length} value={clip} onChange={e => play.current(e.target.value)}>
        {!clips.length && <option>No animation</option>}
        {clips.map(name => <option key={name}>{name}</option>)}
      </select>
      <Button disabled={!clips.length} onClick={() => { playing.current = paused; pause(!paused); }}>
        {paused ? <><Play /> Play</> : <><Pause /> Pause</>}
      </Button>
    </div>
  </>;
}

function AbCompareTab({
  rounds,
  active,
  onSelectRound,
  rawRow,
  base,
  disabled,
  scores,
  send,
  sessionHistory,
  onRecordPick,
}: {
  rounds: AbRound[];
  active?: AbRound;
  onSelectRound: (id: string) => void;
  rawRow?: Row;
  base: string;
  disabled: boolean;
  scores?: Record<string, { score?: number }>;
  send: (req: RequestData) => Promise<boolean>;
  sessionHistory: { winnerPipeline: string; loserPipeline: string }[];
  onRecordPick: (entry: { winnerPipeline: string; loserPipeline: string }) => void;
}) {
  const [blind, setBlind] = useState(true);
  const [side, setSide] = useState<"A" | "B">("A");
  const [bracket, setBracket] = useState<BracketState>(() => createBracket(active?.candidates.length ?? 0));
  const sharedView = useRef<View>({ ...presets["3/4"]! });
  const swipeTouch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setBracket(createBracket(active?.candidates.length ?? 0));
    setSide("A");
  }, [active?.id, active?.candidates.length]);

  if (!active || active.candidates.length < 2) {
    return <section className="grid gap-3 p-4">
      <div className={panel}>
        <strong>A/B Model Benchmark Swiper</strong>
        <p className="text-sm text-fg-muted">No multi-option benchmark rounds are open yet. Connect Helper or wait for the next Helium / Opus / Neon / Astra wave.</p>
      </div>
    </section>;
  }

  const candA = active.candidates[bracket.aIndex]!;
  const candB = active.candidates[bracket.bIndex]!;
  const shown = side === "A" ? candA : candB;
  const champion = bracket.championIndex !== null ? active.candidates[bracket.championIndex] : null;
  const tally = tallyPipelineWins(sessionHistory);

  function chooseSide(picked: "A" | "B") {
    const win = picked === "A" ? candA : candB;
    const lose = picked === "A" ? candB : candA;
    onRecordPick({ winnerPipeline: win.pipeline, loserPipeline: lose.pipeline });
    setBracket(prev => pickWinner(prev, active!.candidates, picked));
    setSide(picked);
  }

  async function crownChampion(c: AbCandidate) {
    if (!rawRow) return;
    await send("question" in rawRow ? answer(rawRow.id, c.key) : voteOf(rawRow, c.key));
  }

  return <section className="flex h-full min-h-96 flex-col gap-2 p-3">
    <div className="flex items-center gap-2">
      <select aria-label="Benchmark round" className={field + " flex-1 text-sm"} value={active.id} onChange={e => onSelectRound(e.target.value)}>
        {rounds.map(r => <option key={r.id} value={r.id}>{r.title} ({r.candidates.length})</option>)}
      </select>
      <Button variant={blind ? "subtle" : "default"} onClick={() => setBlind(b => !b)} title="Toggle blind model names">
        {blind ? <><EyeOff className="size-4" /> Blind</> : <><Eye className="size-4" /> Names</>}
      </Button>
      <Button variant="ghost" aria-label="Reset bracket" onClick={() => { setBracket(createBracket(active.candidates.length)); setSide("A"); }}>
        <RotateCcw className="size-4" />
      </Button>
    </div>

    {champion ? <div className={panel}>
      <div className="flex items-center gap-2 text-accent">
        <Trophy className="size-5" />
        <strong>Round Winner: {champion.key} · {champion.label}</strong>
      </div>
      <p className="text-sm text-fg-muted">Pipeline: <strong>{champion.pipeline}</strong> ({bracket.history.length} head-to-head matchups)</p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="primary" disabled={disabled || !rawRow} onClick={() => void crownChampion(champion)}>
          Save Winner to Helper
        </Button>
        <Button variant="subtle" onClick={() => setBracket(createBracket(active.candidates.length))}>
          Replay Bracket
        </Button>
      </div>
    </div> : <>
      <div className="grid grid-cols-2 gap-2">
        <Button variant={side === "A" ? "primary" : "default"} className="h-auto flex-col items-start py-2 text-left" onClick={() => setSide("A")}>
          <span className="text-xs opacity-75">SIDE A {!blind && `· ${candA.pipeline}`}</span>
          <strong className="truncate w-full">{displayCandidateName(candA, "A", blind)}</strong>
        </Button>
        <Button variant={side === "B" ? "primary" : "default"} className="h-auto flex-col items-start py-2 text-left" onClick={() => setSide("B")}>
          <span className="text-xs opacity-75">SIDE B {!blind && `· ${candB.pipeline}`}</span>
          <strong className="truncate w-full">{displayCandidateName(candB, "B", blind)}</strong>
        </Button>
      </div>

      <div className="flex min-h-64 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-panel">
        {shown.modelUrl ? (
          <Viewer key={shown.modelUrl} model={{ name: shown.label, url: shown.modelUrl, clip: shown.clip }} sharedView={sharedView} />
        ) : shown.picture && pictureKind(shown.picture) === "image" ? (
          <img className="m-auto max-h-72 w-full object-contain p-2" src={pictureUrl(base, shown.picture)} alt={shown.label} />
        ) : (
          <p className="m-auto p-4 text-center text-sm text-fg-muted">{shown.desc || "No 3D preview or image attached to this option."}</p>
        )}
      </div>

      <div
        className="grid grid-cols-3 gap-2 rounded-xl border border-border bg-panel p-2 touch-pan-y"
        onTouchStart={e => {
          const t = e.touches[0];
          swipeTouch.current = t && e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchEnd={e => {
          const t = e.changedTouches[0], start = swipeTouch.current;
          if (t && start) {
            const act = abSwipeAction(t.clientX - start.x, t.clientY - start.y);
            if (act) chooseSide(act);
          }
          swipeTouch.current = null;
        }}
      >
        <Button variant="subtle" onClick={() => chooseSide("A")}>← Pick A</Button>
        <Button onClick={() => setSide(s => (s === "A" ? "B" : "A"))}><ArrowLeftRight className="size-4" /> Flip</Button>
        <Button variant="subtle" onClick={() => chooseSide("B")}>Pick B →</Button>
        <p className="col-span-3 text-center text-xs text-fg-muted">
          Swipe bar left for A, right for B · Matchup {bracket.history.length + 1} of {active.candidates.length - 1} · Camera locked on Flip
        </p>
      </div>

      <div className="grid grid-cols-10 gap-1">
        {Array.from({ length: 10 }, (_, i) => i + 1).map(n => (
          <Button key={n} disabled={disabled} className="min-h-9 rounded-full px-0 text-xs"
            variant={scores?.[shown.key]?.score === n ? "primary" : "default"}
            onClick={() => void send(rating(active.id, shown.key, n))}>{n}</Button>
        ))}
      </div>
    </>}

    {tally.length > 0 && <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-elevated px-3 py-2 text-xs">
      <strong className="text-accent">Session Scoreboard:</strong>
      {tally.map(t => <span key={t.pipeline} className="rounded bg-panel px-2 py-0.5">{t.pipeline}: {t.wins}W-{t.losses}L</span>)}
    </div>}
  </section>;
}
