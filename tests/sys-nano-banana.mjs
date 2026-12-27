#!/usr/bin/env node
/**
 * 🍌 NANO BANANA 3 LOCAL & OWNER CONFIRMATION GATE — unit checks
 * Run: node --import ./tests/lib/ts-resolve.mjs tests/sys-nano-banana.mjs
 */
import assert from "node:assert/strict";
import {
  composeNanoPrompt,
  createPendingRequest,
  evaluateNanoGate,
  isLocalHostOrigin,
} from "../src/systems/nano-banana/gate.ts";

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  ok   ${name}`);
}

console.log("Nano Banana 3 Gate — unit checks");

test("isLocalHostOrigin accepts ONLY localhost, 127.0.0.1, and ::1", () => {
  assert.equal(isLocalHostOrigin("127.0.0.1"), true);
  assert.equal(isLocalHostOrigin("localhost"), true);
  assert.equal(isLocalHostOrigin("[::1]"), true);
  assert.equal(isLocalHostOrigin("polio-two.vercel.app"), false);
  assert.equal(isLocalHostOrigin("192.168.1.44"), false);
  assert.equal(isLocalHostOrigin("evil-localhost.com"), false);
});

test("public site origins can NEVER direct-send to J's Gemini plan", () => {
  const locked = evaluateNanoGate({ hostname: "polio-two.vercel.app", requireOwnerConfirm: false, allowPublicQueue: false });
  assert.equal(locked.canDirectSend, false);
  assert.equal(locked.action, "blocked-public");

  const queued = evaluateNanoGate({ hostname: "polio-two.vercel.app", requireOwnerConfirm: false, allowPublicQueue: true });
  assert.equal(queued.canDirectSend, false);
  assert.equal(queued.action, "queue-for-owner");
});

test("localhost requires explicit confirmation modal by default before dispatching", () => {
  const gated = evaluateNanoGate({ hostname: "127.0.0.1", requireOwnerConfirm: true, allowPublicQueue: false });
  assert.equal(gated.isLocal, true);
  assert.equal(gated.canDirectSend, true);
  assert.equal(gated.requiresConfirmationModal, true);
  assert.equal(gated.action, "confirm-then-send");

  const fast = evaluateNanoGate({ hostname: "localhost", requireOwnerConfirm: false, allowPublicQueue: false });
  assert.equal(fast.action, "direct-send");
});

test("composeNanoPrompt formats modes cleanly and createPendingRequest clamps image count", () => {
  assert.equal(composeNanoPrompt("words", "clean cyan studio ring", 0), "clean cyan studio ring");
  assert.match(composeNanoPrompt("polish", "sharper bevels", 2), /attached reference image/i);
  assert.match(composeNanoPrompt("variations", "3 studio colorways", 1), /3 distinct visual variations/i);

  const req = createPendingRequest({ mode: "new-ideas", prompt: "test concept", imageCount: 42 });
  assert.equal(req.status, "pending-owner-confirm");
  assert.equal(req.imageCount, 10);
});

console.log(`All ${passed} checks passed.`);
