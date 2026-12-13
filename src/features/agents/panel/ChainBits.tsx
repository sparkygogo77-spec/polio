"use client";
import * as React from "react";
import { Box, Clapperboard, FileText, PanelsTopLeft, type LucideIcon } from "lucide-react";
import { CHANGE_KINDS, type Change } from "./chain.ts";
import { ChangeCard, docPress, useReachCard } from "./StepBits";
import type { StepChange } from "./stepChanges";

/** 🖥 CPANEL7: the line that hangs a step under the one it came of: an elbow at its own level, space for the levels above. */
export function ChainGuide({ depth }: { depth: number }) {
  if (!depth) return null;
  return (
    <span aria-hidden data-chain-guide={depth} className="flex shrink-0" style={{ alignSelf: "stretch" }}>
      {Array.from({ length: depth }, (_, i) => (
        <span key={i} className="relative shrink-0" style={{ width: 13 }}>
          {i === depth - 1 ? <span style={{ position: "absolute", left: 5, top: -2, width: 7, height: "calc(50% + 2px)", borderLeft: "1.5px solid rgba(190,170,255,.55)", borderBottom: "1.5px solid rgba(190,170,255,.55)", borderBottomLeftRadius: 5 }} /> : null}
        </span>
      ))}
    </span>
  );
}

/** Where a file opens: the repo's copy of it (a path with folders; a bare name has no place to open). */
export const fileHref = (p: string) => (/^[A-Za-z]:|^\//.test(p) || !p.includes("/") ? undefined : `https://github.com/sparkygogo77-spec/polio/blob/claude/template-ui-website-builder-11bfgl/${p.replace(/\\/g, "/")}`);

/** The words of a step with its file as a short link (the name only, the whole path on hover). */
export function FileWords({ words, file }: { words: string; file: { path: string; name: string } }) {
  const at = words.indexOf(file.path);
  if (at < 0) return <>{words}</>;
  const href = fileHref(file.path);
  const name = href
    ? <a data-one-file={file.path} href={href} target="_blank" rel="noreferrer" title={file.path} onClick={(e) => e.stopPropagation()} style={{ color: "#9fd8ff", textDecoration: "underline dotted", cursor: "pointer" }}>{file.name}</a>
    : <span data-one-file={file.path} title={file.path} style={{ color: "#9fd8ff" }}>{file.name}</span>;
  return <>{words.slice(0, at)}{name}{words.slice(at + file.path.length)}</>;
}

const ICON: Record<Change, { Icon: LucideIcon; ink: string; word: string }> = {
  document: { Icon: FileText, ink: "#4da6ff", word: "document" },
  model: { Icon: Box, ink: "#ff9f43", word: "model" },
  animation: { Icon: Clapperboard, ink: "#ff4fd8", word: "animation" },
  interface: { Icon: PanelsTopLeft, ink: "#3ef0a6", word: "interface" },
};

/** At the end of a chain: one small vivid icon per kind of thing it changed; hover says how many, and which. */
export function ChainEnds({ ends, events = [], chat }: { ends?: Record<Change, string[]>; events?: readonly StepChange[]; chat?: string | null }) {
  if (!ends) return null;
  return (
    <span data-chain-ends="" className="flex shrink-0 items-center" style={{ gap: 3 }}>
      {CHANGE_KINDS.filter((k) => ends[k].length).map((k) => {
        return <ChainEnd key={k} kind={k} paths={ends[k]} events={events} chat={chat} />;
      })}
    </span>
  );
}
const nameOf = (p: string) => p.replace(/\\/g, "/").split("/").pop() ?? p;
/** 📝 NOTEANSWER: one kind's key. Hover or press shows what was written in its files, newest first; the pane stays as it is. */
function ChainEnd({ kind, paths, events, chat }: { kind: Change; paths: string[]; events: readonly StepChange[]; chat?: string | null }) {
  const { Icon, ink, word } = ICON[kind], n = paths.length;
  const change = oneCard(paths, events.filter((e) => !chat || e.chat === chat));
  const { at, keys, card } = useReachCard(docPress(change));
  return (
    <>
      <span data-chain-end={kind} data-count={n} {...keys} aria-label={`${n} ${word}${n === 1 ? "" : "s"} changed: ${paths.map(nameOf).join(", ")}. Press to read`}
        style={{ color: ink, display: "inline-flex", alignItems: "center", gap: 1, padding: "2px 3px", margin: "-2px 0", borderRadius: 4, fontSize: 10, fontWeight: 800, cursor: "pointer" }}><Icon aria-hidden style={{ width: 12, height: 12 }} />{n > 1 ? n : null}</span>
      {at ? <ChangeCard change={change} at={at} reach={card} /> : null}
    </>
  );
}
/** The files of one key as one card: each file's newest written lines under its name (its path when nothing was kept). */
export function oneCard(paths: readonly string[], events: readonly StepChange[]): StepChange {
  const found = paths.map((p) => ({ p, e: [...events].reverse().find((e) => e.file && e.kind !== "run" && nameOf(e.file) === nameOf(p)) }));
  if (found.length === 1 && found[0]!.e) return found[0]!.e;
  const add = found.map(({ p, e }) => (e?.add ? `${nameOf(p)}\n${e.add}` : p)).join("\n\n");
  return { at: "", chat: "", kind: "edit", file: found.length === 1 ? found[0]!.p : `${found.length} files`, add, lines: add.split("\n").length, gone: 0 };
}
