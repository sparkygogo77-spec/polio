"use client";
import * as React from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  ImagePlus,
  Lock,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import type { SystemMountProps } from "../types";
import {
  isLocalHostOrigin,
  readVisitorQueue,
  nanoInputError,
  composeNanoPrompt,
  createPendingRequest,
  evaluateNanoGate,
  NANO_MODES,
  type NanoMode,
  type PendingVisitorRequest,
} from "./gate";

const HELPER_ORIGIN = "http://127.0.0.1:47821";
const POLICY_KEY = "polio.nano.gate.v1";

type Pic = { key: string; mime: string; data?: string; path?: string; src: string };
type NanoRun = {
  id: string;
  at: string;
  prompt: string;
  state: "waiting" | "working" | "done" | "failed";
  step?: string;
  pictures: string[];
  text?: string;
  error?: string;
  chatUrl?: string;
};
type HeldItem = {
  id: string;
  title: string;
  from: string;
  prompt: string;
  rev: string;
  road: string;
  attached: { name: string }[];
  fresh: boolean;
  chatUrl?: string;
  stop?: string;
  lastError?: string;
};
type HelperStatus = {
  ok: boolean;
  open: boolean;
  signedIn: boolean | null;
  browser: boolean;
  background: boolean;
  hidden: boolean;
  now: NanoRun | null;
  waiting: NanoRun[];
  runs: NanoRun[];
  held?: HeldItem[];
};

const picUrl = (p: string) => `${HELPER_ORIGIN}/ext/nano/pic?p=${encodeURIComponent(p)}`;

async function requestHelper(
  lifetime: AbortSignal,
  path: string,
  body?: unknown,
  waitMs = 20_000,
): Promise<Record<string, unknown> & { ok?: boolean; error?: string }> {
  if (lifetime.aborted || !isLocalHostOrigin(window.location.hostname)) return { ok: false, error: "Local Helper only" };
  const stop = new AbortController();
  const signal = AbortSignal.any([lifetime, stop.signal]);
  const timer = window.setTimeout(() => stop.abort(), waitMs);
  try {
    const r = await fetch(
      `${HELPER_ORIGIN}/ext/nano${path}`,
      body
        ? {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
            cache: "no-store",
            signal,
          }
        : { cache: "no-store", signal },
    );
    const j = await r.json().catch(() => null);
    if (!j) return { ok: false, error: `Polio Helper answered HTTP ${r.status}` };
    return j as Record<string, unknown> & { ok?: boolean; error?: string };
  } catch {
    return { ok: false, error: stop.signal.aborted ? "Helper timed out" : "Local Polio Helper (127.0.0.1:47821) is not reachable" };
  } finally {
    window.clearTimeout(timer);
  }
}

const readImageFile = (f: File) =>
  new Promise<Pic | null>((resolve) => {
    if (!/^image\/(png|jpe?g|webp|gif)$/.test(f.type) || f.size > 15 << 20) return resolve(null);
    const r = new FileReader();
    r.onload = () => {
      const u = String(r.result);
      resolve({ key: `${f.name}-${f.size}-${Math.random()}`, mime: f.type, data: u.slice(u.indexOf(",") + 1), src: u });
    };
    r.onerror = () => resolve(null);
    r.readAsDataURL(f);
  });

export function NanoBananaSystem(_props: SystemMountProps) {
  const lifetime = React.useRef<AbortController | null>(null);
  React.useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => controller.abort();
  }, []);
  const callHelper = React.useCallback((path: string, body?: unknown, waitMs?: number) =>
    requestHelper(lifetime.current!.signal, path, body, waitMs), []);
  const hostname = typeof window === "undefined" ? "" : window.location.hostname;
  const [requireConfirm, setRequireConfirm] = React.useState(true);
  const [allowPublicQueue, setAllowPublicQueue] = React.useState(false);

  const [status, setStatus] = React.useState<HelperStatus | null>(null);
  const [said, setSaid] = React.useState("");
  const [mode, setMode] = React.useState<NanoMode>("words");
  const [prompt, setPrompt] = React.useState("");
  const [freshChat, setFreshChat] = React.useState(true);
  const [chatUrl, setChatUrl] = React.useState("");
  const [pics, setPics] = React.useState<Pic[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [visitorQueue, setVisitorQueue] = React.useState<PendingVisitorRequest[]>([]);
  const fileRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(POLICY_KEY) ?? "{}") as {
        requireConfirm?: boolean;
        allowPublicQueue?: boolean;
        visitorQueue?: PendingVisitorRequest[];
      };
      if (typeof saved.requireConfirm === "boolean") setRequireConfirm(saved.requireConfirm);
      if (typeof saved.allowPublicQueue === "boolean") setAllowPublicQueue(saved.allowPublicQueue);
      setVisitorQueue(readVisitorQueue(saved.visitorQueue));
    } catch {
      /* ignore */
    }
  }, []);

  React.useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== POLICY_KEY && event.key !== null) return;
      try {
        const saved = JSON.parse(event.newValue ?? "{}");
        setRequireConfirm(saved?.requireConfirm !== false);
        setAllowPublicQueue(saved?.allowPublicQueue === true);
        setVisitorQueue(readVisitorQueue(saved?.visitorQueue));
      } catch {
        setRequireConfirm(true);
        setAllowPublicQueue(false);
        setVisitorQueue([]);
      }
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const savePolicy = React.useCallback(
    (next: { requireConfirm?: boolean; allowPublicQueue?: boolean; visitorQueue?: PendingVisitorRequest[] }) => {
      const rc = next.requireConfirm ?? requireConfirm;
      const apq = next.allowPublicQueue ?? allowPublicQueue;
      const vq = next.visitorQueue ?? visitorQueue;
      try {
        localStorage.setItem(POLICY_KEY, JSON.stringify({ requireConfirm: rc, allowPublicQueue: apq, visitorQueue: vq }));
      } catch {
        /* ignore */
      }
    },
    [requireConfirm, allowPublicQueue, visitorQueue],
  );

  const gate = evaluateNanoGate({ hostname, requireOwnerConfirm: requireConfirm, allowPublicQueue });

  const syncId = React.useRef(0);
  const refresh = React.useCallback(async () => {
    if (!gate.isLocal) return;
    const id = ++syncId.current;
    const j = await callHelper("");
    if (id !== syncId.current || lifetime.current?.signal.aborted) return;
    if (j.ok && Array.isArray(j.runs) && Array.isArray(j.waiting)) setStatus(j as unknown as HelperStatus);
    else setStatus(null);
  }, [gate.isLocal, callHelper]);

  React.useEffect(() => {
    if (!gate.isLocal) return;
    let active = true;
    let id: number | undefined;
    const poll = async () => {
      await refresh();
      if (active) id = window.setTimeout(poll, 3000);
    };
    void poll();
    return () => {
      active = false;
      window.clearTimeout(id);
    };
  }, [gate.isLocal, refresh]);

  const addFiles = async (files: FileList | File[] | null) => {
    if (!files) return;
    const loaded = (await Promise.all([...files].slice(0, 10 - pics.length).map(readImageFile))).filter((p): p is Pic => !!p);
    setPics((prev) => [...prev, ...loaded].slice(0, 10));
  };

  const finalPrompt = composeNanoPrompt(mode, prompt, pics.length);
  const inputError = nanoInputError(finalPrompt, pics);
  const canSubmit = !inputError;
  React.useEffect(() => setConfirmOpen(false), [mode, prompt, pics, freshChat, chatUrl, requireConfirm]);

  const dispatchToGemini = async () => {
    if (busy || !canSubmit) return;
    if (!gate.isLocal) {
      setSaid("Blocked: direct dispatch to J's Gemini plan is strictly local-only.");
      return;
    }
    setBusy(true);
    setConfirmOpen(false);
    setSaid("Sending to Nano Banana 3 through your local Polio Helper…");
    try {
      const j = await callHelper(
        "/make",
        {
          prompt: finalPrompt,
          fresh: freshChat && !chatUrl,
          ...(chatUrl ? { chatUrl } : {}),
          pictures: pics.map((p) => (p.path ? { path: p.path } : { mime: p.mime, data: p.data })),
        },
        120_000,
      );
      if (!j.ok) {
        setSaid(`Not sent: ${j.error || "Unknown Helper error"}`);
        return;
      }
      setSaid("Confirmed & sent on your Gemini subscription. Watch live progress below.");
      setPrompt((current) => current === prompt ? "" : current);
      setPics((current) => current.filter(p => !pics.includes(p)));
      void refresh();
    } finally {
      setBusy(false);
    }
  };

  const onPrimaryPress = () => {
    if (!canSubmit || busy) return;
    if (gate.action === "blocked-public") {
      setSaid(gate.reason);
      return;
    }
    if (gate.action === "queue-for-owner") {
      if (pics.length) return setSaid("Browser drafts support text only. Remove the images first.");
      const req = createPendingRequest({ mode, prompt: finalPrompt, imageCount: pics.length });
      const next = [req, ...visitorQueue].slice(0, 20);
      setVisitorQueue(next);
      savePolicy({ visitorQueue: next });
      setPrompt("");
      setSaid("Draft held in this browser only. Copy the text to share it with the owner.");
      return;
    }
    if (gate.requiresConfirmationModal) {
      setConfirmOpen(true);
    } else {
      void dispatchToGemini();
    }
  };

  const handleHeldDecision = async (h: HeldItem, door: "/send" | "/no") => {
    setBusy(true);
    const j = await callHelper(door, { id: h.id, rev: h.rev });
    setBusy(false);
    setSaid(j.ok ? String(j.says ?? (door === "/send" ? "Approved & sent." : "Dismissed.")) : `Failed: ${j.error}`);
    void refresh();
  };

  const runs = [...(status?.now ? [status.now] : []), ...(status?.waiting ?? []), ...(status?.runs ?? [])];
  const held = Array.isArray(status?.held) ? status.held.filter(h => h?.road === "nano" && Array.isArray(h.attached)) : [];

  return (
    <div
      data-nano-banana-system=""
      className="mx-auto flex max-w-6xl flex-col gap-4 p-4"
      onPaste={(e) => {
        const files = [...e.clipboardData.files];
        if (files.length) {
          e.preventDefault();
          void addFiles(files);
        }
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void addFiles(e.dataTransfer.files);
      }}
    >
      {/* Top Safety & Owner Confirmation Gate Banner */}
      <section className="rounded-2xl border border-amber-400/40 bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/25 p-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-400/15 px-2.5 py-0.5 text-xs font-bold text-amber-200">
                <Sparkles className="size-3.5" />
                Nano Banana 3 · J&apos;s Gemini Plan
              </span>
              <span
                data-nano-origin-badge={gate.isLocal ? "local" : "public"}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  gate.isLocal
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-rose-500/20 text-rose-300"
                }`}
              >
                {gate.isLocal ? <ShieldCheck className="size-3.5" /> : <Lock className="size-3.5" />}
                {gate.isLocal ? `Local Host (${hostname})` : `Public Site (${hostname}) — Direct Send Locked`}
              </span>
            </div>
            <p className="text-xs text-slate-300">{gate.reason}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {gate.isLocal && (
              <>
                <button
                  type="button"
                  onClick={() => void callHelper("/open", { show: true }, 60_000).then(() => void refresh())}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-medium text-slate-200 hover:bg-slate-800"
                >
                  <Eye className="size-3.5 text-amber-300" />
                  {status?.open ? "Show Gemini Window" : "Open Gemini Window"}
                </button>
                {status?.open && !status.hidden && (
                  <button
                    type="button"
                    onClick={() => void callHelper("/window", { hide: true }).then(() => void refresh())}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-medium text-slate-200 hover:bg-slate-800"
                  >
                    <EyeOff className="size-3.5" />
                    Run Minimized
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void refresh()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-300 hover:bg-slate-800"
                >
                  <RefreshCw className="size-3.5" />
                  Sync
                </button>
              </>
            )}
          </div>
        </div>

        {/* Owner Gate Switches */}
        <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-slate-800/80 pt-3 text-xs">
          <label className="flex cursor-pointer items-center gap-2 text-slate-200">
            <input
              type="checkbox"
              data-nano-confirm-toggle=""
              disabled={!gate.isLocal}
              checked={requireConfirm}
              onChange={(e) => {
                setRequireConfirm(e.target.checked);
                savePolicy({ requireConfirm: e.target.checked });
              }}
              className="accent-amber-400"
            />
            <span>
              <strong>Require my confirmation</strong> before sending any prompt on my Gemini plan (Recommended)
            </span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-slate-300">
            <input
              type="checkbox"
              checked={!allowPublicQueue}
              onChange={(e) => {
                const allow = !e.target.checked;
                setAllowPublicQueue(allow);
                savePolicy({ allowPublicQueue: allow });
              }}
              className="accent-emerald-400"
            />
            <span>Disable browser-only prompt drafts</span>
          </label>
          <span className="ml-auto font-mono text-[11px] text-slate-400">
            Helper:{" "}
            <strong className={status?.ok ? "text-emerald-300" : "text-amber-300"}>
              {!gate.isLocal
                ? "Not exposed publicly"
                : !status
                  ? "Offline (start Polio Helper)"
                  : status.signedIn
                    ? status.hidden
                      ? "Ready (background)"
                      : "Ready (signed in)"
                    : status.open
                      ? "Waiting for Google sign-in"
                      : "Helper online · window closed"}
            </strong>
          </span>
        </div>
      </section>

      {said && (
        <div role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
          {said}
        </div>
      )}

      {/* Owner Confirmation Queue (Polio Helper Held Prompts + Any Visitor Requests) */}
      {(held.length > 0 || visitorQueue.some((v) => v.status === "pending-owner-confirm")) && (
        <section className="space-y-2 rounded-xl border border-amber-400/50 bg-amber-500/5 p-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
            <ShieldAlert className="size-4" />
            Pending prompts in this browser ({held.length + visitorQueue.filter((v) => v.status === "pending-owner-confirm").length})
          </div>
          {held.map((h) => (
            <div key={h.id} className="flex flex-col gap-2 rounded-lg border border-slate-800 bg-slate-950/90 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-white">{h.title}</span>
                <span className="font-mono text-[10px] text-slate-400">from {h.from}</span>
              </div>
              <p className="max-h-48 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-slate-300">{h.prompt}</p>
              <p>{h.chatUrl || (h.fresh ? "New chat" : "Current chat")} · {h.attached.length} attachments · {h.attached.map(f => f.name).join(", ")}</p>
              {h.stop && <p>{h.stop}</p>}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleHeldDecision(h, "/no")}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2.5 py-1 text-slate-300 hover:bg-slate-800"
                >
                  <XCircle className="size-3.5" />
                  Reject
                </button>
                <button
                  type="button"
                  disabled={busy || !!h.stop}
                  onClick={() => void handleHeldDecision(h, "/send")}
                  className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-3 py-1 font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-40"
                >
                  <CheckCircle2 className="size-3.5" />
                  Confirm &amp; Send
                </button>
              </div>
            </div>
          ))}
          {visitorQueue
            .filter((v) => v.status === "pending-owner-confirm")
            .map((req) => (
              <div key={req.id} className="flex flex-col gap-2 rounded-lg border border-slate-800 bg-slate-950/90 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sky-200">{req.requesterLabel} · {req.mode}</span>
                  <span className="font-mono text-[10px] text-slate-400">{req.imageCount} images</span>
                </div>
                <p className="font-mono text-[11px] text-slate-300">{req.prompt}</p>
                <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const next = visitorQueue.filter((x) => x.id !== req.id);
                        setVisitorQueue(next);
                        savePolicy({ visitorQueue: next });
                      }}
                      className="rounded-md border border-slate-700 px-2.5 py-1 text-slate-300 hover:bg-slate-800"
                    >
                      Delete draft
                    </button>
                    <button
                      type="button"
                      disabled={busy || !!prompt || pics.length > 0}
                      onClick={() => {
                        setPrompt(req.prompt);
                        setMode("words");
                        setChatUrl("");
                        setFreshChat(true);
                        setConfirmOpen(false);
                      }}
                      className="rounded-md bg-amber-400 px-3 py-1 font-bold text-slate-950 hover:bg-amber-300"
                    >
                      Load text for review
                    </button>
                </div>
              </div>
            ))}
        </section>
      )}

      {/* Main Prompt Workbench + Gallery */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/90 p-4 lg:col-span-6">
          <div className="flex flex-wrap items-center gap-1.5">
            {NANO_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                title={m.hint}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  mode === m.id
                    ? "border-amber-400 bg-amber-400/20 text-amber-100"
                    : "border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <textarea
            data-nano-system-prompt=""
            rows={5}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe what Nano Banana 3 should create or edit (you can also paste Ctrl+V or drop reference images here)…"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
          />

          {inputError && (prompt || pics.length > 0) && <p className="text-xs text-amber-300">{inputError}</p>}
          {/* Reference Image Tray */}
          {pics.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {pics.map((p) => (
                <div key={p.key} className="relative size-16 overflow-hidden rounded-lg border border-slate-700">
                  <img src={p.src} alt="Reference" className="size-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setPics((prev) => prev.filter((x) => x.key !== p.key))}
                    className="absolute right-0.5 top-0.5 rounded bg-black/80 p-0.5 text-white hover:bg-rose-600"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                multiple
                hidden
                onChange={(e) => {
                  void addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-medium text-slate-200 hover:bg-slate-800"
              >
                <ImagePlus className="size-3.5 text-sky-400" />
                Add Reference Pics ({pics.length}/10)
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-300">
                <input
                  type="checkbox"
                  checked={freshChat}
                  onChange={(e) => {
                    setFreshChat(e.target.checked);
                    if (e.target.checked) setChatUrl("");
                  }}
                  className="accent-amber-400"
                />
                New Gemini chat
              </label>
            </div>

            <button
              type="button"
              data-nano-primary-send=""
              disabled={!canSubmit || busy || gate.action === "blocked-public"}
              onClick={onPrimaryPress}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-40"
            >
              <Send className="size-3.5" />
              {gate.action === "blocked-public"
                ? "Locked (Local Only)"
                : gate.action === "queue-for-owner"
                  ? "Save browser draft"
                  : gate.requiresConfirmationModal
                    ? "Review & Confirm Send"
                    : "Send to Nano Banana 3"}
            </button>
          </div>

          {/* Explicit Owner Confirmation Receipt Modal (Inline Safe Drawer) */}
          {confirmOpen && (
            <div
              data-nano-confirm-receipt=""
              className="space-y-2.5 rounded-xl border-2 border-amber-400 bg-slate-950 p-3.5 text-xs shadow-lg"
            >
              <div className="flex items-center justify-between font-bold text-amber-300">
                <span>Confirm Run on J&apos;s Gemini Subscription</span>
                <span className="font-mono text-[10px] text-slate-400">
                  {mode} · {chatUrl || (freshChat ? "New Chat" : "Current Gemini chat")} · {pics.length} pic(s)
                </span>
              </div>
              <pre className="max-h-36 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-800 bg-slate-900 p-2.5 font-mono text-[11px] text-slate-200">
                {finalPrompt}
              </pre>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-nano-confirm-yes=""
                  disabled={busy || !canSubmit}
                  onClick={() => void dispatchToGemini()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3.5 py-1.5 font-bold text-slate-950 hover:bg-emerald-300"
                >
                  <CheckCircle2 className="size-3.5" />
                  Yes — Confirm &amp; Send
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Live Output & Local History */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/90 p-4 lg:col-span-6">
          <div className="flex items-center justify-between text-xs">
            <h3 className="font-bold text-white">Local Nano Banana 3 Runs</h3>
            <span className="font-mono text-[11px] text-slate-400">{runs.length} recorded</span>
          </div>
          {runs.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
              <p>No Nano Banana 3 runs loaded yet.</p>
              <p className="mt-1 text-[11px] text-slate-500">
                Runs execute inside your local Brave Gemini session via Polio Helper (`127.0.0.1:47821`) and save PNGs locally under `agents/ext/nano/pics/`.
              </p>
            </div>
          ) : (
            <div className="max-h-[460px] space-y-3 overflow-auto pr-1">
              {runs.slice(0, 12).map((r) => (
                <div key={r.id} className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/85 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        r.state === "done"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : r.state === "working"
                            ? "bg-amber-500/20 text-amber-300"
                            : r.state === "failed"
                              ? "bg-rose-500/20 text-rose-300"
                              : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {r.state}
                      {r.step ? ` · ${r.step}` : ""}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">{r.at?.slice(11, 19)}</span>
                  </div>
                  <p className="line-clamp-2 text-[11px] text-slate-300">{r.prompt}</p>
                  {r.error && <p className="text-[11px] text-rose-300">{r.error}</p>}
                  {r.pictures?.length > 0 && (
                    <div className="grid grid-cols-2 gap-2">
                      {r.pictures.map((p) => (
                        <div key={p} className="space-y-1">
                          <img src={picUrl(p)} alt="Nano Banana output" className="max-h-40 w-full rounded-lg border border-slate-800 object-cover" />
                          <button
                            type="button"
                            onClick={() => {
                              setPics((prev) => [...prev, { key: `${p}-${Date.now()}`, mime: "image/png", path: p, src: picUrl(p) }].slice(0, 10));
                              setFreshChat(!r.chatUrl);
                              setChatUrl(r.chatUrl ?? "");
                              setSaid(r.chatUrl ? "Loaded image for follow-up in the same chat." : "Original chat unavailable. Loaded image for a new chat.");
                            }}
                            className="w-full rounded bg-slate-800 py-1 text-[10px] font-semibold text-amber-200 hover:bg-slate-700"
                          >
                            {r.chatUrl ? "Edit This in Same Chat" : "Edit in New Chat"}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
