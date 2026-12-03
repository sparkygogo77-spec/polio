/** 🧩 STAGESPLIT: window.__floatModels hooks for the sandbox: its members, scenes, attacks, fish, statuses, moods, feet, a creature's world and life. Moved out of FloatModels.tsx unchanged. */
import { type FloatSource, viewModel } from "../store";
import { useSandbox } from "@/features/creatures/sandbox";
import { type Scene } from "@/features/creatures/scenes";
import { sizeCalls } from "@/features/creatures/sizes";
import { spawnAsk } from "../../spawn";
import type { HookCtx } from "../FloatModels";
import type { Venom } from "@/features/creatures/venom";
import { GenWorld } from "../../genWorld";

export function sandboxHooks(c: HookCtx) {
  const { live, page, toSandbox } = c;
  return {
    /* 🏠 HUB 5: the creature's own scene round it, and each clip's measured speed. */
    world: (id: string) => live.get(id)?.stage.worldState() ?? null,
    /* 🎬 SIMONE: the size the pane set (tests). */
    size: (id: string) => live.get(id)?.stage.sizeNow() ?? null,
    shatter: (id: string) => live.get(id)?.stage.shatterState() ?? null,
    glow: (id: string) => live.get(id)?.stage.glowNow() ?? null,
    playOnly: (id: string, name: string) => live.get(id)?.stage.playOnly(name),
    moves: (id: string) => live.get(id)?.stage.clipMoves() ?? {},
    /* 🌊 SIMVIEW (tests/simview-live.mjs): the creature's life in its world, and the ☀ shaders. */
    /* 🕷 SPIDERACT (tests/spideract2-page.mjs): the acid spit and the legs of a sandbox member ("main" or a guest's id). */
    venom: (id: string, who = "main") => live.get(id)?.stage.venomState(who) ?? null,
    setVenom: (id: string, v: Partial<Venom>) => live.get(id)?.stage.setVenom(v) ?? null,
    spit: (id: string, who = "main", at?: string) => live.get(id)?.stage.spit(who, at) ?? false,
    ripLeg: (id: string, who = "main", key?: string) => live.get(id)?.stage.ripLeg(who, key) ?? false,
    melted: (id: string, x: number, z: number) => { const g = live.get(id)?.stage.gen; return g instanceof GenWorld ? g.meltedAt(x, z) : 0; },
    life: (id: string) => live.get(id)?.stage.lifeState() ?? null,
    /* 🏮 MODELBOARD: open one in view (the C-Panel's press), step on, play / pause, the background round. */
    view: (src: FloatSource) => toSandbox(src) ?? viewModel(src, page()),
    /* 🌊 SIMVIEW2 step 0 (J: "each round just put all of the models into the same sandbox"): the first opens in view, the
       rest stand beside it in its world; the sandbox's models, where each stands and what each does (tests/simview2-live.mjs). */
    sandbox: (list: FloatSource[]) => { const [first, ...rest] = list; if (!first?.url) return null; useSandbox.getState().open(first.url, rest.filter((x) => !!x.url).map((x) => ({ name: x.name, url: x.url! }))); return viewModel(first, page()); },
    sandboxState: (id: string) => { const st = live.get(id)?.stage; const sb = useSandbox.getState(); return st ? { main: sb.main, selected: sb.selected, members: sb.guests.map((g) => g.id), mainAt: st.whereIs("main"), mainRadius: st.mainRadius(), guests: st.guestsState() } : null; },
    sandboxAdd: (src: { name: string; url: string }) => useSandbox.getState().add(src),
    sandboxSwap: (member: string, src: { name: string; url: string }) => useSandbox.getState().swap(member, src),
    sandboxRemove: (member: string) => useSandbox.getState().remove(member),
    sandboxSelect: (member: string) => useSandbox.getState().select(member),
    walkTo: (id: string, member: string, x: number, z: number) => live.get(id)?.stage.walkTo(member, x, z) ?? false,
    guestPlay: (id: string, member: string, clip: string) => live.get(id)?.stage.guest(member)?.play(clip),
    /* 🌊 SIMVIEW3: scenario buttons, click-to-attack, the fish, what a model is up to (tests/simview3-live.mjs). */
    scene: (id: string, member: string, s: Scene, part?: string) => live.get(id)?.stage.doScene(member, s, part) ?? false,
    attack: (id: string, member: string, target: string, kind?: "fight" | "chase" | "flee") => live.get(id)?.stage.attack(member, target, kind) ?? false,
    fish: (id: string) => live.get(id)?.stage.fishState() ?? null,
    mainNow: (id: string) => live.get(id)?.stage.mainNow() ?? null,
    sizeCalls: () => sizeCalls(),
    ping: (id: string, member: string, x: number, z: number) => live.get(id)?.stage.ping(member, x, z) ?? 0,
    pingState: (id: string) => live.get(id)?.stage.pingState() ?? null,
    farState: (id: string) => live.get(id)?.stage.farState() ?? null,
    /* The Creatures room's statuses per model, and the world's size (tests/simview2-live.mjs). */
    status: (id: string, member = "main") => { const st = live.get(id)?.stage; return member === "main" ? st?.statusNow() ?? null : st?.guest(member)?.stateNow().status ?? null; },
    mood: (id: string, member: string, m: "calm" | "hunting" | "enraged") => { const st = live.get(id)?.stage; if (member === "main") st?.setMood(m); else st?.guest(member)?.setMood(m); },
    hurtMember: (id: string, member: string) => { const st = live.get(id)?.stage; return member === "main" ? st?.hurt() ?? false : st?.guest(member)?.hurt() ?? false; },
    revive: (id: string, member: string) => { const st = live.get(id)?.stage; if (member === "main") st?.revive(); else st?.guest(member)?.revive(); },
    spawn: (take: { name: string; url: string }, clip: string) => spawnAsk(take, clip),
    feet: (id: string) => { const st = live.get(id)?.stage; return st ? { main: st.feetNow(), guests: st.guestFeet() } : null; },
  };
}
