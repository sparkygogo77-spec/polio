"use client";
/** ✉️ CHATPOST: the message box under a chat, and the messages left for it (posts.ts says how they travel). */
import * as React from "react";
import { normalizeMessages, normalizeProfiles } from "../../coordpanel/groupChatModel";
import { HELPER_ORIGIN } from "../../context";
import { pollHelper, readSince, sinceStart } from "../../since";
import { smallKey } from "../parts";
import { POST_MAX, postAddress, postState, postsFor, takesPosts, type Post } from "./posts";
import type { AgentChat } from "./rules";

type State = { messages?: unknown; coordinators?: unknown };
const URL_OF = `${HELPER_ORIGIN}/lanes/groupchat`;
const time = (at: number) => new Date(at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" });

/** What was typed for each chat, kept while the page is open, so looking at another chat loses nothing. */
const drafts = new Map<string, string>();

export function useChatPosts(chat: AgentChat, shown: boolean) {
  const [state, setState] = React.useState<State | null>(null), takes = takesPosts(chat), version = React.useRef(0);
  React.useEffect(() => {
    if (!takes || !shown) return;
    const since = sinceStart();
    return pollHelper(async (signal) => {
      const v = version.current, j = await readSince<State>(URL_OF, since, { signal });
      if (!j) return false;
      if (j === "same") return true;
      /* Passed over for a message just sent: the next read must be whole again. */
      if (v !== version.current) { since.tag = ""; return true; }
      setState(j);
      return true;
    }, { every: 3_000 });
  }, [takes, shown]);
  const posts = React.useMemo(() => (state ? postsFor(chat, normalizeMessages(state.messages), normalizeProfiles(state.coordinators)) : []), [state, chat]);
  /** "" when it was saved, else why not. */
  const send = React.useCallback(async (text: string): Promise<string> => {
    try {
      const r = await fetch(URL_OF, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ fromId: "j", to: postAddress(chat), text }), signal: AbortSignal.timeout(10_000) });
      const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string; state?: State } | null;
      if (!r.ok || !j?.ok) return `Not sent. ${j?.error ?? `The Helper answered ${r.status}`}. Your words are kept.`;
      if (j.state) { version.current++; setState(j.state); }
      return "";
    } catch (e) {
      return (e as Error)?.name === "TimeoutError" ? "The Helper is slow to answer. Look above before sending again. Your words are kept." : "Not sent: the Helper on your PC is off. Your words are kept.";
    }
  }, [chat]);
  return { posts, send, takes };
}

export const PostCard = React.memo(function PostCard({ post }: { post: Post }) {
  return (
    <article data-ac-post={post.id} data-seen={post.seen ? "1" : undefined}>
      <header><b>✉ {post.from}</b>{time(post.at)}<span data-ac-post-state="">{postState(post)}</span></header>
      <div style={{ whiteSpace: "pre-wrap" }}>{post.text}</div>
    </article>
  );
});

export function PostBox({ chatId, send, onSent }: { chatId: string; send: (text: string) => Promise<string>; onSent: () => void }) {
  const [draft, setDraft] = React.useState(() => drafts.get(chatId) ?? ""), [busy, setBusy] = React.useState(false), [said, setSaid] = React.useState("");
  const write = (t: string) => { drafts.set(chatId, t); setDraft(t); };
  const go = async () => {
    const text = draft.trim();
    if (!text || busy) return;
    setBusy(true); setSaid("");
    const why = await send(text);
    setBusy(false); setSaid(why);
    if (!why) { write(""); onSent(); }
  };
  return (
    <form data-ac-post-box="" onSubmit={(e) => { e.preventDefault(); void go(); }}>
      <textarea aria-label="Message this chat" placeholder="Message this chat…" rows={2} maxLength={POST_MAX} value={draft} readOnly={busy}
        onChange={(e) => write(e.target.value)}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void go(); } }} />
      <button type="submit" data-ac-post-send="" disabled={busy || !draft.trim()} style={{ ...smallKey("#ff7ad1", true), minHeight: 32, padding: "4px 14px", fontSize: 13, opacity: busy || !draft.trim() ? 0.5 : 1 }}>{busy ? "Sending…" : "Send"}</button>
      {said ? <p role="alert" data-ac-post-said="" className="m-0">{said}</p> : null}
    </form>
  );
}
