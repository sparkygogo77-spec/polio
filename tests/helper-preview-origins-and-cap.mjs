// Regression test: registered local Builder/test-server origins in handovers/sessions/test-servers.json
// are allowed by Polio Helper (with exact origin CORS reflection + frame-ancestors), while unregistered
// loopback ports and external origins remain 403; and /projects/models lists >2000 models past "m*" folders.
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const Sv = await import("../helper/server/server.ts");
const Pa = await import("../helper/server/pairing.ts");

const B = "https://polio-two.vercel.app";
const PREVIEW = "http://127.0.0.1:39883";
const UNREG = "http://127.0.0.1:19999";

const tmp = mkdtempSync(join(tmpdir(), "polio-helper-preview-"));
const handovers = join(tmp, "handovers");
const sessions = join(handovers, "sessions");
const home = join(tmp, "home");
const lantern = join(home, "Documents", "LanternLive");
const aDir = join(lantern, "creatures");
const nDir = join(lantern, "neon-foundry");
mkdirSync(sessions, { recursive: true });
mkdirSync(aDir, { recursive: true });
mkdirSync(nDir, { recursive: true });

const lanesFile = join(handovers, "lanes.json");
writeFileSync(lanesFile, JSON.stringify({ lanes: [], iterations: [] }));
writeFileSync(
  join(sessions, "test-servers.json"),
  JSON.stringify({
    items: [
      { id: "samples-workspace", url: `${PREVIEW}/builder?view=samples` },
      { id: "bad-external", url: "https://evil.example/builder" },
    ],
  }),
);

// Create 2,010 tiny valid GLB headers in creatures/ + 1 in neon-foundry/ to prove MAX_MODELS > 2000.
const miniGlb = Buffer.alloc(24);
miniGlb.writeUInt32LE(0x46546c67, 0);
miniGlb.writeUInt32LE(2, 4);
miniGlb.writeUInt32LE(24, 8);
for (let i = 0; i < 2010; i++) {
  writeFileSync(join(aDir, `m_${String(i).padStart(4, "0")}.glb`), miniGlb);
}
writeFileSync(join(nDir, "neon_magnum357.glb"), miniGlb);

const helper = await Sv.startHelperServer({
  runner: {
    control: async () => ({ ok: false }),
    subscribe: () => () => {},
    snapshot: () => [],
    submit: () => ({}),
  },
  pairing: new Pa.Pairing({ show: () => {} }),
  port: 0,
  builderOrigin: B,
  lanes: { file: lanesFile, beats: join(tmp, "beats") },
  modelHome: home,
  blender: null,
  modelCache: join(tmp, "cache"),
});

const at = (p) => `http://127.0.0.1:${helper.port}${p}`;
try {
  // 1. Registered local preview origin passes /health with exact CORS reflection
  const r1 = await fetch(at("/health"), { headers: { origin: PREVIEW } });
  assert.equal(r1.status, 200, "registered loopback preview origin passes /health");
  assert.equal(r1.headers.get("access-control-allow-origin"), PREVIEW, "CORS reflects registered preview origin");
  assert.equal(r1.headers.get("vary"), "Origin", "Vary: Origin present");

  // 2. Main public Builder origin still works unchanged
  const r2 = await fetch(at("/health"), { headers: { origin: B } });
  assert.equal(r2.status, 200, "public Builder origin passes /health");
  assert.equal(r2.headers.get("access-control-allow-origin"), B, "CORS reflects public Builder origin");

  // 3. Unregistered loopback port and external origins are still rejected with 403
  const r3 = await fetch(at("/health"), { headers: { origin: UNREG } });
  assert.equal(r3.status, 403, "unregistered loopback port rejected");
  const r4 = await fetch(at("/health"), { headers: { origin: "https://evil.example" } });
  assert.equal(r4.status, 403, "external origin from test-servers.json ignored and rejected");

  // 4. Dock CSP frame-ancestors includes both public Builder and registered preview origin
  const rDock = await fetch(at("/dock/"));
  assert.equal(rDock.status, 200);
  const csp = rDock.headers.get("content-security-policy") ?? "";
  assert.ok(csp.includes(B) && csp.includes(PREVIEW), `CSP frame-ancestors includes both origins: ${csp}`);

  // 5. /projects/models lists >2000 models including neon-foundry/neon_magnum357.glb
  const rMod = await fetch(at("/projects/models"), { headers: { origin: PREVIEW } });
  assert.equal(rMod.status, 200);
  assert.equal(rMod.headers.get("access-control-allow-origin"), PREVIEW);
  const j = await rMod.json();
  const lan = j.projects.find((p) => p.id === "lanterns");
  assert.ok(lan, "lanterns project present");
  assert.equal(lan.count, 2011, `expected all 2011 models, got ${lan.count}`);
  const nf = lan.groups.find((g) => g.name === "neon-foundry");
  assert.ok(nf?.models?.some((m) => m.path === "neon-foundry/neon_magnum357.glb"), "neon-foundry/neon_magnum357.glb visible past 2000 models");

  // 6. Registered local Builder previews CAN save ratings & notes via /lanes/press (OPTIONS + POST 200)
  const rOpt = await fetch(at("/lanes/press"), {
    method: "OPTIONS",
    headers: { origin: PREVIEW, "access-control-request-method": "POST", "access-control-request-headers": "content-type" },
  });
  assert.equal(rOpt.status, 204, `preview OPTIONS /lanes/press must pass preflight, got ${rOpt.status}`);
  assert.equal(rOpt.headers.get("access-control-allow-origin"), PREVIEW);

  const rPress = await fetch(at("/lanes/press"), {
    method: "POST",
    headers: { origin: PREVIEW, "content-type": "application/json" },
    body: JSON.stringify({ kind: "verdict", target: "neon-armory-v2", option: "A", level: "pick", text: "Rated 9/10" }),
  });
  assert.equal(rPress.status, 200, `preview POST /lanes/press must save rating, got ${rPress.status}`);
  assert.equal(rPress.headers.get("access-control-allow-origin"), PREVIEW);

  // 6b. Shared coordinator group chat works over GET & POST for registered local previews
  const rGcPost = await fetch(at("/lanes/groupchat"), {
    method: "POST",
    headers: { origin: PREVIEW, "content-type": "application/json" },
    body: JSON.stringify({ fromId: "j", to: "all", text: "Group chat smoke test" }),
  });
  assert.equal(rGcPost.status, 200, `preview POST /lanes/groupchat must succeed, got ${rGcPost.status}`);
  const rGcGet = await fetch(at("/lanes/groupchat"), { headers: { origin: PREVIEW } });
  assert.equal(rGcGet.status, 200);
  const gcJson = await rGcGet.json();
  assert.ok(gcJson.messages?.some((m) => m.text === "Group chat smoke test"), "group chat message persisted");

  // 6c. Expanded heldKind() recognizes magnum, m16a2, m14, mp5, mp40 as held guns
  const Fit = await import("../src/features/models/held/fit.ts");
  for (const gun of ["neon_magnum357_v2", "neon_m16a2_v2", "neon_m14_v2", "neon_olympia_v2", "mp5_v2", "mp40_v2"]) {
    assert.equal(Fit.heldKind(gun, `/projects/model?project=lanterns&path=neon-foundry/${gun}.glb`), "gun", `${gun} must be recognized as a held gun`);
  }

  // 7. System/process mutations & sensitive routes remain strictly 403 for preview origins
  const denied = [
    ["POST", "/helper/update", {}],
    ["POST", "/lanes/chats/stop", { pid: 1 }],
    ["POST", "/lanes/start", { code: "TEST" }],
    ["POST", "/limits", { chatSlots: 5 }],
    ["POST", "/ext/neon/wake", {}],
    ["GET", "/drive/next", null],
    ["GET", "/projects/blend?project=lanterns&path=neon-foundry/neon_magnum357.glb", null],
  ];
  for (const [method, p, body] of denied) {
    const r = await fetch(at(p), {
      method,
      headers: { origin: PREVIEW, ...(body ? { "content-type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    assert.equal(r.status, 403, `preview origin must be denied ${method} ${p}, got ${r.status}`);
  }

  console.log("PASS helper-preview-origins-and-cap (all 7 checks green: preview ratings/notes save + system routes denied)");
} finally {
  await helper.close();
  rmSync(tmp, { recursive: true, force: true });
}
