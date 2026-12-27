/**
 * 🍌 NANO BANANA 3 ACCESS & OWNER CONFIRMATION GATE
 *
 * Pure security/routing logic (zero React/DOM imports so Node tests prove every branch):
 *   1. Direct execution against J's Gemini subscription (Polio Helper at 127.0.0.1:47821) is
 *      STRICTLY limited to localhost origins (127.0.0.1 / localhost / [::1]).
 *   2. On any public/remote site origin (e.g., polio-two.vercel.app), direct dispatch is HARD-BLOCKED;
 *      visitor prompts can only enter a pending Owner Confirmation Queue (and only if J enables queue intake).
 *   3. Even on localhost, `requireOwnerConfirm` defaults to TRUE so nothing fires on J's Gemini plan
 *      until J reviews the exact prompt, reference image count, mode, and target chat and clicks Confirm.
 */

export type NanoMode = "words" | "polish" | "variations" | "new-ideas";

export interface GatePolicy {
  hostname: string;
  requireOwnerConfirm: boolean;
  allowPublicQueue: boolean;
}

export interface GateDecision {
  isLocal: boolean;
  canDirectSend: boolean;
  requiresConfirmationModal: boolean;
  action: "direct-send" | "confirm-then-send" | "queue-for-owner" | "blocked-public";
  reason: string;
}

export interface PendingVisitorRequest {
  id: string;
  createdAt: string;
  requesterLabel: string;
  mode: NanoMode;
  prompt: string;
  imageCount: number;
  status: "pending-owner-confirm" | "approved" | "rejected";
}

export const NANO_MODES: readonly { id: NanoMode; label: string; hint: string }[] = [
  { id: "words", label: "Just my words", hint: "Send your exact prompt directly to Nano Banana 3." },
  { id: "polish", label: "Polish reference", hint: "Keep the silhouette and composition of attached images, raise lighting and material craft." },
  { id: "variations", label: "3 Variations", hint: "Explore 3 distinct visual variations starting from the attached image/prompt." },
  { id: "new-ideas", label: "Fresh Concepts", hint: "Generate original concept directions inspired by your brief." },
];

export function isLocalHostOrigin(hostname: string): boolean {
  const h = String(hostname || "").trim().toLowerCase().replace(/^\[|\]$/g, "");
  return h === "localhost" || h === "127.0.0.1" || h === "::1";
}

export function evaluateNanoGate(policy: GatePolicy): GateDecision {
  const isLocal = isLocalHostOrigin(policy.hostname);
  if (!isLocal) {
    if (policy.allowPublicQueue) {
      return {
        isLocal: false,
        canDirectSend: false,
        requiresConfirmationModal: true,
        action: "queue-for-owner",
        reason: "Public site cannot trigger J's Gemini plan directly. Requests wait in J's local confirmation queue.",
      };
    }
    return {
      isLocal: false,
      canDirectSend: false,
      requiresConfirmationModal: false,
      action: "blocked-public",
      reason: "Local-only lock is active: Nano Banana 3 on J's Gemini plan is only runnable from J's local PC (127.0.0.1).",
    };
  }

  if (policy.requireOwnerConfirm) {
    return {
      isLocal: true,
      canDirectSend: true,
      requiresConfirmationModal: true,
      action: "confirm-then-send",
      reason: "Running locally on J's PC. Explicit confirmation prompt is required before sending to Gemini.",
    };
  }

  return {
    isLocal: true,
    canDirectSend: true,
    requiresConfirmationModal: false,
    action: "direct-send",
    reason: "Running locally on J's PC with owner 1-click send unlocked.",
  };
}

export function composeNanoPrompt(mode: NanoMode, userPrompt: string, imageCount: number): string {
  const clean = String(userPrompt || "").trim();
  const hasImgs = imageCount > 0;
  if (mode === "words") return clean;
  if (mode === "polish") {
    return [
      hasImgs ? "Using the attached reference image(s), create a clean polished upgrade keeping the core silhouette and proportions intact." : "Create a polished, studio-lit hero render.",
      clean ? `Details from J: ${clean}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }
  if (mode === "variations") {
    return [
      hasImgs
        ? "Generate 3 distinct visual variations based on the attached image(s), preserving clear readability and craftsmanship."
        : "Generate 3 distinct visual variations of this concept.",
      clean ? `Direction: ${clean}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }
  return [
    "Brainstorm a fresh, bold original visual concept with clean studio lighting and crisp readability.",
    clean ? `Brief: ${clean}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function createPendingRequest(input: {
  requesterLabel?: string;
  mode: NanoMode;
  prompt: string;
  imageCount: number;
}): PendingVisitorRequest {
  return {
    id: `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    requesterLabel: (input.requesterLabel || "Site Visitor").trim().slice(0, 40),
    mode: input.mode,
    prompt: input.prompt.trim(),
    imageCount: Math.max(0, Math.min(10, Math.floor(input.imageCount || 0))),
    status: "pending-owner-confirm",
  };
}
