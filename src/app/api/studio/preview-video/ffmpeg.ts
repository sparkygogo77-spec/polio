import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

type Env = { [name: string]: string | undefined };

/** Where Playwright keeps what it downloads: named, the box's own, then each system's usual place. */
function rootsOf(env: Env): string[] {
  return [
    env.PLAYWRIGHT_BROWSERS_PATH,
    "/opt/pw-browsers",
    env.LOCALAPPDATA && join(env.LOCALAPPDATA, "ms-playwright"),
    env.HOME && join(env.HOME, ".cache/ms-playwright"),
    env.HOME && join(env.HOME, "Library/Caches/ms-playwright"),
  ].filter((r): r is string => !!r);
}

/** An ffmpeg, if there is one: named, the one Playwright ships, or whatever is on the path. */
export function findFfmpeg(env: Env = process.env): string {
  if (env.FFMPEG && existsSync(/* turbopackIgnore: true */ env.FFMPEG)) return env.FFMPEG;
  for (const root of rootsOf(env)) {
    try {
      for (const d of readdirSync(/* turbopackIgnore: true */ root)) {
        if (!d.startsWith("ffmpeg")) continue;
        for (const name of ["ffmpeg-linux", "ffmpeg-mac", "ffmpeg-win64.exe", "ffmpeg"]) {
          const p = join(/* turbopackIgnore: true */ root, d, name);
          if (existsSync(/* turbopackIgnore: true */ p)) return p;
        }
      }
    } catch {
      /* no such root */
    }
  }
  return "ffmpeg";
}
