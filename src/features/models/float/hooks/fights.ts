/** 🧩 STAGESPLIT: window.__floatModels hooks for fights: sides, brawls, the fights now, shake, rings, slow motion, replay. Moved out of FloatModels.tsx unchanged. */
import type { HookCtx } from "../FloatModels";

export function fightsHooks(c: HookCtx) {
  const { live } = c;
  return {
    /* ⚔ FIGHTS (tests/fights-live.mjs): sides, a brawl, the fights now, camera shake, rings, slow motion, the replay. */
    matchup: (id: string, a: string[], b: string[]) => live.get(id)?.stage.matchup(a, b) ?? false,
    brawl: (id: string) => live.get(id)?.stage.brawl() ?? 0,
    fightState: (id: string) => live.get(id)?.stage.fightState() ?? null,
    fightSet: (id: string, o: { shake?: "off" | "low" | "full"; rings?: [string, boolean]; slow?: boolean; replay?: boolean; freeze?: boolean; endReplay?: boolean }) => {
      const st = live.get(id)?.stage;
      if (!st) return false;
      if (o.shake) st.setShake(o.shake);
      if (o.rings) st.setRings(o.rings[0], o.rings[1]);
      if (o.slow !== undefined) st.setSlow(o.slow);
      if (o.endReplay) st.endReplay();
      return o.replay ? st.replayLastHit({ freeze: o.freeze }) : true;
    },
    /* J (2 Dec: "why is the spider still floating"): each model's lowest foot above the ground under it (0 = standing). */
    contacts: (id: string) => live.get(id)?.stage?.contacts() ?? null,
    /* 🐊 BITEFIGHT (tests/bitefight.mjs): the widest opening in each loose body (the croc's segments), in blocks. */
    bodyGaps: (id: string) => live.get(id)?.stage?.bodyGaps() ?? null,
    /* 🐊 BITEFIGHT: a mob's ground rings (its sense numbers) and the bites made so far. */
    senseRadii: (id: string, member: string) => live.get(id)?.stage?.senseRadii(member) ?? null,
    ringRadii: (id: string, member: string) => { const st = live.get(id)?.stage; return st ? (st.ringMeshes.get(member) ?? []).map((l) => [l.name, Math.round(((l.userData.radius as number) ?? 0) * 100) / 100]) : null; },
    bites: (id: string) => live.get(id)?.stage?.biteLog() ?? null,
  };
}
