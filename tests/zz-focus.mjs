import { builder, F, FEED, open, ROUNDS, takesOf } from "./lib/c117-w2-live.mjs";
const at=new Date().toISOString(),W="neon_mob_villager_wizard_v3";
FEED.iterations=[...ROUNDS,{id:"c117-wiz",title:"W",view:"model",kind:"model",createdAt:at,updatedAt:at,at,chosen:"A",options:[{key:"A",title:"A",label:W,model:W,glb:`C:/Users/Josh/Documents/LanternLive/exp-mob/${W}.glb`}]}];
const {browser,page}=await open(); await builder(page,"http://localhost:3571");
await F(page,"sandbox",takesOf(ROUNDS[1]).slice(0,1));
await page.waitForFunction(()=>{const v=window.__floatModels.selection().view;return v&&window.__floatModels.world(v)},null,{timeout:60000});
await page.evaluate(()=>{window.L=[];let w="";setInterval(()=>{const s=window.__floatModels?.selection?.(),n=window.__floatModels?.sandboxNow?.();const k=JSON.stringify([s?.focus?.name,s?.focus?.id,n?.selected,n?.guests]);if(k!==w){w=k;window.L.push([Math.round(performance.now()),k])}},4);window.__home.open()});
await page.locator("[data-home-model='c117-wiz:A']").click({noWaitAfter:true}); await page.waitForTimeout(12000);
console.log((await page.evaluate(()=>window.L)).join("\n")); await browser.close();
