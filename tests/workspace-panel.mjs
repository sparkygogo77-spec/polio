import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser = await chromium.launch({executablePath: process.env.PLAYWRIGHT_CHROMIUM});
try {
  async function mockSessions(page) {
    await page.route("**/api/live-call", r=>r.fulfill({json:{ok:true,entries:[],waitingOnJ:[]}}));
    await page.route("**/api/coord-router", r=>r.request().method()==="POST" ?
      r.fulfill({status:409,json:{ok:false}}) : r.fulfill({json:{ok:true,tasks:[]}}));
  }
  const page = await browser.newPage({viewport:{width:810,height:760}});
  await mockSessions(page);
  const errors = [];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,300))});
  await page.route('http://127.0.0.1:47821/**', r=>r.abort());
  await page.route('http://127.0.0.1:47829/**', r=>r.abort());
  await page.addInitScript(()=>{
    localStorage.setItem('polio.systems.host.v1',JSON.stringify({enabledIds:[]}));
    localStorage.setItem('polio.workspace.connected.v2',JSON.stringify({activeId:'gone',secondaryId:null}));
  });
  await page.goto((process.argv[2] || process.env.BASE_URL || 'http://127.0.0.1:3000')+'/workspace',{waitUntil:'domcontentloaded',timeout:90000});
  await page.locator('[data-agents-left]').waitFor({timeout:20000});
  await page.getByText('This system is disabled.',{exact:false}).waitFor();
  await page.getByRole('button',{name:/Show C-Panel|◧ C-Panel/}).first().click();
  await page.locator('[data-agents-left]').waitFor({state:'detached'});
  await page.getByText('Show C-Panel',{exact:false}).first().click();
  await page.locator('[data-agents-left]').waitFor();
  await page.getByRole("button",{name:/Ring$/}).click();
  const ring = page.getByText(/Orbital Fan Ring/).locator("..");
  assert.ok(await ring.evaluate(el=>el.offsetWidth >= 680 && el.scrollHeight >= 470));
  assert.ok(await ring.evaluate(el=>el.getBoundingClientRect().left >= el.parentElement.getBoundingClientRect().left));
  const draft = page.getByPlaceholder(/Queue parallel task/);
  await draft.fill("Keep this draft");
  await draft.press("Enter");
  await page.getByText(/Could not confirm/).waitFor();
  assert.equal(await draft.inputValue(),"Keep this draft");
  if (process.env.WORKSPACE_SCREENSHOT) {
    await page.getByText(/Deck$/).first().click();
    await page.screenshot({path:process.env.WORKSPACE_SCREENSHOT});
  }
  await page.evaluate(()=>window.__agents.closeDock());
  await page.locator('[data-agents-left]').waitFor({state:'detached',timeout:3000});
  await page.evaluate(()=>window.__agents.openDock());
  await page.getByText('Dual',{exact:false}).last().click();
  await page.getByText('This system is disabled.',{exact:false}).nth(1).waitFor();
  assert.equal(await page.locator('select:has(option[value="pc-benchmark-hud"])').inputValue(),'pc-benchmark-hud');
  const live = await browser.newPage({viewport:{width:1390,height:990}});
  await mockSessions(live);
  await live.addInitScript(()=>{
    window.SpeechRecognition = class {
      start(){window.recognition=this}
      abort(){this.aborted=true}
    };
  });
  live.on("pageerror", e => errors.push(e.message));
  let metrics = {totalCpuPct:null,ramPct:50,totalProcesses:200,totalRamMB:16000,usedRamMB:8100,worthyProcs:2,worthyRamMB:123};
  await live.route("http://127.0.0.1:47821/**", r=>r.abort());
  await live.route("http://127.0.0.1:47829/**", r=>r.fulfill({json:{ok:true,metrics,benchmark:{completedRuns:2,history:[null]}}}));
  await live.addInitScript(()=>{
    localStorage.setItem("polio.workspace.connected.v2",JSON.stringify({layout:"dual",cpanelOpen:false}));
  });
  await live.goto(page.url(),{waitUntil:"domcontentloaded"});
  const simulated = live.getByText("Capture Simulated After");
  const after = live.getByText("Capture Optimized (After)");
  const baseline = live.getByText("Capture Baseline (Before)");
  await live.getByText(/Preview telemetry/).waitFor();
  await baseline.click();
  await simulated.click();
  assert.ok(await simulated.isDisabled());
  await live.waitForFunction(()=>document.querySelector('[data-testid="pc-benchmark-hud"]').innerText.includes("211"));
  assert.equal(await live.getByText(/^[-]0%?$/).count(),0);
  metrics.totalCpuPct = 11;
  await after.waitFor();
  assert.ok(await after.isDisabled(),"preview must not become live baseline");
  await live.getByText(/Live feed from PC Control Center/).waitFor();
  const cpuPath = live.getByTestId("pc-benchmark-hud").locator("svg path").first();
  assert.ok((await cpuPath.getAttribute("d")).split("L").length <= 2, "live graph excludes preview samples");
  await baseline.click();
  metrics.usedRamMB -= 1;
  metrics.totalProcesses -= 1;
  await live.waitForFunction(()=>document.body.innerText.includes("199"));
  await after.click();
  await live.waitForFunction(()=>JSON.parse(localStorage.getItem("polio.builder.pcBenchmark.v1.live")).history[0]?.delta.ramSavedMB === 1);
  assert.ok(await after.isDisabled());
  await live.getByText("Reset",{exact:true}).click();
  await live.getByText("Customize / Remove Tiles").click();
  await live.getByText(/Rotate Right/).click();
  await live.getByText("Android Auto Emulator",{exact:true}).click();
  await live.getByTitle("Builder Agents & Voice",{exact:true}).click();
  await live.getByText("Check agent status",{exact:true}).click();
  await live.getByText(/Tap to Speak/).click();
  await live.getByText("Reset Defaults").click();
  assert.ok(await live.evaluate(()=>window.recognition.aborted));
  await live.evaluate(()=>window.recognition.onresult({results:[[{transcript:"stale result"}]]}));
  await live.getByText(/Tap to Speak/).waitFor();
  assert.equal(await live.getByText(/Draft prompt/).count(),0);
  await live.getByRole("button",{name:/Press .*?/}).waitFor();
  const screen = live.getByTestId("bmw-540i-screen");
  assert.equal(await screen.locator(":scope > div").first().evaluate(el=>getComputedStyle(el).overflowX),"auto");
  metrics.totalCpuPct = null;
  await simulated.waitFor();
  await live.getByText(/Preview telemetry/).waitFor();
  assert.ok(await simulated.isDisabled());
  await screen.getByText("218 procs",{exact:true}).waitFor();
  await screen.getByText("Home \u00b7 14 min",{exact:true}).nth(1).waitFor();
  await live.getByText("Check agent status",{exact:true}).click();
  await live.getByText(/BMW 540i Screen .*$/).first().click();
  await live.getByText(/Close Map/).click();
  await live.getByText(/Draft prompt .*Check agent status/).waitFor();
  await live.getByText(/Flag$/).first().click();
  const note = live.getByPlaceholder(/problematic/);
  await note.fill("test flag");
  await note.press("Enter");
  await live.getByText(/Flag$/).first().click();
  assert.equal(await note.inputValue(),"test flag");
  await note.press("Escape");
  assert.equal(await note.count(),0);
  if (process.env.QA_SCREENSHOT) {
    await live.setViewportSize({width:1890,height:1050});
    await live.getByText("Done Customizing").click();
    await live.screenshot({path:process.env.QA_SCREENSHOT});
  }
  assert.deepEqual(errors,[]);
  console.log('Workspace panel, saved state and disabled splits passed');
} finally { await browser.close(); }
