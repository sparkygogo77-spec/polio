/** 🫀 HELPERSTEADY: one thread that does the long reads (jobs.ts), one at a time. The answer goes back as JSON text, ready to send. */
import { parentPort } from "node:worker_threads";
import { JOBS, type JobName } from "./jobs.ts";

parentPort!.on("message", (m: { id: number; name: JobName; arg: never }) => {
  try {
    const v = JOBS[m.name](m.arg) as unknown;
    if (m.name === "snapshot" || m.name === "look" || m.name === "peek") parentPort!.postMessage({ id: m.id, value: v });
    else if (m.name === "lanesSince") parentPort!.postMessage({ id: m.id, text: v as string });
    else parentPort!.postMessage({ id: m.id, text: JSON.stringify(v), bad: (v as { ok?: unknown } | null)?.ok === false });
  } catch (e) { parentPort!.postMessage({ id: m.id, error: (e as Error).message }); }
});
