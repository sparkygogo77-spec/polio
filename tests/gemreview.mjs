#!/usr/bin/env node
/**
 * ♊ GEMREVIEW: Gemini's drawings are made safe before the Builder shows them, and a review is prepared, never sent.
 *   1. safeSvg: scripts, handlers, outside links and fetching CSS are gone; the result is an <img> data address
 *   2. safeHtml: no script, form, link or meta of its own; the no-outside policy is first in the head
 *   3. the gate's fix lines: bullets and numbers only, at most 20
 *   4. agents/nano.mjs --review-diff on a throwaway git repo: keys, emails and PC folders taken out, it waits, nothing sent
 *
 *   node tests/gemreview.mjs
 *
 * Covers: src/features/ext/reviewSafe.ts, helper/server/geminiGate.ts (fixLines), agents/nano.mjs (harness copy)
 */
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import createDOMPurify from "dompurify";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const S = await import("../src/features/ext/reviewSafe.ts");
const purify = createDOMPurify(new JSDOM("").window);

// 1
const svg = S.safeSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" onload="alert(1)"><script>alert(2)</script><a href="https://evil.example"><rect width="5" height="5" style="fill:url(https://evil.example/x)"/></a><image href="https://evil.example/p.png"/><circle r="3" fill="red"/></svg>`, purify);
check("1 svg kept, its circle drawn", !!svg && /<circle/.test(svg));
check("1 no script, handler, outside link or fetching style", !!svg && !/script|onload|evil\.example/i.test(svg), svg);
check("1 drawn only as a data address", S.svgDataUrl(svg ?? "").startsWith("data:image/svg+xml;charset=utf-8,"));
check("1 not an svg: refused", S.safeSvg("<div>hi</div>", purify) === null);

// 2
const html = S.safeHtml(`<!doctype html><html><head><meta http-equiv="refresh" content="0;url=https://evil.example"><link rel=stylesheet href="https://evil.example/a.css"><style>body{color:red}</style><script>fetch("https://evil.example")</script></head><body onload="x()"><h1>Map</h1><form action="https://evil.example"><input name=a></form><a href="https://evil.example">link</a><img src="https://evil.example/p.png"><img src="data:image/png;base64,AAAA"></body></html>`, purify);
check("2 the page keeps its words and inline style", !!html && /<h1>Map<\/h1>/.test(html) && /color:red/.test(html), html?.slice(0, 200));
check("2 nothing that runs, posts or calls home", !!html && !/<script|<form|<input|<link|refresh|onload|evil\.example/i.test(html), html);
check("2 the policy is the first thing in its head", !!html && /<head[^>]*><meta http-equiv="Content-Security-Policy" content="default-src 'none'/.test(html));
check("2 a data picture stays", !!html && /data:image\/png/.test(html));

// 3
const G = await import("../helper/server/geminiGate.ts").catch((e) => ({ err: e }));
if (G.fixLines) {
  const lines = G.fixLines("Intro words\n1. Fix the **upload** wait in attach\n- Strip drawings from the text\n* ok\nplain line\n" + Array.from({ length: 30 }, (_, i) => `- fix number ${i} here`).join("\n"));
  check("3 list lines only, bold marks gone, at most 20", lines.length === 20 && lines[0] === "Fix the upload wait in attach" && lines[1] === "Strip drawings from the text", JSON.stringify(lines.slice(0, 3)));
} else check("3 the gate loads", false, String(G.err).slice(0, 200));

// 4
const tool = join(process.cwd(), "..", "agents", "nano.mjs");
if (existsSync(tool)) {
  const root = mkdtempSync(join(tmpdir(), "gemreview-")), repo = join(root, "repo");
  const git = (...a) => spawnSync("git", ["-C", repo, ...a], { encoding: "utf8" });
  spawnSync("git", ["init", "-q", "-b", "main", repo]);
  git("config", "user.email", "t@t.t"); git("config", "user.name", "t");
  writeFileSync(join(repo, "a.ts"), "export const a = 1;\n"); git("add", "."); git("commit", "-qm", "base");
  git("switch", "-qc", "feature");
  writeFileSync(join(repo, "a.ts"), `export const a = 2; // ask someone@example.com, key sk-${"a".repeat(30)}, file C:\\Users\\Someone\\Downloads\\New folder\\x.txt\n`); git("commit", "-qam", "change");
  const r = spawnSync(process.execPath, [tool, "--review-diff", "feature", "--repo", repo, "--base", "main"], { env: { ...process.env, NANO_ROOT: root }, encoding: "utf8" });
  const id = r.stdout.trim(), waiting = join(root, "agents", "ext", "nano", "waiting", `nano--${id}.json`);
  const job = existsSync(waiting) ? JSON.parse(readFileSync(waiting, "utf8")) : null;
  const md = job ? readFileSync(job.files[0], "utf8") : "";
  check("4 prepared and says NOT sent", r.status === 0 && /NOT sent/.test(r.stderr) && !!job, r.stderr.slice(0, 200));
  check("4 the files and size are on the job", job?.review?.files?.[0] === "a.ts" && job.review.bytes > 0 && /1 files/.test(job.note));
  check("4 key, email and PC folder taken out", /export const a = 2/.test(md) && !/someone@|sk-a{10}|Users[\\/]Someone/.test(md), md.slice(0, 300));
  check("4 nothing went to Gemini: no jobs or runs", !existsSync(join(root, "agents", "ext", "nano", "runs.jsonl")) && !existsSync(join(root, "agents", "ext", "nano", "jobs")));
  const r2 = spawnSync(process.execPath, [tool, "--refresh", id], { env: { ...process.env, NANO_ROOT: root }, encoding: "utf8" });
  check("4 Refresh diff makes it again, same id, still waiting", r2.status === 0 && r2.stdout.trim() === id && readdirSync(join(root, "agents", "ext", "nano", "waiting")).includes(`nano--${id}.json`), r2.stderr.slice(0, 200));
  try { rmSync(root, { recursive: true, force: true }); } catch {}
} else console.log("  (skip 4: no harness agents/nano.mjs beside this checkout)");

const bad = results.filter((x) => !x).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
