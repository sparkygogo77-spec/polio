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
import { postAddress, postParts, postState, postsFor, takesPosts, type Post, type PostBody } from "./posts";
import { nameOf, type AgentChat, type PanelName } from "./rules";
import { useAgentChats } from "./store";
import { pictureUrl } from "../../lanes";

type State = { messages?: unknown; coordinators?: unknown };
const URL_OF = `${HELPER_ORIGIN}/lanes/groupchat`;
const time = (at: number) => new Date(at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" });

/** The newest answer of the Group Chat; `sent` counts the messages sent, so a read that began before one is passed over. */
const useGot = create<{ state: State | null; sent: number }>()(() => ({ state: null, sent: 0 }));

/** Leaves words for a chat. "" when saved, else why not, in words for J. */
export async function sendPost(chat: AgentChat, body: PostBody): Promise<string> {
  try {
    const r = await fetch(URL_OF, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ fromId: "j", to: postAddress(chat), ...body }), signal: AbortSignal.timeout(body.pictures.length ? 25_000 : 10_000) });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string; state?: State; message?: { refs?: { kind?: string }[] } } | null;
    if (!r.ok || !j?.ok) return `Not sent. ${j?.error ?? `The Helper answered ${r.status}`}. Your words are kept.`;
    useGot.setState((s) => ({ state: j.state ?? s.state, sent: s.sent + 1 }));
    const kept = j.message?.refs?.filter((r) => r.kind === "picture").length ?? 0;
    if (kept < body.pictures.length) return "Your words went, your pictures did not: double-click Update Polio Helper, then send the pictures again.";
    return "";
  } catch (e) {
    return (e as Error)?.name === "TimeoutError" ? "The Helper is slow to answer. Look above before sending again. Your words are kept." : "Not sent: the Helper on your PC is off. Your words are kept.";
  }
}

/** The chat open on the All chats page, for the terminal line to send to; null when it takes no messages. */
export interface PostTarget { id: string; name: string; send: (body: PostBody) => Promise<string> }
export function usePostTarget(typed: readonly PanelName[]): PostTarget | null {
  const chat = useAgentChats((s) => (s.open ? s.chats?.find((c) => c.id === s.open) ?? null : null));
  return React.useMemo(() => (chat && takesPosts(chat) ? { id: chat.id, name: nameOf(chat, typed), send: (body) => sendPost(chat, body) } : null), [chat, typed]);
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

/** Small in the words; a press opens it whole beside them. */
function PostPicture({ src, n }: { src: string; n: number }) {
  return <a href={src} target="_blank" rel="noreferrer" title={`Picture ${n}: open it whole`} data-ac-post-pic={n}><img src={src} alt={`Picture ${n}`} loading="lazy" /></a>;
}

export const PostCard = React.memo(function PostCard({ post }: { post: Post }) {
  const parts = postParts(post.text, post.pics.length), inWords = new Set(parts.map((p) => p.n));
  const pic = (n: number) => <PostPicture key={`pic-${n}`} src={pictureUrl(`${HELPER_ORIGIN}/lanes/file`, post.pics[n - 1]!)} n={n} />;
  return (
    <article data-ac-post={post.id} data-seen={post.seen ? "1" : undefined}>
      <header><b>✉ {post.from}</b>{time(post.at)}<span data-ac-post-state="">{postState(post)}</span></header>
      <div style={{ whiteSpace: "pre-wrap" }}>{parts.map((p, i) => (p.kind === "pic" ? <React.Fragment key={i}>{pic(p.n)}</React.Fragment> : p.kind === "chip" ? <span key={i} data-ac-post-chip="">{p.text.slice(1, -1)}</span> : <React.Fragment key={i}>{p.text}</React.Fragment>))}</div>
      {post.pics.some((_, i) => !inWords.has(i + 1)) ? <div className="flex flex-wrap" style={{ gap: 6, marginTop: 6 }}>{post.pics.map((_, i) => (inWords.has(i + 1) ? null : pic(i + 1)))}</div> : null}
    </article>
  );
});
