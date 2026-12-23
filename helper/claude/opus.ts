import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import type { ServerResponse } from "node:http";
import { createInterface } from "node:readline";

export const opusArgs = [
  "-p", "--model", "opus", "--output-format", "stream-json", "--verbose",
  "--include-partial-messages", "--tools", "", "--disable-slash-commands",
  "--strict-mcp-config", "--no-session-persistence", "--setting-sources", "user",
];

function launch() {
  return spawn("claude", opusArgs, { shell: false, windowsHide: true, stdio: "pipe" });
}

let running = false;

/** Only send text deltas across the bridge. Never forward CLI diagnostics, tool calls or session IDs. */
export function streamOpus(body: unknown, res: ServerResponse, start: () => ChildProcessWithoutNullStreams = launch) {
  const prompt = (body as { prompt?: unknown })?.prompt;
  if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 8000 || prompt.includes("\0")) {
    res.writeHead(400).end();
    return;
  }
  if (running) {
    res.writeHead(409).end();
    return;
  }
  if (res.destroyed) return;
  res.writeHead(200, { "content-type": "application/x-ndjson", "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.flushHeaders();
  const send = (event: object) => res.write(JSON.stringify(event) + "\n");
  let child: ChildProcessWithoutNullStreams;
  try { child = start(); }
  catch { send({ error: "Could not start Claude." }); res.end(); return; }
  running = true;
  let ended = false, result = false, wrote = false, snapshot = "";
  const timer = setTimeout(() => finish("Opus timed out."), 180_000);
  function finish(error?: string) {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
    if (!res.destroyed) {
      send(error ? { error } : { done: true });
      res.end();
    }
  }
  res.once("close", () => finish("Stopped."));
  child.on("error", () => finish("Could not start Claude. Check the local installation."));
  child.stdin.on("error", () => finish("Claude did not accept the prompt."));
  child.stdout.on("error", () => finish("Lost the Claude output stream."));
  child.stderr.resume();
  child.once("close", code => {
    running = false;
    finish(code === 0 && result && wrote ? undefined : "Claude stopped before completing the reply.");
  });
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
  lines.on("error", () => finish("Lost the Claude output stream."));
  lines.on("line", line => {
    if (ended || result || !line.trim()) return;
    let row;
    try { row = JSON.parse(line); }
    catch { return finish("Invalid Claude stream."); }
    if (row?.type === "error" || row?.is_error || row?.event?.type === "error") return finish("Opus failed. Check Claude sign-in and usage.");
    const event = row?.type === "stream_event" ? row.event : row;
    if (event?.type === "content_block_delta" && event.delta?.type === "text_delta" && typeof event.delta.text === "string" && event.delta.text) {
      wrote = true;
      send({ text: event.delta.text });
    }
    if (!wrote && row?.type === "assistant" && Array.isArray(row.message?.content)) {
      snapshot = row.message.content.filter((b: { type?: string }) => b?.type === "text").map((b: { text: string }) => b.text).join("");
    }
    if (row?.type === "result") {
      if (row.subtype && row.subtype !== "success") return finish("Opus could not complete the reply.");
      result = true;
      const text = typeof row.result === "string" && row.result || snapshot;
      if (!wrote && text) { send({ text }); wrote = true; }
    }
  });
  child.stdin.end(prompt, "utf8");
}
