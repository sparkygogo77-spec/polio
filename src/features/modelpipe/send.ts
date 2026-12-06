import { HELPER_ORIGIN } from "@/features/agents/context";

/** One press to the Helper: null when taken, else what J should read. */
export async function press(body: unknown): Promise<string | null> {
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (r.ok) return null;
    const b = (await r.json().catch(() => ({}))) as { error?: string };
    return `Not sent: ${b.error ?? r.status}`;
  } catch {
    return "Not sent: the Polio Helper isn't running on this PC.";
  }
}
