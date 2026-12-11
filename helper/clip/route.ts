/**
 * 🎥 CLIPCAP: THE CLIP DOOR. What the Builder may ask of the clip key:
 *   GET  /clips              the recorder's state and the clips on disk, newest first (the Builder's origin only);
 *   POST /clips/toggle       start a clip, or stop the one running (the same as the key);
 *   GET  /clips/<name>.jpg   a clip's contact sheet; an <img> sends no Origin;
 *   GET  /clips/<name>.mp4   the clip itself.
 * Only names the recorder made are served (`NAME_RE`), from its own folder.
 */
import { createReadStream } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { clipFileAt } from "./capture.ts";
import type { ClipRecorder } from "./recorder.ts";

export interface ClipsCtx {
  who: string;
  builder: string;
  method: string;
  path: string;
  clips: ClipRecorder | undefined;
  send: (res: ServerResponse, status: number, body: unknown, extra?: Record<string, string>) => void;
}

export function handleClips(_req: IncomingMessage, res: ServerResponse, c: ClipsCtx): void {
  const cors: Record<string, string> = c.who === "builder" ? { "access-control-allow-origin": c.builder, vary: "Origin" } : {};
  if (!c.clips) return c.send(res, 404, { ok: false, error: "this helper has no clip key" }, cors);
  const file = /^\/clips\/([^/]+)\.(jpg|mp4)$/.exec(c.path);
  if (file && c.method === "GET") {
    const at = clipFileAt(c.clips.dir, file[1]!, file[2] as "jpg" | "mp4");
    if (!at) return c.send(res, 404, { ok: false, error: "no such clip" }, cors);
    res.writeHead(200, {
      "content-type": file[2] === "jpg" ? "image/jpeg" : "video/mp4", "content-length": String(at.size), "cache-control": "no-store",
      "x-content-type-options": "nosniff", "cross-origin-resource-policy": "cross-origin", ...cors,
    });
    return void createReadStream(at.path).on("error", () => res.destroy()).pipe(res);
  }
  if (c.who !== "builder" && c.who !== "dock") return c.send(res, 403, { ok: false, error: "only the Builder may use the clip key" });
  if (c.method === "OPTIONS") {
    res.writeHead(204, { ...cors, "access-control-allow-methods": "GET, POST", "access-control-max-age": "600" });
    return void res.end();
  }
  if (c.path === "/clips" && c.method === "GET") return c.send(res, 200, { ok: true, ffmpeg: !!c.clips.ffmpeg(), now: c.clips.state(), clips: c.clips.clips() }, cors);
  if (c.path === "/clips/toggle" && c.method === "POST") {
    void c.clips.toggle().then((now) => c.send(res, 200, { ok: true, now }, cors), (e) => c.send(res, 500, { ok: false, error: String((e as Error).message) }, cors));
    return;
  }
  return c.send(res, 405, { ok: false, error: "GET /clips, POST /clips/toggle" }, cors);
}
