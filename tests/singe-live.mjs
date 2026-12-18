import {chromium} from "playwright-core";
import assert from "node:assert/strict";
const base=process.argv[2]||"http://127.0.0.1:3856";
const browser=await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const page=await browser.newPage({viewport:{width:1320,height:900}});
const errors=[];
page.on("pageerror",e=>console.log("page",e.message));
page.on("console",m=>{if(/shader error|validate_status|gl_invalid/i.test(m.text()))errors.push(m.text())});
await page.route("**/*",r=>r.request().method()==="GET"&&r.request().url().startsWith(base+"/")?r.continue():r.request().method()==="GET"?r.abort():r.fulfill({json:{ok:true}}));
try {
  await page.goto(base+"/builder",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>{if(window.__floatModels?.view)return true;window.__home?.leave?.();return false});
  await page.evaluate(base=>window.__floatModels.sandbox([{name:"Cinder",url:base+"/singe/cinder_singe.glb",ext:"glb"}]),base);
  const click=async s=>page.locator(s).first().evaluate(el=>el.click());
  await click("[data-sandui-foot-interfaces]");
  await click('[data-sandui-open="singe"]');
  const lab=page.locator("[data-singe]");
  const button=name=>lab.getByRole("button",{name,exact:true});
  const ready=()=>lab.getByText("Click anywhere",{exact:false}).waitFor();
  const seek=async n=>lab.getByLabel("Time").evaluate((el,n)=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,n);
    el.dispatchEvent(new Event("input",{bubbles:true}));
  },n);
  const shot=async name=>{await page.waitForTimeout(350);await lab.screenshot({path:"../singe-check/"+name+".png"})};
  await ready();
  await shot("start");
  const b=await lab.locator("canvas").boundingBox();
  for(const [name,y] of [["Zombie",.21],["Villager",.77]]){
    if(name==="Villager"){await button(name).click(); await ready(); await button("Incinerate").click()}
    await page.mouse.click(b.x+b.width*.5,b.y+b.height*y);
    await lab.getByText(/Burning|Singed|· Ash/).first().waitFor({timeout:5000});
    await seek(.65);
    console.log(name,await lab.innerText());
    await shot(name);
    await seek(name==="Zombie"?2.6:4.8);
    await shot(name+"-end");
    await button("Replay").click();
    await button("Pause").click();
    await button("Reset").click();
    await ready();
  }
  await click('[data-sandui-window-close="singe"]');
  await lab.waitFor({state:"detached"});
  assert.deepEqual(errors,[]);
  console.log("Passed");
} finally {
  if(errors.length) console.log(errors[0]);
  await page.screenshot({path:"../singe-check/screen.png"});
  await browser.close();
}
