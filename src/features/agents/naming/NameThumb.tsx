"use client";
/**
 * 🔤 PANELFONT (J, 10 Dec 19:46: "i should be able to thumbs down a name from the chat panes if not the start cards"):
 * a small 👎 beside a chat's name (on a chat pane and on a start card). A press keeps the name as disliked, tells the
 * coordinators (a "bad" verdict on the name in J's presses) and, for a running chat, opens its naming card with three
 * fresh names so J can rename it there and then.
 */
import * as React from "react";
import { HELPER_ORIGIN } from "../context";
import { localRoll } from "./names";
import { downName, downedNames, isDowned } from "./downNames";
import { openNaming } from "./store";

export function NameThumb({ id, code, task, coordinator, rename = true, size = 12 }: { id: string; code: string; task: string; coordinator: string; rename?: boolean; size?: number }) {
  const [down, setDown] = React.useState(false);
  React.useEffect(() => { setDown(isDowned(code, downedNames())); }, [code]);
  if (!code) return null;
  const press = (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    downName(code);
    setDown(true);
    void fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, cache: "no-store",
      body: JSON.stringify({ kind: "verdict", target: `name:${id}`.slice(0, 120), option: code.slice(0, 40), level: "bad", text: `J thumbed down the chat name ${code}: give chats better names (one real word, not two run together).` }) }).catch(() => {});
    if (rename) {
      const options = localRoll("fresh", task, [], Date.now()).filter((o) => !isDowned(o.code, downedNames())).slice(0, 3);
      openNaming({ key: `down:${id}:${Date.now()}`, task, coordinator, options, target: { kind: "chat", id }, at: Date.now() });
    }
  };
  const words = down ? `You thumbed down ${code}${rename ? ": press to pick a new name" : ""}` : `Thumbs down the name ${code}${rename ? " and pick a new one" : ""}`;
  return (
    <button type="button" data-name-thumb={code} data-down={down ? "1" : "0"} title={words} aria-label={words} onClick={press} onContextMenu={(e) => e.stopPropagation()}
      className="inline-flex shrink-0 items-center justify-center" style={{ fontSize: size, lineHeight: 1, padding: "0 2px", background: "transparent", border: 0, cursor: "pointer", opacity: down ? 1 : 0.55, filter: down ? "none" : "grayscale(1)" }}>
      👎
    </button>
  );
}
