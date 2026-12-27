import { NextResponse } from "next/server";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { foreignPost, readObject } from "@/app/api/readObject";
import carried from "@/data/audit-receipt.json";

/**
 * THE AUDIT SCREEN'S DOOR TO THE RUNNER (queue 75).
 *
 *   GET                       the latest receipt: AUDIT_RECEIPT, else
 *                             <cwd>/.next/audit/receipt.json, else the one
 *                             checked in (src/data/audit-receipt.json), so the
 *                             live Builder always has an audit to show (🧯 AUDITFIX:
 *                             it answered 404 there).
 *   POST { action: "run" }    runs scripts/audit-runner.mjs on AUDIT_ROOT
 *                             (default: this checkout) with AUDIT_GIT for
 *                             history, hidden, and answers the receipt.
 *   POST { action: "piece", name, text }
 *                             writes the brief the screen made into
 *                             AUDIT_BRIEFS (default ../handovers/open beside
 *                             the checkout, Pleo's layout) and answers the
 *                             path. It writes one markdown file with the
 *                             name the screen gave, nothing else, never code.
 *
 * On Vercel there is no build to read and no handovers folder: run and piece
 * answer 501 saying the audit runs on the PC, and GET serves the receipt
 * checked in. Renew it after a build: node scripts/audit-runner.mjs, then copy
 * .next/audit/receipt.json over src/data/audit-receipt.json without its "root".
 */
export const runtime = "nodejs";

/*
 * ⚡ GROUNDWORK (13 Dec 2026): the folder is asked for through a call, and every path built on it is marked. A path made of
 * the project's folder and something known only at run time reads to the build as "any file here", and it packed the whole
 * repository into this one function (319 MB on a PC: .git, docs, tests, captures). `tests/groundwork.mjs` holds it small.
 */
const here = (): string => (Reflect.get(process, "cwd") as () => string).call(process); /* not process.cwd(): the minifier folds that back into the paths, and the packer follows it */
const receiptAt = () => process.env.AUDIT_RECEIPT ? resolve(/* turbopackIgnore: true */ here(), process.env.AUDIT_RECEIPT) : join(/* turbopackIgnore: true */ here(), ".next", "audit", "receipt.json");
const onVercel = () => Boolean(process.env.VERCEL);

export async function GET() {
  const at = receiptAt();
  if (!existsSync(/* turbopackIgnore: true */ at)) return NextResponse.json({ ok: true, receipt: carried, carried: true });
  try {
    return NextResponse.json({ ok: true, receipt: JSON.parse(readFileSync(/* turbopackIgnore: true */ at, "utf8")) });
  } catch (e) {
    return NextResponse.json({ ok: false, why: `The receipt could not be read: ${(e as Error).message}` }, { status: 500 });
  }
}

export async function POST(req: Request) {
  /* This starts a program and writes files on J's PC, so only the Builder's own page may ask. */
  const foreign = foreignPost(req);
  if (foreign) return NextResponse.json({ ok: false, why: foreign.says }, { status: foreign.status });
  const body = await readObject<{ action?: string; name?: string; text?: string }>(req);
  if (!body) return NextResponse.json({ ok: false, why: "Expected a JSON object." }, { status: 400 });

  if (body.action === "run") {
    if (onVercel()) return NextResponse.json({ ok: false, why: "The audit reads a build's files, so it runs on the PC that builds Polio, not here." }, { status: 501 });
    const root = resolve(/* turbopackIgnore: true */ here(), process.env.AUDIT_ROOT ?? ".");
    const out = join(/* turbopackIgnore: true */ here(), ".next", "audit");
    const args = [join(/* turbopackIgnore: true */ here(), "scripts", "audit-runner.mjs"), "--root", root, "--out", out];
    if (process.env.AUDIT_GIT) args.push("--git", resolve(/* turbopackIgnore: true */ here(), process.env.AUDIT_GIT));
    const run = await new Promise<{ code: number | null; err: string }>((done) => {
      const p = spawn(process.execPath, args, { cwd: here(), windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
      let err = "";
      p.stderr.on("data", (d) => { err += String(d); });
      const t = setTimeout(() => { p.kill(); done({ code: null, err: "took longer than two minutes" }); }, 120_000);
      p.on("close", (code) => { clearTimeout(t); done({ code, err }); });
    });
    if (run.code !== 0) return NextResponse.json({ ok: false, why: run.err.trim().split("\n").at(-1) || `the runner stopped (${run.code})` }, { status: 500 });
    return NextResponse.json({ ok: true, receipt: JSON.parse(readFileSync(/* turbopackIgnore: true */ join(out, "receipt.json"), "utf8")) });
  }

  if (body.action === "piece") {
    if (onVercel()) return NextResponse.json({ ok: false, why: "Briefs are written on the PC, into Pleo's handovers folder." }, { status: 501 });
    const dir = resolve(/* turbopackIgnore: true */ here(), process.env.AUDIT_BRIEFS ?? join("..", "handovers", "open"));
    if (!process.env.AUDIT_BRIEFS && !existsSync(/* turbopackIgnore: true */ resolve(/* turbopackIgnore: true */ here(), "..", "handovers"))) return NextResponse.json({ ok: false, why: `No handovers folder beside this checkout; set AUDIT_BRIEFS to where briefs go.` }, { status: 501 });
    /* Only a markdown file name, no path: the screen names it audit-piece-<date>.md. */
    const name = basename(String(body.name ?? ""));
    if (!/^audit-piece-[\w.-]+\.md$/.test(name) || typeof body.text !== "string" || !body.text.trim()) return NextResponse.json({ ok: false, why: "A brief needs a name like audit-piece-<date>.md and its text." }, { status: 400 });
    mkdirSync(/* turbopackIgnore: true */ dir, { recursive: true });
    const at = join(/* turbopackIgnore: true */ dir, name);
    writeFileSync(/* turbopackIgnore: true */ at, body.text);
    return NextResponse.json({ ok: true, path: at });
  }

  return NextResponse.json({ ok: false, why: "action must be run or piece" }, { status: 400 });
}
