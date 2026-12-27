import { chromium } from "playwright-core";
const out=process.argv[2];
const b=await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const errs=[];
const p=await (await b.newContext({viewport:{width:1360,height:820}})).newPage();
p.on("pageerror",e=>errs.push(String(e)));p.on("console",m=>{if(m.type()==="error")errs.push(m.text().slice(0,300))});
await p.goto("http://localhost:3417/circuits",{waitUntil:"domcontentloaded",timeout:40000});
await p.waitForSelector("[data-circuits-canvas] canvas",{timeout:40000});
await p.waitForTimeout(2500);await p.screenshot({path:out+"/s-divider.png"});
for(const id of ["rc","lc","dipole"]){await p.click(`[data-circuits-preset=${id}]`);await p.waitForTimeout(id==="lc"?2700:2200);await p.screenshot({path:`${out}/s-${id}.png`});}
console.log("errs",errs);
await b.close();
