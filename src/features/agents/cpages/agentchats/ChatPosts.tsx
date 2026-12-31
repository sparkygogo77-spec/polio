"use client";
/**
 * ✉️ CHATPOST: the messages left for a chat (posts.ts says how they travel). They are typed in the panel's own terminal line
 * (J, 30 Dec 2026: "i have an existing terminal i prefer to use below this box"): with a chat open, that line sends here.
 */
import * as React from "react";
import { create } from "zustand";
import { normalizeMessages, normalizeProfiles } from "../../coordpanel/groupChatModel";
import { HELPER_ORIGIN } from "../../context";
import { pollHelper, readSince, sinceStart } from "../../since";
import { POST_MAX, postAddress, postState, postsFor, takesPosts, type Post } from "./posts";
import { nameOf, type AgentChat, type PanelName } from "./rules";
import { useAgentChats } from "./store";

type State = { messages?: unknown; coordinators?: unknown };
const URL_OF = `${HELPER_ORIGIN}/lanes/groupchat`;
const time = (at: number) => new Date(at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" });

/** The newest answer of the Group Chat; `sent` counts the messages sent, so a read that began before one is passed over. */
const useGot = create<{ state: State | null; sent: number }>()(() => ({ state: null, sent: 0 }));

/** Leaves words for a chat. "" when saved, else why not, in words for J. */
export async function sendPost(chat: AgentChat, text: string): Promise<string> {
  if (text.length > POST_MAX) return `Not sent: ${text.length} letters, and a message holds ${POST_MAX}. Your words are kept.`;
  try {
    const r = await fetch(URL_OF, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ fromId: "j", to: postAddress(chat), text }), signal: AbortSignal.timeout(10_000) });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string; state?: State } | null;
    if (!r.ok || !j?.ok) return `Not sent. ${j?.error ?? `The Helper answered ${r.status}`}. Your words are kept.`;
    useGot.setState((s) => ({ state: j.state ?? s.state, sent: s.sent + 1 }));
    return "";
  } catch (e) {
    return (e as Error)?.name === "TimeoutError" ? "The Helper is slow to answer. Look above before sending again. Your words are kept." : "Not sent: the Helper on your PC is off. Your words are kept.";
  }
}

/** The chat open on the All chats page, for the terminal line to send to; null when it takes no messages. */
export interface PostTarget { id: string; name: string; send: (text: string) => Promise<string> }
export function usePostTarget(typed: readonly PanelName[]): PostTarget | null {
  const chat = useAgentChats((s) => (s.open ? s.chats?.find((c) => c.id === s.open) ?? null : null));
  return React.useMemo(() => (chat && takesPosts(chat) ? { id: chat.id, name: nameOf(chat, typed), send: (text) => sendPost(chat, text) } : null), [chat, typed]);
}

export function useChatPosts(chat: AgentChat, shown: boolean) {
  const state = useGot((s) => s.state), sent = useGot((s) => s.sent), takes = takesPosts(chat);
  React.useEffect(() => {
    if (!takes || !shown) return;
    const since = sinceStart();
    return pollHelper(async (signal) => {
      const v = useGot.getState().sent, j = await readSince<State>(URL_OF, since, { signal });
      if (!j) return false;
      if (j === "same") return true;
      /* Passed over for a message just sent: the next read must be whole again. */
      if (v !== useGot.getState().sent) { since.tag = ""; return true; }
      useGot.setState({ state: j });
      return true;
    }, { every: 3_000 });
  }, [takes, shown]);
  const posts = React.useMemo(() => (state ? postsFor(chat, normalizeMessages(state.messages), normalizeProfiles(state.coordinators)) : []), [state, chat]);
  return { posts, sent };
}

export const PostCard = React.memo(function PostCard({ post }: { post: Post }) {
  return (
    <article data-ac-post={post.id} data-seen={post.seen ? "1" : undefined}>
      <header><b>✉ {post.from}</b>{time(post.at)}<span data-ac-post-state="">{postState(post)}</span></header>
      <div style={{ whiteSpace: "pre-wrap" }}>{post.text}</div>
    </article>
  );
});
