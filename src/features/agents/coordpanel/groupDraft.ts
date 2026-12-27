/**
 * 💬 The group chat's message box (J: "my prompts were leaving"): one press sends once, and a message still going out
 * holds the next press back. Pure; tests/osw7-chat-keep.mjs runs it in node.
 */

/** Lets one send through at a time. Held outside React's state, which is too late for two quick presses. */
export function sendGate() {
  let on = false;
  const watching = new Set<() => void>();
  const set = (now: boolean) => { on = now; watching.forEach((f) => f()); };
  return {
    busy: () => on,
    subscribe: (f: () => void) => { watching.add(f); return () => { watching.delete(f); }; },
    /** Runs `send`, or gives undefined without running it while another is under way. Opens again however it ends. */
    async run<T>(send: () => Promise<T>): Promise<T | undefined> {
      if (on) return undefined;
      set(true);
      try { return await send(); } finally { set(false); }
    },
  };
}
