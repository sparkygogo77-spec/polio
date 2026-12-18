// Doctor Doom sandbox. Use a disposable context and intercept all messages and votes.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const origin = new URL(process.argv[2]).origin, out = process.argv[3];
if (out) mkdirSync(out, {recursive:true});
const browser = await chromium.launch({args:["--enable-gpu","--use-angle=d3d11","--ignore-gpu-blocklist"]});
const page = await browser.newPage({ viewport:{width:1366,height:768}, serviceWorkers:"block" });
const failures = [], writes = [];
page.setDefaultTimeout(30000);
page.on("pageerror", e => { failures.push(e.message); console.log(e.message.slice(0,300)); });
page.on("console", m => {if(/Shader Error|VALIDATE_STATUS/.test(m.text())) failures.push(m.text().slice(0,300));});
page.on("response", r => {if (r.url().includes(".glb") || r.status() >= 500) console.log(r.status(),r.url().slice(0,140));});
await page.route("**/*", route => {
  const req = route.request();
  if(!["GET","HEAD"].includes(req.method())) { writes.push(req.method()); return route.abort(); }
  return new URL(req.url()).origin === origin ? route.continue() : route.abort();
});
const shot = async name => { if (out) await page.screenshot({path:out+"/"+name+".jpg",quality:84,timeout:10000}); };
const lab = page.locator("[data-doom-lab]");
const button = name => lab.getByRole("button",{name,exact:true});
const click = name => button(name).click();
const meter = lab.locator("[data-depth]");
const ready = () => lab.locator("canvas").waitFor().then(()=>lab.getByText("Loading armour…").waitFor({state:"hidden"}));
const open = async query => page.goto(origin+"/builder?sandbox="+query,{waitUntil:"domcontentloaded",timeout:90000});
try {
  if(!process.env.ONLY_WILD) {
    await open("doom");
    await ready();
    await page.waitForTimeout(1100);
    await shot("start");
    for (const [i,topic] of ["gauntlet","twin","sphere","nova"].entries()) {
      if (i) { await click("Reset range"); await ready(); }
      await lab.locator("[tabindex='0']").first().focus();
      await page.keyboard.press(String(i+1));
      await lab.locator('[data-rate-doom="'+topic+'"]').waitFor();
      const box = await lab.locator("canvas").boundingBox();
      await page.mouse.move(box.x+box.width*0.65,box.y+box.height*0.42);
      await page.waitForTimeout(400);
      await page.mouse.down();
      await page.waitForTimeout([850,850,1500,2200][i]);
      await shot(topic);
      await page.mouse.up();
      await page.waitForFunction(()=>Number(document.querySelector("[data-broken]")?.dataset.broken)>0,null,{timeout:8000});
      if (i<2) assert.equal(Number(await meter.getAttribute("data-depth")), i===0?34:41);
      console.log(topic,"broken",await meter.getAttribute("data-broken"));
      await page.waitForTimeout(500);
      await shot(topic+"-after");
    }
    await click("Physics");
    await lab.locator('[data-rate-pip="8"]').click();
    await lab.locator('[data-rate-score="8"]').waitFor();
    await click("Overall");
    assert.equal(await lab.locator("[data-rate-score]").getAttribute("data-rate-score"),"");
    await page.reload({waitUntil:"domcontentloaded"});
    await ready();
    await lab.locator("[tabindex='0']").first().focus();
    await page.keyboard.press("4");
    await lab.getByRole("button",{name:/^Physics/}).click();
    await lab.locator('[data-rate-score="8"]').waitFor();
    await click("Mask view");
    await page.waitForTimeout(800);
    await shot("mask");
    await click("Suit off");
    await page.waitForTimeout(1050);
    await shot("off");
    await click("Suit on");
    await page.waitForTimeout(800);
    await click("Fly");
    await button("Land").waitFor();
    await page.keyboard.down("Space");
    await page.waitForTimeout(850);
    await page.keyboard.up("Space");
    await shot("flight");
    await click("0.3× Slow motion");
    await click("Close Doom");
    await lab.waitFor({state:"detached"});
    console.log("Mask, suit, flight, slow motion, close and separate scores across reload passed");
  }
  await page.evaluate(() => localStorage.clear()).catch(()=>{});
  await open("wild&seed=678230662");
  await page.waitForFunction(()=>window.__floatModels?.list().some(m=>{
    const s=window.__floatModels.sandboxState(m.id);
    return s?.mainAt && Object.keys(s.guests??{}).length===4 && window.__floatModels.engine(m.id)?.drawn>2;
  }),null,{timeout:90000,polling:500});
  await page.waitForTimeout(1800);
  await shot("wild");
  await page.locator("[data-sandui-foot-interfaces]:visible").first().click();
  await page.locator('[data-sandui-open="doom"]:visible').first().click();
  await ready();
  await click("Close Doom");
  await lab.waitFor({state:"detached"});
  await page.locator("[data-sandui-foot-interfaces]:visible").first().waitFor();
  console.log("Opened Doctor Doom from Interfaces and returned to the world");
  console.log("Creature world rendered with four guests. Intercepted writes",writes.length);
  const id=await page.evaluate(()=>window.__floatModels.list().find(m=>window.__floatModels.sandboxState(m.id)?.mainAt).id);
  const F=(fn,...args)=>page.evaluate(([fn,args])=>window.__floatModels[fn](...args),[fn,[id,...args]]);
  await page.locator("[data-model-game]:visible").first().evaluate(b=>b.click());
  await page.waitForFunction(i=>!!window.__floatModels.playHand(i),id);
  const doom=async()=> (await F("playHand"))?.doom;
  for(let i=0;i<12 && !(await doom());i++) {await F("playSlot",0);await page.waitForTimeout(350);}
  const m=(await F("sandboxState")).mainAt, y=(await F("flyState"))?.pos?.[1]??m[1]+1.62;
  for(const [i,key] of ["gauntlet","twin","sphere","nova"].entries()) {
    if(i) await F("playKey","KeyR");
    await F("playPlace",m[0]+14,y+(i?9:2),m[m.length-1]+6+i*18,Math.PI/2,i?-0.9:-0.68);
    await page.waitForTimeout(600);
    const before=await doom();
    assert.equal(before?.power,key);
    await F("playAttack",true);
    await page.waitForTimeout(i<2?1300:2400);
    const held=await doom();
    await shot("play-"+key);
    await F("playAttack",false);
    await page.waitForTimeout(280);
    const after=await doom();
    console.log("Play",key,"beam",held.beam,"charge",held.charge,"cut start/end",before.cut,after.cut,"broke",after.broke-before.broke,"burst",after.bursts,"shots",after.shots,"fired",after.fired);
    assert.ok(i<2 ? held.beam : held.charge>0);
  }
  assert.deepEqual(failures,[]);
} catch (e) {
  console.log(await page.evaluate(()=>[location.href,document.body.innerText.slice(-450),window.__floatModels?.list().map(m=>m.name)]).catch(()=>null));
  await shot("failure").catch(()=>{});
  throw e;
} finally { await browser.close(); }
