/**
 * The image route, asked until it is done.
 *
 * J (2026-10-12): GPT Image 1.5 and the 3D model were stopped at 55 s, the
 * server's own minute, while Replicate would have finished them. So the
 * browser says `keep`: the route draws for as long as one answer may take,
 * and when that runs out it answers `pending` with the predictions' ids
 * rather than cancelling them. This asks again with those ids until the
 * pictures are back, or until KEEP_TRYING_MS has passed, when it cancels
 * them and says so in plain words.
 *
 * One request is given REQUEST_MS at most, so a stalled one ends. It is never
 * sent again: with no ids that could start, and charge for, a second drawing.
 * Aborting `init.signal` stops it at once, asking, answering or between asks.
 *
 * A drop-in for `fetch("/api/studio/image", init)`: the same init, and a
 * Response whose JSON is the route's final answer.
 */
export const KEEP_TRYING_MS = 5 * 60_000;
/**
 * The longest one request may take: the route's own `maxDuration`. Its 55 s answer clock covers the drawing only;
 * collecting up to four finished, paid pictures (30 s each) comes after it and must not be cut off from here.
 */
export const REQUEST_MS = 180_000;
/** Past the deadline, what the last answer still gets to arrive in. */
const GRACE_MS = 5_000;
/** Between a `pending` and the next ask: the first wait, what each one adds, the longest. */
const WAIT_MS = 500, WAIT_STEP_MS = 250, WAIT_MOST_MS = 1_000;
const CANCEL_MS = 5_000;

export async function askImage(init: RequestInit & { body: string }): Promise<Response> {
  const asked = JSON.parse(init.body) as Record<string, unknown>;
  const caller = init.signal ?? undefined;
  const began = Date.now();
  let resume: string[] | undefined;
  /* Its own signal: the caller's may be what ended the wait. */
  const cancel = () => {
    if (!resume?.some(Boolean)) return;
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), CANCEL_MS);
    void fetch("/api/studio/image", { ...init, signal: stop.signal, body: JSON.stringify({ cancel: resume }) })
      .catch(() => undefined)
      .finally(() => clearTimeout(timer));
  };
  const timedOut = (says: (seconds: number) => string) => {
    cancel();
    const seconds = Math.round((Date.now() - began) / 1000);
    return new Response(JSON.stringify({
      ok: false, reason: "timeout", seconds, ...(Number(asked.stage) === 2 ? { stage: 2 } : {}), message: says(seconds),
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  const outOfTime = () => timedOut((seconds) => `Replicate had not finished after ${seconds}s, so it was stopped and is not charged past that point. Try again, or pick a faster model.`);

  try {
    for (let polls = 0; ; polls++) {
      caller?.throwIfAborted();
      const remaining = KEEP_TRYING_MS - (Date.now() - began);
      if (remaining <= 0) return outOfTime();

      const stop = new AbortController();
      const quit = () => stop.abort(caller?.reason);
      caller?.addEventListener("abort", quit, { once: true });
      let late = false;
      const timer = setTimeout(() => { late = true; stop.abort(); }, Math.min(remaining + GRACE_MS, REQUEST_MS));
      try {
        const res = await fetch("/api/studio/image", { ...init, signal: stop.signal, body: JSON.stringify({ ...asked, keep: true, ...(resume ? { resume } : {}) }) });
        let r: { reason?: string; pending?: unknown } | null = null;
        try { r = await res.clone().json(); } catch (error) { if (stop.signal.aborted) throw error; return res; }
        if (r?.reason !== "pending" || !Array.isArray(r.pending)) return res;
        resume = r.pending as string[];
      } catch (error) {
        caller?.throwIfAborted();
        if (!late) throw error;
        if (Date.now() - began >= KEEP_TRYING_MS) return outOfTime();
        return timedOut((seconds) => `The picture route gave no answer in time, so the wait was ended after ${seconds}s. Try again, or pick a faster model.`);
      } finally {
        clearTimeout(timer);
        caller?.removeEventListener("abort", quit);
      }
      await pause(Math.min(WAIT_MS + polls * WAIT_STEP_MS, WAIT_MOST_MS), caller);
    }
  } catch (error) {
    /* The caller left: nobody will collect what is still being drawn. */
    if (caller?.aborted) cancel();
    throw error;
  }
}

/** A wait the caller's signal cuts short, rejecting with its reason. */
function pause(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const quit = () => { clearTimeout(timer); reject(signal?.reason); };
    const timer = setTimeout(() => { signal?.removeEventListener("abort", quit); resolve(); }, ms);
    signal?.addEventListener("abort", quit, { once: true });
  });
}
