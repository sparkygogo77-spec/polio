"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Blocks,
  CheckCircle2,
  Cpu,
  ExternalLink,
  HardDrive,
  Layers,
  Power,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import type { RouteProps } from "@/core/types";
import { getSystemById, SYSTEMS_CATALOG } from "./registry";
import { SYSTEM_CATEGORIES, type SystemCategory, type SystemManifest, type SystemMountProps } from "./types";
import { sanitizeExternalUrl, useSystemsHost } from "./store";

/**
 * Thin Builder Systems Host & Displayer (`/systems` and `/systems/:id`).
 *
 * Builder acts strictly as a lightweight holder/displayer:
 *   - No simulator code is statically imported here.
 *   - When a system is opened, its chunk is fetched on demand via `manifest.load()`.
 *   - Unloading or leaving immediately unmounts the module so WebGL/Audio memory drops back to zero.
 *   - Optionally supports mounting an external micro-app URL inside a sandboxed host iframe.
 */
export function SystemsHostPage({ path, params }: RouteProps) {
  const router = useRouter();
  const aliasManifest = SYSTEMS_CATALOG.find((s) => s.routeAlias === path);
  const activeId = params.id ?? aliasManifest?.id;
  const hydrated = useSystemsHost(s => s.hydrated);
  const hydrate = useSystemsHost((s) => s.hydrate);
  const enabledIds = useSystemsHost((s) => s.enabledIds);
  const remoteUrls = useSystemsHost((s) => s.remoteUrls);
  const toggleEnabled = useSystemsHost((s) => s.toggleEnabled);
  const setEnabled = useSystemsHost((s) => s.setEnabled);
  const setRemoteUrl = useSystemsHost((s) => s.setRemoteUrl);

  const [category, setCategory] = React.useState<SystemCategory | "all">("all");
  const [showRemoteConfig, setShowRemoteConfig] = React.useState<string | null>(null);
  const [urlDraft, setUrlDraft] = React.useState("");

  React.useEffect(() => {
    hydrate();
  }, [hydrate]);

  const activeManifest = getSystemById(activeId);
  if (activeManifest && !hydrated) return null;
  if (activeId && activeManifest) {
    const isEnabled = enabledIds.includes(activeManifest.id);
    if (!isEnabled) {
      return (
        <div data-system-disabled={activeManifest.id} className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-8 text-center text-slate-200">
          <h2 className="text-lg font-bold text-white">{activeManifest.name} is unloaded</h2>
          <p className="max-w-md text-xs text-slate-400">
            This optional system is turned off on your shelf, so its code and WebGL/Audio engines were not loaded.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => router.push("/systems")}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              Back to Shelf
            </button>
            <button
              type="button"
              onClick={() => setEnabled(activeManifest.id, true)}
              className="rounded-lg px-3.5 py-1.5 text-xs font-bold text-slate-950"
              style={{ background: activeManifest.accent }}
            >
              Enable &amp; Load Module
            </button>
          </div>
        </div>
      );
    }
    return (
      <IsolatedSystemDisplayer
        key={activeManifest.id}
        manifest={activeManifest}
        remoteUrl={remoteUrls[activeManifest.id] || ""}
        onBack={() => router.push("/systems")}
        onUnload={() => {
          setEnabled(activeManifest.id, false);
          router.push("/systems");
        }}
      />
    );
  }

  const enabledSet = new Set(enabledIds);
  const visible = SYSTEMS_CATALOG.filter((s) => category === "all" || s.category === category);

  return (
    <div
      data-systems-host=""
      className="min-h-full bg-[#090c14] text-slate-100"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-6">
        {/* Header banner explaining thin host separation */}
        <header className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800/80 bg-gradient-to-br from-slate-900/95 via-slate-900/80 to-indigo-950/40 p-5 md:flex-row md:items-center">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-200">
              <Blocks className="size-3.5" />
              Separated Systems Host · Core Builder Stays Thin
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Modular Information Systems &amp; Simulators
            </h1>
            <p className="max-w-2xl text-sm text-slate-300">
              Core Builder only holds this lightweight shelf. Every simulator below lives in its own isolated module under{" "}
              <code className="rounded bg-slate-800/90 px-1.5 py-0.5 text-xs text-sky-300">src/systems/</code>, loads
              only when you open it, and can be unloaded or pointed at a separate external micro-app host anytime.
            </p>
          </div>
          <div className="grid shrink-0 grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-slate-400">
                <HardDrive className="size-3.5 text-emerald-400" />
                Core Builder Host
              </div>
              <div className="mt-1 font-mono text-base font-bold text-emerald-300">Lazy Only</div>
              <div className="text-[11px] text-slate-500">Metadata shelf · 0 eager system imports</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-slate-400">
                <Layers className="size-3.5 text-sky-400" />
                Enabled Shelf Modules
              </div>
              <div className="mt-1 font-mono text-base font-bold text-sky-300">
                {enabledIds.length} / {SYSTEMS_CATALOG.length}
              </div>
              <div className="text-[11px] text-slate-500">
                Downloaded on open · unmounted on exit
              </div>
            </div>
          </div>
        </header>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {SYSTEM_CATEGORIES.map((c) => {
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? "border-sky-400/60 bg-sky-500/20 text-sky-100"
                      : "border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="size-4 text-emerald-400" />
            Unopened systems consume zero WebGL contexts &amp; zero AudioContexts
          </div>
        </div>

        {/* Modular System Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((sys) => {
            const enabled = enabledSet.has(sys.id);
            const remoteUrl = remoteUrls[sys.id] || "";
            const editingRemote = showRemoteConfig === sys.id;
            return (
              <article
                key={sys.id}
                data-system-card={sys.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                  enabled
                    ? "border-slate-700/90 bg-slate-900/90 shadow-lg shadow-black/30"
                    : "border-slate-800/60 bg-slate-950/60 opacity-75"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block size-2.5 rounded-full"
                          style={{ background: sys.accent }}
                        />
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          {sys.category}
                        </span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                          lazy chunk
                        </span>
                      </div>
                      <h2 className="text-base font-bold text-white">{sys.name}</h2>
                    </div>
                    <button
                      type="button"
                      data-system-toggle={sys.id}
                      onClick={() => toggleEnabled(sys.id)}
                      title={enabled ? "Unload from your shelf" : "Enable on your shelf"}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                        enabled
                          ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                          : "border-slate-700 bg-slate-800/80 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Power className="size-3" />
                      {enabled ? "Enabled" : "Off"}
                    </button>
                  </div>

                  <p className="text-xs font-medium text-slate-200">{sys.tagline}</p>
                  <p className="text-xs leading-relaxed text-slate-400">{sys.description}</p>

                  <div className="flex flex-wrap gap-1.5">
                    {sys.runtimeTech.map((t) => (
                      <span
                        key={t}
                        className="rounded-md border border-slate-800 bg-slate-950/80 px-2 py-0.5 text-[10px] font-medium text-slate-300"
                      >
                        {t}
                      </span>
                    ))}
                  </div>

                  {sys.safetyNote && (
                    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                      {sys.safetyNote}
                    </div>
                  )}

                  {remoteUrl && (
                    <div className="flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 text-[11px] text-sky-200">
                      <ExternalLink className="size-3 shrink-0" />
                      <span className="truncate">External Host: {remoteUrl}</span>
                    </div>
                  )}

                  {editingRemote && (
                    <div className="space-y-1.5 rounded-lg border border-slate-700 bg-slate-950 p-2.5">
                      <label className="block text-[11px] font-medium text-slate-300">
                        Optional local micro-app URL (loopback `127.0.0.1` / `localhost` only; leave blank for local lazy bundle)
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="url"
                          value={urlDraft}
                          onChange={(e) => setUrlDraft(e.target.value)}
                          placeholder="http://127.0.0.1:4100/..."
                          className="min-w-0 flex-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white focus:border-sky-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={!!urlDraft.trim() && !sanitizeExternalUrl(urlDraft)}
                          onClick={() => {
                            setRemoteUrl(sys.id, urlDraft);
                            setShowRemoteConfig(null);
                          }}
                          className="rounded-md bg-sky-500/25 px-2.5 py-1 text-xs font-semibold text-sky-200 hover:bg-sky-500/35"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-slate-800/80 pt-3">
                  <button
                    type="button"
                    data-system-open={sys.id}
                    onClick={() => {
                      if (!enabled) setEnabled(sys.id, true);
                      router.push(`/systems/${sys.id}`);
                    }}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-950 transition hover:brightness-110"
                    style={{ background: sys.accent }}
                  >
                    <Sparkles className="size-3.5" />
                    Open in Displayer
                  </button>
                  <button
                    type="button"
                    title="Configure external host URL"
                    onClick={() => {
                      if (editingRemote) {
                        setShowRemoteConfig(null);
                      } else {
                        setUrlDraft(remoteUrl);
                        setShowRemoteConfig(sys.id);
                      }
                    }}
                    className="inline-flex items-center justify-center rounded-lg border border-slate-700/80 bg-slate-800/70 p-2 text-slate-300 hover:bg-slate-800 hover:text-white"
                  >
                    <SlidersHorizontal className="size-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function IsolatedSystemDisplayer({
  manifest,
  remoteUrl,
  onBack,
  onUnload,
}: {
  manifest: SystemManifest;
  remoteUrl: string;
  onBack: () => void;
  onUnload: () => void;
}) {
  const [LoadedComponent, setLoadedComponent] = React.useState<React.ComponentType<SystemMountProps> | null>(null);
  const [loadError, setLoadError] = React.useState<string>("");

  React.useEffect(() => {
    if (remoteUrl) return;
    let alive = true;
    setLoadedComponent(null);
    setLoadError("");
    manifest
      .load()
      .then((mod) => {
        if (alive) setLoadedComponent(() => mod.default);
      })
      .catch((err: unknown) => {
        if (alive) setLoadError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      alive = false;
    };
  }, [manifest, remoteUrl]);

  return (
    <div data-system-displayer={manifest.id} className="flex h-full min-h-[calc(100dvh-48px)] flex-col bg-[#080b12] text-slate-100">
      {/* Thin Host Top Bar */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/95 px-3 text-xs">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1 font-medium text-slate-200 hover:border-slate-700 hover:bg-slate-800"
          >
            <ArrowLeft className="size-3.5" />
            All Systems
          </button>
          <span className="inline-block size-2.5 shrink-0 rounded-full" style={{ background: manifest.accent }} />
          <span className="truncate font-semibold text-white">{manifest.name}</span>
          <span className="hidden items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300 sm:inline-flex">
            <CheckCircle2 className="size-3" />
            {remoteUrl ? "External Micro-App Frame" : "Isolated Lazy Module"}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden font-mono text-[11px] text-slate-400 md:inline">
            <Cpu className="mr-1 inline size-3" />
            Isolated chunk · unloads on exit
          </span>
          <button
            type="button"
            onClick={onUnload}
            className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20"
          >
            <Power className="size-3" />
            Unload
          </button>
        </div>
      </div>

      {/* Isolated System Viewport */}
      <div className="relative min-h-0 flex-1 overflow-auto">
        {remoteUrl ? (
          <iframe
            title={manifest.name}
            src={remoteUrl}
            sandbox="allow-scripts"
            className="h-full min-h-[calc(100dvh-96px)] w-full border-0 bg-black"
          />
        ) : loadError ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
            <p className="text-sm font-semibold text-rose-300">Could not load system module: {manifest.name}</p>
            <p className="max-w-lg font-mono text-xs text-slate-400">{loadError}</p>
            <button
              type="button"
              onClick={onBack}
              className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
            >
              Back to Systems Shelf
            </button>
          </div>
        ) : LoadedComponent ? (
          <LoadedComponent systemId={manifest.id} onExit={onBack} />
        ) : (
          <div className="flex h-64 items-center justify-center gap-2 text-xs text-slate-400">
            <span className="size-2 animate-ping rounded-full" style={{ background: manifest.accent }} />
            Loading isolated {manifest.shortName} module on demand…
          </div>
        )}
      </div>
    </div>
  );
}
