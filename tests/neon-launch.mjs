import assert from "node:assert/strict";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { claim } from "../helper/desktop/singleton.mjs";

const pipe = process.platform === "win32" ? "\\\\.\\pipe\\neon-test-" + process.pid : join(tmpdir(), "neon-test-" + process.pid);
let focused = 0;
let closing = false;
const activate = () => {
  if (closing) return false;
  focused++;
  return true;
};
const launches = await Promise.all([claim(pipe, activate), claim(pipe, activate)]);
const owners = launches.filter(Boolean);
try {
  assert.equal(owners.length, 1);
  assert.equal(focused, 1);
  assert.equal(await claim(pipe, activate), null);
  assert.equal(focused, 2);
  closing = true;
  const reopen = claim(pipe, activate);
  setTimeout(() => owners[0].close(), 150);
  await once(owners[0], "close");
  const next = await reopen;
  assert.ok(next);
  owners.push(next);
  closing = false;
  assert.equal(await claim(pipe, activate), null);
  assert.equal(focused, 3);
  console.log("PASS: simultaneous start, duplicate activation, reopen during close and single owner after reopen");
} finally {
  for (const server of owners) if (server.listening) server.close();
}
