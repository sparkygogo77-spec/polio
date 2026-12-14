import { AudioLines } from "lucide-react";
import { defineFeature, type RouteProps } from "@/core/types";
import dynamic from "next/dynamic";

const SoundStudio = dynamic<RouteProps>(() => import("./SoundMapPage").then((m) => m.SoundRoute), { ssr: false });

/**
 * 🔊 SOUNDSTUDIO: the one way in, for the hub's New and a mod project's Sounds page. `project` is the mod's id
 * (the sounds folder is `assets/<project>/sounds/…`), `creature` opens on that creature's first sound, `sound` on
 * one sound ("spider-bite").
 */
export function soundStudioHref(o: { project?: string; creature?: string; sound?: string } = {}): string {
  const q = new URLSearchParams();
  if (o.project) q.set("project", o.project);
  if (o.creature) q.set("creature", o.creature);
  if (o.sound) q.set("sound", o.sound);
  const s = q.toString();
  return s ? `/sound?${s}` : "/sound";
}

/**
 * Sound studio: his creatures' sound effects, made in the Builder from tracks on a timeline (`SoundStudio.tsx`),
 * played in step with the model's animation clips (`ClipSounds.tsx`) and saved as a mod's sounds folder.
 */
export const sound = defineFeature({
  id: "sound",
  name: "Sound studio",
  description: "Make your creatures' sound effects from tracks on a timeline, hear them on the model, save them into the mod.",
  icon: AudioLines,
  hidden: true,
  routes: [{ path: "/sound", component: SoundStudio, title: "Sound studio" }],
  nav: [],
  commands: [
    {
      id: "sound.open",
      label: "Sound studio (creature sounds)",
      group: "Builds",
      icon: AudioLines,
      keywords: ["sound", "audio", "sfx", "effect", "studio", "bite", "hiss", "spider", "shark", "mammoth", "wav", "ogg"],
      run: (ctx) => ctx.navigate(soundStudioHref()),
    },
    {
      id: "sound.every",
      label: "Every sound (press to hear)",
      group: "Builds",
      icon: AudioLines,
      keywords: ["sound", "ear", "gun", "shot", "reload", "roar", "bite", "creature", "missing", "hear"],
      run: (ctx) => ctx.navigate("/sound?view=all"),
    },
  ],
});
