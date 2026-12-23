#!/usr/bin/env node
// Use the same POLIO_COORDINATOR_TOKEN in Helper and in this local shell.
// node helper/cli/pc-lanes.mjs --summary
import { pathToFileURL } from "node:url";

const usage = "Usage: pc-lanes.mjs --list | --summary | --stop-idle | (--stop | --pause | --wake) <pid> [--force]";

export async function run(args, { port = 47821, token = process.env.POLIO_COORDINATOR_TOKEN } = {}) {
  const [flag, value, force] = args;
  const single = ["--stop", "--pause", "--wake"].includes(flag);
  if (single ? (!/^[1-9]\d*$/.test(value ?? "") || !Number.isSafeInteger(Number(value)) || args.length > 3 ||
      (force !== undefined && force !== "--force")) : (args.length !== 1 || !["--list", "--summary", "--stop-idle"].includes(flag)))
    throw new Error(usage);
  if (!token) throw new Error("Set POLIO_COORDINATOR_TOKEN in both Helper and this shell.");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid Helper port");
  const call = async (body) => {
    const url = "http://127.0.0.1:" + port + "/lanes/all-pc" + (body ? "/control" : "");
    const response = await fetch(url, {
      method: body ? "POST" : "GET", redirect: "error", signal: AbortSignal.timeout(45_000),
      headers: { authorization: "Bearer " + token, "content-type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const result = await response.json();
    if (!response.ok || !result.ok) throw new Error(result.error || "Helper request failed");
    return result;
  };
  if (flag === "--stop-idle") return call({ action: "stop-idle" });
  const list = await call();
  if (flag === "--list") return list;
  if (flag === "--summary") {
    const counts = {};
    for (const lane of list.lanes) counts[lane.kind] = (counts[lane.kind] ?? 0) + 1;
    return { total: list.lanes.length, counts, coordinators: list.lanes.filter((l) => l.coord).length,
      idleToStop: list.lanes.filter((l) => l.idle).length, paused: list.lanes.filter((l) => l.status === "paused").length };
  }
  const lane = list.lanes.find((l) => l.pid === Number(value));
  if (!lane) throw new Error("No such running lane");
  return call({ action: flag.slice(2), pid: lane.pid, startMs: lane.startMs, force: force === "--force" });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { console.log(JSON.stringify(await run(process.argv.slice(2)), null, 2)); }
  catch (e) { console.error(e.message); process.exitCode = 1; }
}
