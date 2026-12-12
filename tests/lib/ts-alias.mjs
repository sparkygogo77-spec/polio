import { registerHooks } from "node:module";
import fs from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
const root = pathToFileURL(process.cwd() + "/src/").href;
registerHooks({ resolve(s, c, next) {
  let u = s.startsWith("@/") ? root + s.slice(2) : s.startsWith(".") && c.parentURL ? new URL(s, c.parentURL).href : null;
  if (u && u.startsWith(root) && !/\.(ts|tsx|json)$/.test(u)) for (const e of [".ts", ".tsx", "/index.ts"]) if (fs.existsSync(fileURLToPath(u + e))) { u += e; break; }
  return next(u ?? s, c);
} });
