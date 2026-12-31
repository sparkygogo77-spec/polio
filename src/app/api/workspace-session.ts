import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

export function localSession(req: Request) {
  const host = req.headers.get("host") ?? "";
  const origin = req.headers.get("origin");
  const site = req.headers.get("sec-fetch-site");
  return /^(127\.0\.0\.1|localhost):\d{1,5}$/.test(host)
    && (!site || site === "same-origin" || site === "none")
    && (origin === null || origin === "http://" + host);
}

export function sessionFile(name: string) {
  const root = process.env.LANES_FILE
    ? path.dirname(process.env.LANES_FILE)
    : "C:/Users/Josh/Downloads/New folder/handovers";
  return process.env.LANES_FILE || fs.existsSync(path.join(root, "sessions"))
    ? path.join(root, "sessions", name)
    : path.join(process.cwd(), ".next", name);
}

export function saveSession(file: string, data: unknown) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + "." + randomUUID() + ".tmp";
  try {
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
    fs.renameSync(tmp, file);
  } finally { fs.rmSync(tmp, { force: true }); }
}
