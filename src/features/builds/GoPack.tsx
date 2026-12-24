"use client";
/**
 * 📦 GO: one button that packs the project into a folder a fresh chat can start from (J, 22 Nov).
 *
 * The Builder can't read J's disk; the Helper can. So this asks the Helper what a press would pack (`GET /pack`:
 * how many files, how big, what stays out) and shows that before anything runs; the press is `POST /pack`, and the
 * answer is the folder and its zip, with Open folder and Download. With no Helper the button is greyed and one
 * plain line says why. What goes in is the Helper's list (`helper/pack/builder.pack.json`), not this file's.
 */
import * as React from "react";
import { Download, FolderOpen, PackageCheck } from "lucide-react";
import { Button } from "@/core/ui/button";
import { HELPER_ORIGIN } from "@/features/agents/context";

type Plan = { title: string; name: string; files: number; bytes: number; top: string[]; leftOut: string[]; handover: string | null };
type Packed = Plan & { folder: string; zip: string; zipBytes: number; kind: string };
type Now =
  | { is: "asking" }
  | { is: "off"; says: string }
  | { is: "ready"; plan: Plan }
  | { is: "packing"; plan: Plan }
  | { is: "packed"; done: Packed }
  | { is: "failed"; says: string; plan: Plan | null };

/** "4 MB", "312 KB": one figure, no decimals past the first MB. */
export function sizeWords(bytes: number): string {
  if (bytes >= 10_000_000) return `${Math.round(bytes / 1_000_000)} MB`;
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1).replace(/\.0$/, "")} MB`;
  return `${Math.max(1, Math.round(bytes / 1000))} KB`;
}

const NO_HELPER = "Needs Polio Helper running on this PC: it is what reads your project's folder.";
const OLD_HELPER = "This Polio Helper is too old to pack: run Update Polio Helper from the Start menu.";

/** How long a hung Helper is waited for: a question, then the two jobs that take real time on a big project. */
const ASK_MS = 15_000;
const PACK_MS = 120_000;
const SAVE_MS = 60_000;

async function ask(path: string, init?: RequestInit): Promise<{ status: number; body: Record<string, unknown> | null } | null> {
  try {
    const r = await fetch(`${HELPER_ORIGIN}${path}`, { cache: "no-store", ...init, signal: init?.signal ?? AbortSignal.timeout(ASK_MS) });
    return { status: r.status, body: (await r.json().catch(() => null)) as Record<string, unknown> | null };
  } catch { return null; }
}

/** Why there is nothing to press: no Helper at all, or one from before it could pack. */
async function whyOff(): Promise<string> {
  return (await ask("/health"))?.status === 200 ? OLD_HELPER : NO_HELPER;
}

export function GoPack() {
  const [now, setNow] = React.useState<Now>({ is: "asking" });
  const [note, setNote] = React.useState<string | null>(null);

  const look = React.useCallback(async (live: () => boolean) => {
    const r = await ask("/pack");
    if (!live()) return;
    if (r?.status === 200 && r.body?.ok === true) return setNow({ is: "ready", plan: r.body as unknown as Plan });
    if (r && typeof r.body?.error === "string" && r.status === 404 && /nothing to pack/.test(r.body.error)) return setNow({ is: "off", says: "Polio Helper is running, but it wasn't started with a project folder, so there is nothing to pack." });
    const says = await whyOff();
    if (live()) setNow({ is: "off", says });
  }, []);
  React.useEffect(() => {
    let live = true;
    void look(() => live);
    return () => { live = false; };
  }, [look]);

  const plan = now.is === "ready" || now.is === "packing" ? now.plan : now.is === "failed" ? now.plan : null;
  const go = async () => {
    if (!plan || now.is === "packing") return;
    setNote(null);
    setNow({ is: "packing", plan });
    const r = await ask("/pack", { method: "POST", headers: { "content-type": "application/json" }, body: "{}", signal: AbortSignal.timeout(PACK_MS) });
    if (r?.status === 200 && r.body?.ok === true) return setNow({ is: "packed", done: r.body as unknown as Packed });
    setNow({ is: "failed", plan, says: typeof r?.body?.error === "string" ? `It didn't pack: ${r.body.error}` : "It didn't pack: Polio Helper stopped answering." });
  };
  const open = async (name: string) => {
    const r = await ask("/pack/open", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) });
    setNote(r?.status === 200 ? "Opened on the PC." : "Couldn't open it: Polio Helper stopped answering.");
  };
  const save = async (name: string) => {
    try {
      const r = await fetch(`${HELPER_ORIGIN}/pack/download/${encodeURIComponent(name)}.zip`, { cache: "no-store", signal: AbortSignal.timeout(SAVE_MS) });
      if (!r.ok) throw new Error("gone");
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `${name}.zip`;
      try {
        document.body.append(a);
        a.click();
      } finally {
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30_000);
      }
      setNote("Saved to your downloads.");
    } catch { setNote("Couldn't download it: Polio Helper stopped answering."); }
  };

  const off = now.is === "off" || now.is === "asking";
  const done = now.is === "packed" ? now.done : null;
  return (
    <section data-go-pack={now.is} aria-label="Pack this project" className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border bg-panel px-4 py-3">
      <Button data-go-pack-button="" size="md" variant={off ? "outline" : "primary"} disabled={off || now.is === "packing"} onClick={() => void go()}>
        <PackageCheck />
        {now.is === "packing" ? "Packing…" : done ? "Go: pack it again" : "Go: pack this project"}
      </Button>
      <div className="min-w-0 flex-1 basis-64">
        {now.is === "asking" ? <p data-go-pack-says="" className="text-plain text-fg-faint">Looking for Polio Helper…</p> : null}
        {now.is === "off" ? <p data-go-pack-says="" role="status" className="text-plain text-fg-muted">{now.says}</p> : null}
        {(now.is === "ready" || now.is === "packing") ? (
          <>
            <p data-go-pack-says="" className="text-plain text-fg">
              {now.plan.title}: {now.plan.files.toLocaleString("en-GB")} files, {sizeWords(now.plan.bytes)}, into one folder a new chat can start from.
            </p>
            <p data-go-pack-detail="" className="text-small text-fg-faint">
              In: {now.plan.top.join(", ")}. Left out: {now.plan.leftOut.join("; ")}.
            </p>
          </>
        ) : null}
        {now.is === "failed" ? <p data-go-pack-says="" role="alert" className="text-plain text-down">{now.says}</p> : null}
        {done ? (
          <>
            <p data-go-pack-says="" role="status" className="text-plain text-fg">
              Packed: {done.files.toLocaleString("en-GB")} files, {sizeWords(done.zipBytes)} zipped.
            </p>
            <p data-go-pack-detail="" className="text-small text-fg-faint">
              It is at {done.folder} in your project folder, with START-HERE.md on top.{note ? ` ${note}` : ""}
            </p>
          </>
        ) : null}
      </div>
      {done ? (
        <div className="flex items-center gap-2">
          <Button data-go-pack-open="" size="sm" variant="outline" onClick={() => void open(done.name)}><FolderOpen /> Open folder</Button>
          <Button data-go-pack-download="" size="sm" variant="outline" onClick={() => void save(done.name)}><Download /> Download</Button>
        </div>
      ) : null}
    </section>
  );
}
