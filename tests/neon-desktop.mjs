// Run with the local tray up. Real reads, isolated writes, no extra listener.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createPredictor } from "../helper/desktop/predict.mjs";
import { mkdtemp, readFile, rmdir, unlink } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { build } from "../helper/desktop/build.mjs";
import { attach, chromium, panelRequest } from "../helper/desktop/host.mjs";
import { postGroupChat } from "../helper/server/groupchat.ts";

// Feed synthesized speech to the real browser recorder and offline recognizer.
// Never request access to the user's microphone.
async function testVoice(page, line) {
  const mic = page.getByRole("button", { name: "Dictate", exact: true });
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("Test", "NotAllowedError"); };
  });
  await mic.click();
  await page.getByText("Microphone access denied.").waitFor();
  assert.equal(await line.inputValue(), "My draft");
  const pcm = execFileSync("powershell.exe", ["-NoProfile","-NonInteractive","-Command",`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$s = [System.Speech.Synthesis.SpeechSynthesizer]::new()
$ms = [IO.MemoryStream]::new()
$f = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
$s.SetOutputToAudioStream($ms, $f)
$s.Speak("Please check the latest changes and show me the results.")
$s.Dispose()
$ms.WriteTo([Console]::OpenStandardOutput())
`], { windowsHide: true });
  await page.evaluate(encoded => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext();
      await ctx.resume();
      const out = ctx.createMediaStreamDestination();
      const samples = new Int16Array(Uint8Array.from(atob(encoded), c => c.charCodeAt(0)).buffer);
      const source = ctx.createBufferSource();
      source.buffer = ctx.createBuffer(1, samples.length, 16000);
      source.buffer.copyToChannel(Float32Array.from(samples, x => x / 32768), 0);
      source.connect(out);
      source.start(ctx.currentTime + 0.2);
      window.testStream = out.stream;
      window.spoken = new Promise(resolve => { source.onended = () => resolve(true); });
      return out.stream;
    };
  }, pcm.toString("base64"));
  await mic.click();
  await page.locator("[data-neon-voice][aria-pressed=true]").waitFor();
  await page.evaluate(() => window.spoken);
  await page.locator("[data-neon-voice][aria-pressed=true]").click();
  await page.locator("[data-neon-voice][aria-pressed=false]:enabled").waitFor({ timeout: 45000 });
  assert.equal(await page.evaluate(() => window.testStream.active), false);
  assert.match(await line.inputValue(), /^My draft .*(check|changes|results)/i, await page.locator("[data-neon-input-tools]").innerText());
}

for (const path of ["/helper/update", "/pair", "/lanes/chats/stop", "/lanes/../site", "//example.com", "/health"]) {
  assert.equal((await panelRequest(path, "POST", "{}")).status, 403);
}
assert.equal((await panelRequest("/lanes/groupchat", "DELETE")).status, 403);
assert.equal((await panelRequest("/limits", "POST", '{"browserSlots":3}')).status, 400);
const health = await panelRequest("/health", "GET");
assert.equal(JSON.parse(health.text).helper, true);
// An invalid layout is rejected before any update to the live chat.
const invalid = await panelRequest("/lanes/groupchat", "POST", JSON.stringify({ action: "layout", layout: "invalid" }));
assert.equal(invalid.status, 400);
assert.match(JSON.parse(invalid.text).error, /layout/);
await build();
const browser = await chromium.launch({ chromiumSandbox: true });
const dir = await mkdtemp(join(tmpdir(), "neon-panel-"));
const file = join(dir, "chat.json");
try {
  const page = await browser.newPage({ viewport: { width: 520, height: 850 } });
  page.setDefaultTimeout(25000);
  const errors = [], writes = [], polls = [], presses = [];
  const target = "antigravity-neon-1", at = new Date(Date.now() - 30000).toISOString();
  const prior = new Date(Date.parse(at) - 60000).toISOString();
  const calls = [], prediction = Promise.withResolvers();
  const predictor = createPredictor(async turns => {
    calls.push(turns);
    return prediction.promise;
  }, async () => [{ at: prior, text: "Build an inventory" }]);
  await page.addInitScript(({ at, target }) => {
    if (!location.href.startsWith("file:") || localStorage.getItem("polio.sentNotes.v1")) return;
    localStorage.setItem("polio.sentNotes.v1", JSON.stringify([
      { id: "sample", at, text: "Add a filter to the inventory", to: { id: target, label: "Neon" } },
      { id: "other", at, text: "Unrelated chat", to: { id: "other", label: "Elsewhere" } },
    ]));
  }, { at, target });
  page.on("pageerror", e => errors.push(e.message));
  let connected = false, holdPress = false;
  const blocked = Promise.withResolvers();
  await attach(page, async (path, method, body) => {
    if (!connected) throw new Error("Simulated disconnect");
    if (method === "GET") {
      const result = await panelRequest(path, method);
      if (path.startsWith("/lanes/tokens") && result.status === 200) {
        const data = JSON.parse(result.text);
        data.answers = [
          { n: 8998, at: prior, kind: "note", words: "Inventory ready." },
          { n: 8999, at: new Date().toISOString().slice(0, 10), kind: "note", words: "Unrelated answer." },
          { n: 9000, target: "other", at, kind: "note", words: "Wrong chat." },
          { n: 9001, target, at, kind: "note", words: "Filter added. I can add keyboard navigation next." },
        ];
        result.text = JSON.stringify(data);
      }
      if (result.status === 200) polls.push(path);
      return result;
    }
    writes.push(path);
    if (path === "/lanes/press") {
      presses.push(JSON.parse(body));
      if (holdPress) await blocked.promise;
      return { status: 200, text: JSON.stringify({ ok: true, at: new Date().toISOString() }) };
    }
    if (path === "/ext/nano/neon/wake") {
      assert.match(JSON.parse(body).note, /Review the latest unresolved Builder requests/);
      return { status: 200, text: '{"ok":true,"id":"isolated"}' };
    }
    assert.equal(path, "/lanes/groupchat");
    const reply = postGroupChat(file, JSON.parse(body));
    return { status: reply.ok ? 200 : reply.status, text: JSON.stringify(reply) };
  }, predictor);
  await page.locator("[data-neon-badge]").getByText(/Helper is off|Reconnecting to Helper|Looking for/).waitFor();
  connected = true;
  await page.getByRole("button", { name: "Retry" }).click();
  await page.locator('[data-manager-column^="antigravity-neon-"] [data-coord-rim]').waitFor();
  const tab = key => page.locator(`[data-cpage-key="${key}"]`).click();
  await tab("usage");
  await page.locator('section[aria-label="Cross-model comparison"]').waitFor();
  await tab("questions");
  await page.getByText("Rate again", { exact: false }).first().waitFor();
  await tab("notes");
  await page.locator("[data-notes-conversation]").waitFor();
  await tab("start");
  const chat = page.locator("[data-coord-groupchat]");
  const messages = chat.locator("[data-gc-message]");
  // It opens stacked by coordinator; the plain list is one press away.
  await chat.getByText("🧩 Stacked").click();
  await messages.first().waitFor();
  const count = await messages.count();
  const pills = chat.locator("[data-model-pills]");
  if (!await pills.count()) await chat.getByRole("button", { name: "Options", exact: true }).click();
  await chat.locator('[data-model-pill="neon"]').click();
  assert.ok(await messages.count() > 0 && await messages.count() < count);
  await pills.locator("button").first().click();
  await page.setViewportSize({ width: 440, height: 750 });
  assert.equal((await page.locator("[data-agents-left]").boundingBox()).width, 440);
  const draft = chat.locator("[data-gc-box]");
  const text = "Desktop control test (isolated)";
  await draft.fill(text);
  const before = polls.length;
  // Let both the group chat and the slower lanes poll run with a draft open.
  const asked = (re) => polls.slice(before).some(p => re.test(p));
  const both = () => asked(/^\/lanes\/groupchat\?have=(?!new)/) && asked(/^\/lanes\?have=(?!new)/);
  for (let i = 0; i < 100 && !both(); i++) await page.waitForTimeout(250);
  assert.ok(both(), "both polls ran with the draft open");
  assert.equal(await draft.inputValue(), text);
  assert.deepEqual(writes, []);
  await chat.getByRole("button", { name: "Send", exact: true }).last().click();
  await chat.getByText(text, { exact: true }).waitFor();
  assert.equal(JSON.parse(await readFile(file, "utf8")).messages[0].text, text);
  // A narrow window folds the Hub's keys behind its cog.
  const cards = page.getByText("Start Cards", { exact: true });
  if (!await cards.isVisible()) await page.locator("[data-cp-top] details > summary").first().click();
  await cards.click();
  await page.locator("[data-neon-status]").getByText("Refresh").click();
  await page.locator('[data-start-coordinator="neon"]').click();
  await page.getByText(/Queued for Neon|Already queued/).first().waitFor();
  assert.deepEqual(writes, ["/lanes/groupchat", "/ext/nano/neon/wake"]);
  await tab("chats");
  const line = page.locator("[data-terminal-line]");
  const ready = page.locator('[data-terminal-line][data-next-prompt="Add keyboard navigation."]');
  await ready.waitFor();
  assert.equal(calls.length, 0);
  const mode = page.locator("[data-neon-predictor]");
  // Reopening at high zoom used to let a long activity list hide the terminal.
  await page.setViewportSize({ width: 294, height: 475 });
  await tab("usage");
  await page.locator('section[aria-label="Cross-model comparison"]').waitFor();
  for (const el of [line, mode, page.locator("[data-neon-voice]"), page.locator("[data-suggestion-source]")]) {
    assert.equal(await el.evaluate(node => {
      const box = node.getBoundingClientRect();
      return node.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    }), true, `${el} is clipped at high zoom`);
  }
  await page.setViewportSize({ width: 440, height: 750 });
  await tab("chats");
  await mode.click();
  await page.getByText("Keep local", { exact: true }).click();
  assert.equal(calls.length, 0);
  await mode.click();
  await page.getByText("Use Haiku", { exact: true }).click();
  await page.locator('[data-suggestion-source="pending"]').waitFor();
  await ready.waitFor();
  await page.waitForFunction(() => document.querySelector('[data-neon-predictor]').textContent.includes("Haiku"));
  await page.waitForTimeout(150);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], [
    { prompt: "Build an inventory", reply: "Inventory ready." },
    { prompt: "Add a filter to the inventory", reply: "Filter added. I can add keyboard navigation next." },
  ]);
  await line.fill("My unfinished draft");
  prediction.resolve("Keep focus on my selected item when clearing the filter.");
  await page.waitForTimeout(200);
  assert.equal(await line.inputValue(), "My unfinished draft");
  assert.equal(await line.getAttribute("data-next-prompt"), null);
  await line.fill("");
  await page.locator('[data-suggestion-source="haiku"]').waitFor();
  assert.equal(calls.length, 1);
  await mode.click();
  await ready.waitFor();
  assert.equal(await line.inputValue(), "");
  await line.press("Shift+Tab");
  assert.equal(await line.inputValue(), "");
  const hint = await line.getAttribute("placeholder");
  await line.press("Tab");
  assert.equal(await line.inputValue(), hint);
  assert.equal(await line.evaluate(el => el.selectionStart), hint.length);
  await line.fill(" ");
  assert.equal(await line.inputValue(), " ");
  const blankHint = await page.locator("[data-neon-blank-hint]").textContent();
  await line.press("Tab");
  assert.equal((await line.inputValue()).trim(), blankHint);
  await line.fill("My draft");
  await line.press("Tab");
  assert.equal(await line.inputValue(), "My draft");
  assert.equal(await line.getAttribute("data-next-prompt"), null);
  await page.reload();
  await page.waitForFunction(() => document.querySelector("[data-terminal-line]")?.value === "My draft");
  assert.equal(await line.getAttribute("data-next-prompt"), null);
  if (process.platform === "win32") await testVoice(page, line);
  assert.equal(writes.length, 2);
  await line.fill("");
  await page.getByRole("button", { name: "Use suggested prompt" }).click();
  const proposed = await line.inputValue();
  assert.ok(proposed);
  await line.press("Enter");
  await page.waitForFunction(() => document.querySelector("[data-terminal-line]").value === "");
  assert.equal(presses.length, 1);
  assert.equal(presses[0].target, await line.getAttribute("data-void-to"));
  assert.ok(presses[0].text.includes(proposed));
  if (process.platform === "win32") {
    // Finish dictation in the middle of a send. Only the original words should
    // reach the server. The transcript must survive as the next editable draft.
    holdPress = true;
    await page.evaluate(() => { window.panelTranscribe = async () => "Next words"; });
    await line.fill("First words");
    await page.getByRole("button", { name: "Dictate", exact: true }).click();
    await page.evaluate(() => window.spoken);
    await line.press("Enter");
    await page.locator("[data-neon-voice][aria-pressed=true]").click();
    await page.locator("[data-neon-input-tools] [role=status]:empty").waitFor({ state: "attached" });
    assert.equal(await line.inputValue(), "First words");
    blocked.resolve();
    await page.waitForFunction(() => document.querySelector("[data-terminal-line]").value === "Next words");
    assert.equal(presses.length, 2);
    assert.doesNotMatch(presses[1].text, /Next words/);
  }
  console.log("PASS: live suggestion, Tab, draft protection, isolated terminal Send", process.platform === "win32" ? "and local dictation" : "");
  assert.deepEqual(errors, []);
  console.log(`PASS: live helper, reconnect, five pages, ${count} messages, filters, resize, draft across polls and isolated Send and Queue review`);
} catch (error) {
  if (process.argv[2]) await browser.contexts()[0]?.pages()[0]?.screenshot({ path: process.argv[2] });
  throw error;
} finally {
  await browser.close();
  await unlink(file).catch(error => { if (error.code !== "ENOENT") throw error; });
  await rmdir(dir);
}
