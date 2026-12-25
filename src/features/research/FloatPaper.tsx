"use client";
import * as React from "react";
import { openPage, WorkspacePageContext } from "@/core/shell/workspacePages";
import {
  clearFloatFocus,
  closeAllFloatTabs,
  closeFloatTab,
  normalizeFloatPath,
  openFloatPaper,
  pickFloatTab,
  setFloatMinimized,
  setFloatTabTitle,
  useFloat,
  type Dock,
  type FloatTab,
} from "./float";
import { useResearchList } from "./live";
import { ReportPage, type ReportFocus } from "./ReportPage";
import { Styles } from "./parts";

const DOCKS: { id: Dock; name: string }[] = [
  { id: "left", name: "Left" },
  { id: "free", name: "Free" },
  { id: "right", name: "Right" },
];

function humanizeSlug(path: string): string {
  const seg = path.split("/").filter(Boolean).pop() ?? "report";
  const words = seg.replace(/\.json$/i, "").replace(/[-_]+/g, " ").trim();
  if (!words) return "Report";
  return words.replace(/\b\w/g, (c) => c.toUpperCase());
}

function tabLabel(tab: FloatTab): string {
  return tab.title?.trim() || humanizeSlug(tab.path);
}

function LibraryDropdown({
  openPaths,
  onPick,
  onClose,
}: {
  openPaths: ReadonlySet<string>;
  onPick: (path: string, title: string) => void;
  onClose: () => void;
}) {
  const rows = useResearchList();
  return (
    <div
      data-float-library=""
      role="menu"
      aria-label="Research library"
      onWheel={(e) => e.stopPropagation()}
      style={{
        position: "absolute",
        right: 0,
        top: "calc(100% + 6px)",
        zIndex: 60,
        width: 290,
        maxHeight: 320,
        overflowY: "auto",
        padding: 6,
        borderRadius: 10,
        border: "1px solid var(--border-strong, rgba(255,255,255,0.18))",
        background: "oklch(0.14 0.02 var(--void-h, 270) / 0.96)",
        backdropFilter: "blur(14px)",
        boxShadow: "0 16px 40px rgba(0,0,0,0.6)",
        display: "grid",
        gap: 3,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "3px 6px 5px", borderBottom: "1px solid var(--border)" }}>
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".06em", textTransform: "uppercase", color: "var(--fg-muted)" }}>
          Library ({rows.length})
        </span>
        <button type="button" className="rs-btn" onClick={onClose} style={{ padding: "1px 6px", fontSize: 11 }}>
          Esc
        </button>
      </div>
      {rows.length === 0 ? (
        <div style={{ padding: "10px 8px", fontSize: 12, color: "var(--fg-muted)" }}>No reports available yet.</div>
      ) : (
        rows.map((r) => {
          const target = `/research/${r.id}`;
          const isOpen = openPaths.has(target);
          return (
            <button
              key={r.id}
              type="button"
              role="menuitem"
              data-float-library-item={r.id}
              onClick={() => onPick(target, r.title)}
              style={{
                all: "unset",
                cursor: "pointer",
                display: "flex",
                alignItems: "flex-start",
                gap: 8,
                padding: "7px 8px",
                borderRadius: 7,
                background: isOpen ? "var(--accent-soft, rgba(139, 92, 246, 0.16))" : "transparent",
                border: isOpen ? "1px solid oklch(0.75 0.14 var(--accent-h, 280) / 0.35)" : "1px solid transparent",
              }}
              onMouseEnter={(e) => {
                if (!isOpen) e.currentTarget.style.background = "rgba(255,255,255,0.06)";
              }}
              onMouseLeave={(e) => {
                if (!isOpen) e.currentTarget.style.background = "transparent";
              }}
            >
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 12.5, fontWeight: 600, color: "var(--fg)", lineHeight: 1.3 }}>
                  {r.title}
                </span>
                <span style={{ display: "block", fontSize: 11, color: "var(--fg-muted)", marginTop: 2 }}>
                  {r.kind === "timeline" ? "Timeline" : "Report"} · {r.status === "done" ? "done" : "working"}
                  {r.by?.code ? ` · ${r.by.code}` : ""}
                </span>
              </span>
              {isOpen && (
                <span aria-label="Open" style={{ fontSize: 12, color: "var(--accent)", fontWeight: 700, flex: "none" }}>
                  ✓
                </span>
              )}
            </button>
          );
        })
      )}
    </div>
  );
}

export function FloatPaper({ path, inShell = false }: { path: string; inShell?: boolean }) {
  const { tabs, minimized, x, y, w, h, dock } = useFloat();
  const box = React.useRef<HTMLElement>(null);
  const menuWrap = React.useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = React.useState(false);

  const normPath = normalizeFloatPath(path);
  const id = normPath.split("/").filter(Boolean).pop() ?? "sample-bicycle-report";

  const effectiveTabs = React.useMemo<FloatTab[]>(() => {
    return tabs.some((t) => t.path === normPath) ? tabs : [...tabs, { path: normPath }];
  }, [tabs, normPath]);

  const activeTab = effectiveTabs.find((t) => t.path === normPath);
  const openPaths = React.useMemo(() => new Set(effectiveTabs.map((t) => t.path)), [effectiveTabs]);

  /* ♊ NEONFIX: the drag's window listeners are taken off on pointerup, on pointercancel and when the paper closes
     mid-drag (`dragOff`); a paper with no positioned parent (hidden, or not laid out yet) is not dragged unless fixed in shell. */
  const dragOff = React.useRef<(() => void) | null>(null);
  React.useEffect(() => () => dragOff.current?.(), []);

  React.useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const onDown = (e: PointerEvent) => {
      const target = e.target;
      if (target instanceof Node && menuWrap.current?.contains(target)) return;
      setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [menuOpen]);

  React.useEffect(() => {
    if (minimized) setMenuOpen(false);
  }, [minimized]);

  const handleClearFocus = React.useCallback(() => {
    clearFloatFocus(normPath);
  }, [normPath]);

  const handleTitle = React.useCallback(
    (title: string) => {
      setFloatTabTitle(normPath, title);
    },
    [normPath],
  );

  const focus = React.useMemo<ReportFocus | undefined>(() => {
    if (!activeTab?.focusSection && !activeTab?.focusTerm && !activeTab?.focusSource) return undefined;
    return {
      section: activeTab.focusSection,
      term: activeTab.focusTerm,
      source: activeTab.focusSource,
      onClear: handleClearFocus,
    };
  }, [activeTab?.focusSection, activeTab?.focusTerm, activeTab?.focusSource, handleClearFocus]);

  const drag = (e: React.PointerEvent) => {
    if ((e.target as Element).closest("button")) return;
    const el = box.current;
    if (!el) return;
    const room = el.offsetParent instanceof HTMLElement ? el.offsetParent : null;
    if (!room && !inShell) return;
    dragOff.current?.();
    const rect = el.getBoundingClientRect();
    const startX = room ? el.offsetLeft : rect.left;
    const startY = room ? el.offsetTop : rect.top;
    const from = { px: e.clientX, py: e.clientY, x: startX, y: startY, w: el.offsetWidth, h: el.offsetHeight };
    const move = (m: PointerEvent) => {
      const boundW = room ? room.clientWidth : window.innerWidth;
      const boundH = room ? room.clientHeight : window.innerHeight;
      useFloat.setState({
        dock: "free",
        w: from.w,
        h: Math.min(from.h, 640),
        x: Math.max(0, Math.min(Math.max(0, boundW - 80), from.x + m.clientX - from.px)),
        y: Math.max(0, Math.min(Math.max(0, boundH - 40), from.y + m.clientY - from.py)),
      });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      dragOff.current = null;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    dragOff.current = up;
  };

  /* The corner is the browser's own resize grip; what it left is kept. */
  const keepSize = () => {
    const el = box.current;
    if (el && dock === "free" && (el.offsetWidth !== w || el.offsetHeight !== h)) {
      useFloat.setState({ w: el.offsetWidth, h: el.offsetHeight });
    }
  };

  if (minimized) {
    const tabCount = effectiveTabs.length;
    const shortName = activeTab ? tabLabel(activeTab) : humanizeSlug(normPath);
    return (
      <div
        data-float-pill=""
        role="region"
        aria-label="Minimized research tabs"
        onWheel={(e) => e.stopPropagation()}
        style={{
          position: inShell ? "fixed" : "absolute",
          right: 16,
          bottom: "calc(var(--console-h, 0px) + 16px)",
          zIndex: 49,
          display: "flex",
          alignItems: "center",
          gap: 6,
          padding: "6px 8px 6px 12px",
          maxWidth: "min(390px, calc(100vw - 32px))",
          borderRadius: 999,
          border: "1px solid var(--border-strong, rgba(255,255,255,0.2))",
          background: "oklch(0.14 0.02 var(--void-h, 270) / 0.92)",
          backdropFilter: "blur(14px)",
          boxShadow: "0 12px 36px rgba(0,0,0,0.58), 0 0 0 1px rgba(255,255,255,0.04) inset",
          color: "var(--fg, #f4f3ff)",
        }}
      >
        <Styles />
        <button
          type="button"
          data-float-restore=""
          onClick={() => setFloatMinimized(false)}
          title="Restore floating research tabs"
          style={{
            all: "unset",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: 8,
            minWidth: 0,
            fontSize: 12.5,
            fontWeight: 600,
            color: "var(--fg, #f4f3ff)",
          }}
        >
          <span style={{ whiteSpace: "nowrap" }}>
            📚 Research ({tabCount} {tabCount === 1 ? "tab" : "tabs"})
          </span>
          <span aria-hidden style={{ color: "var(--fg-faint)", fontWeight: 400 }}>
            ·
          </span>
          <span
            style={{
              minWidth: 0,
              maxWidth: 160,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              color: "var(--accent, #a78bfa)",
              fontWeight: 500,
            }}
          >
            {shortName}
          </span>
        </button>
        <button
          type="button"
          className="rs-btn"
          data-float-close=""
          aria-label="Close all research tabs"
          onClick={() => closeAllFloatTabs()}
          style={{ borderRadius: 999, padding: "2px 7px", fontSize: 13, lineHeight: 1.1, flex: "none" }}
        >
          ×
        </button>
      </div>
    );
  }

  const place: React.CSSProperties = inShell
    ? dock === "free"
      ? {
          left: x,
          top: y,
          width: w,
          height: h,
          maxWidth: "calc(100vw - 16px)",
          maxHeight: "calc(100dvh - var(--console-h, 0px) - 16px)",
          resize: "both",
        }
      : {
          [dock]: 10,
          top: 52,
          bottom: "calc(var(--console-h, 0px) + 10px)",
          width: "min(560px, 46vw)",
        }
    : dock === "free"
      ? {
          left: x,
          top: y,
          width: w,
          height: h,
          maxWidth: "100%",
          maxHeight: "calc(100% - var(--console-h, 0px))",
          resize: "both",
        }
      : {
          [dock]: 8,
          top: 44,
          bottom: "calc(var(--console-h, 0px) + 8px)",
          width: "min(520px, 48%)",
        };

  return (
    <section
      ref={box}
      data-float-paper={id}
      data-dock={dock}
      aria-label="Floating report"
      onPointerUp={keepSize}
      className="rs-page rs-float"
      style={{ position: inShell ? "fixed" : "absolute", zIndex: 49, backdropFilter: "blur(14px)", ...place }}
    >
      <Styles />
      <div
        data-float-head=""
        onPointerDown={drag}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          padding: "6px 8px",
          cursor: "move",
          touchAction: "none",
          borderBottom: "1px solid var(--border)",
          flex: "none",
        }}
      >
        <span style={{ fontSize: 12, color: "var(--fg-muted)", flex: 1, whiteSpace: "nowrap" }}>⠿ Research</span>
        {DOCKS.map((d) => (
          <button
            key={d.id}
            type="button"
            className="rs-btn"
            data-dock-to={d.id}
            aria-pressed={dock === d.id}
            onClick={() => useFloat.setState({ dock: d.id })}
          >
            {d.name}
          </button>
        ))}
        <button
          type="button"
          className="rs-btn"
          data-float-minimize=""
          aria-label="Minimize research tabs"
          title="Minimize to pill"
          onClick={() => setFloatMinimized(true)}
        >
          —
        </button>
        <button
          type="button"
          className="rs-btn"
          data-float-tab=""
          onClick={() => {
            closeFloatTab(normPath);
            openPage(normPath);
          }}
        >
          Open as tab
        </button>
        <button
          type="button"
          className="rs-btn"
          data-float-close=""
          aria-label="Close all research tabs"
          title="Close all tabs"
          onClick={() => closeAllFloatTabs()}
        >
          ×
        </button>
      </div>

      <div
        onWheel={(e) => e.stopPropagation()}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          padding: "5px 8px",
          borderBottom: "1px solid var(--border)",
          background: "oklch(0.11 0.02 var(--void-h, 270) / 0.65)",
          flex: "none",
          position: "relative",
        }}
      >
        <div
          data-float-tabs=""
          role="tablist"
          aria-label="Open research tabs"
          className="rs-noscroll"
          style={{ display: "flex", alignItems: "center", gap: 4, flex: 1, minWidth: 0, overflowX: "auto" }}
        >
          {effectiveTabs.map((tab) => {
            const isActive = tab.path === normPath;
            const label = tabLabel(tab);
            const hasFocusDot = Boolean(tab.focusSection || tab.focusTerm || tab.focusSource);
            return (
              <div
                key={tab.path}
                role="tab"
                aria-selected={isActive}
                data-float-tab-item={tab.path}
                onClick={() => pickFloatTab(tab.path)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    pickFloatTab(tab.path);
                  }
                }}
                tabIndex={0}
                title={label}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "3px 5px 3px 9px",
                  borderRadius: 999,
                  border: isActive ? "1px solid var(--accent)" : "1px solid var(--border)",
                  background: isActive ? "var(--accent-soft, rgba(139, 92, 246, 0.2))" : "rgba(255,255,255,0.03)",
                  color: isActive ? "var(--fg)" : "var(--fg-muted)",
                  fontSize: 11.5,
                  fontWeight: isActive ? 600 : 400,
                  cursor: "pointer",
                  flex: "none",
                  maxWidth: 180,
                }}
              >
                {hasFocusDot && (
                  <span
                    aria-hidden
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 999,
                      background: "oklch(0.82 0.14 85)",
                      flex: "none",
                    }}
                  />
                )}
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 138 }}>
                  {label}
                </span>
                <button
                  type="button"
                  data-float-tab-close={tab.path}
                  aria-label={`Close ${label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    closeFloatTab(tab.path);
                  }}
                  style={{
                    all: "unset",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 16,
                    height: 16,
                    borderRadius: 999,
                    fontSize: 12,
                    lineHeight: 1,
                    color: isActive ? "var(--fg)" : "var(--fg-faint)",
                    flex: "none",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "rgba(255,255,255,0.14)";
                    e.currentTarget.style.color = "var(--fg)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "transparent";
                    e.currentTarget.style.color = isActive ? "var(--fg)" : "var(--fg-faint)";
                  }}
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>

        <div ref={menuWrap} style={{ position: "relative", flex: "none" }}>
          <button
            type="button"
            className="rs-btn"
            data-float-add=""
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            onClick={() => setMenuOpen((open) => !open)}
            style={{ whiteSpace: "nowrap", padding: "3px 9px", fontSize: 11.5 }}
          >
            + Library
          </button>
          {menuOpen && (
            <LibraryDropdown
              openPaths={openPaths}
              onPick={(target, title) => {
                openFloatPaper(target, { title });
                setMenuOpen(false);
              }}
              onClose={() => setMenuOpen(false)}
            />
          )}
        </div>
      </div>

      <div onWheel={(e) => e.stopPropagation()} style={{ flex: 1, minHeight: 0, overflow: "auto" }}>
        <WorkspacePageContext.Provider value={null}>
          <ReportPage key={normPath} path={normPath} params={{ id }} focus={focus} onTitle={handleTitle} />
        </WorkspacePageContext.Provider>
      </div>
    </section>
  );
}
