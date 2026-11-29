"use client";
/**
 * 🎬 CLIPS: an option of a picture round played from its model file, at the round's angle, looping, in the same w×h box
 * the picture would take (`clips.ts` says which file and which angle). The picture (`fallback`) stays when the option
 * has no model file, no Helper answers, the file will not load, or this browser has no WebGL.
 */
import * as React from "react";
import { ModelStage } from "@/features/models/viewer";
import { modelUrl, readModelList, useModelList } from "../coordpanel/files/data";
import type { PictureRound } from "../lanes";
import { angleOf, clipFiles, loopSeconds, roundClock, startSeconds, type ClipFile } from "./clips";

/** The round's option files, once the Helper's model list is read (asked for once when a clip round shows). */
export function useClipFiles(round: PictureRound | null): Record<string, ClipFile> {
  const list = useModelList((s) => s.list);
  React.useEffect(() => { if (round) void readModelList(); }, [round]);
  return React.useMemo(() => (round ? clipFiles(round, list) : {}), [round, list]);
}

export function ClipOption({ round, optionKey, picture, file, w, h, on = true, attrs, style, fallback }: { round: PictureRound; optionKey: string; picture: string; file: ClipFile | undefined; w: number; h: number; on?: boolean; attrs?: Record<string, string>; style?: React.CSSProperties; fallback: React.ReactNode }) {
  const host = React.useRef<HTMLDivElement>(null);
  const [state, setState] = React.useState<"loading" | "playing" | "failed">("loading");
  const angle = React.useMemo(() => angleOf(picture), [picture]);
  /* One start for the whole round (its first option's frame), so every option is at the same moment of the move. */
  const start = React.useMemo(() => startSeconds(angleOf(round.options[0]?.picture ?? "")), [round]);
  const url = file ? modelUrl(file.project, file.path) : "";
  React.useEffect(() => {
    if (!url || !host.current) return;
    let stage: ModelStage | null = null, gone = false, raf = 0;
    setState("loading");
    try { stage = new ModelStage(host.current); } catch { setState("failed"); return; }
    stage.load(url, file?.name).then(() => {
      if (gone || !stage) return;
      stage.setFloor(true);
      if (angle.kind === "follow") stage.setFollow(angle.code);
      else stage.aim(angle.azimuth, angle.polar);
      const loop = angle.loop;
      if (loop) {
        /* A stretch of the take (the moon's flip): held to the round's clock each frame, so it never runs past its end. */
        const tick = () => { if (gone || !stage) return; stage.seek(loopSeconds(loop, roundClock(round.id))); raf = requestAnimationFrame(tick); };
        tick();
      } else stage.seek(start + roundClock(round.id));
      setState("playing");
    }, () => { if (!gone) setState("failed"); });
    return () => { gone = true; cancelAnimationFrame(raf); stage?.dispose(); };
  }, [url, angle, start, round.id, file?.name]);
  if (!file || state === "failed") return <>{fallback}</>;
  return (
    <div {...attrs} data-clip-option={optionKey} data-clip-file={file.name} data-clip-angle={angle.kind === "follow" ? angle.code : angle.label} data-clip-state={state} data-clip-loop={angle.loop ? `${angle.loop.from}-${angle.loop.to}` : undefined}
      title={`${optionKey}: ${file.name}, played from the model (${angle.label}), looping`}
      style={{ position: "relative", width: w, height: h, overflow: "hidden", background: "#000", ...style, ...(on ? null : { visibility: "hidden" }) }}>
      <div ref={host} style={{ position: "absolute", inset: 0 }} />
      <span style={{ position: "absolute", left: 6, bottom: 5, fontSize: 10.5, color: "#f6f1ff", background: "rgba(0,0,0,.55)", borderRadius: 999, padding: "1px 7px", pointerEvents: "none" }}>▶ {angle.label}</span>
    </div>
  );
}
