// Covers: src/features/hub/uiStudio/universalUi.ts
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import * as ui from "../src/features/hub/uiStudio/universalUi.ts";

const base = "C:/Users/Josh/Documents/LanternLive/mc-allin/src/client/java/com/sparky/lanternring/client/";
function screen(path, fallback) {
  const file = base + path + ".java";
  console.log(path, existsSync(file) ? "local Java" : "portable fixture");
  return ui.importMinecraftJavaScreen(existsSync(file) ? readFileSync(file, "utf8") : fallback);
}
const ring = screen("RingTuningScreen", `class RingTuningScreen extends Screen {
  protected void init() {
    int x = 161, y = 34;
    EditBox box = new EditBox(font, x+18, y, 40, 20, label(entry));
    addRenderableWidget(Button.builder(Component.literal("-"), b -> { entry.nudge(-1); }).bounds(x,y,16,20).build());
    addRenderableWidget(box);
    addRenderableWidget(Button.builder(Component.literal("+"), b -> { entry.nudge(1); }).bounds(x+60,y,16,20).build());
    addRenderableWidget(Button.builder(Component.translatable("gui.done"), b -> onClose()).bounds(width/2+54,y,92,20).build());
  }
}`);
assert.equal(ring.source, "minecraft_java");
for (const label of ["-", "+", "Done"]) assert.ok(ring.widgets.some(w => w.kind === "button" && w.label === label));
assert.ok(ring.widgets.some(w => w.kind === "input"));
const moon = screen("moon/MoonScreen", `class MoonScreen extends Screen {
  protected void init() {
    int left=12, top=24, row=22, h=20;
    for (int i=0; i<world.size(); i++) addRenderableWidget(new Slider(left, top+i*row,h,world.get(i)));
    addRenderableWidget(Button.builder(Component.literal("Back to the usual"), b -> {}).bounds(left,200,180,20).build());
  }
  private static final class Slider extends AbstractSliderButton {
    Slider(int x, int y, int h, Entry entry) { super(x,y,180,h,Component.empty(),0); }
  }
}`);
assert.ok(moon.widgets.some(w => w.label === "Back to the usual"));
assert.ok(moon.widgets.filter(w => w.kind === "slider").length >= 2);
const sample = ui.importMinecraftJavaScreen(`class Example extends Screen {
  protected void init() {
    addRenderableWidget(Button.builder(Component.literal("Go"), b -> onClose()).pos(12,20).size(90,20).build());
    g.drawString(font,"Title",12,10,0xffffffff);
  }
}`);
assert.deepEqual(sample.widgets.map(w=>w.label),["Go","Title"]);
assert.equal(sample.widgets[0].rect[2], 90/480);

const html = ui.importHtmlCssUi(`<style>.go {color:#abcdef}</style>
<section style="width:800px;height:400px"><h2>Display</h2><div>
<label>Name</label><input placeholder="Name"><input type="range">
<select><option>Wide</option><option>Small</option></select>
<button class="go" style="position:absolute;left:80px;top:40px;width:200px;height:40px;background:#123456">Go</button>
</div></section>`);
for (const k of ["panel","label","input","slider","list","button"]) assert.ok(html.widgets.some(w=>w.kind===k),k);
const go = html.widgets.find(w=>w.label==="Go");
assert.equal(go.style.fg,"#abcdef");
assert.equal(go.style.bg,"#123456");
assert.equal(go.rect[2],0.25);
assert.deepEqual(html.widgets.find(w=>w.kind==="list").items,["Wide","Small"]);
const umg = ui.importGenericUiJson({DesignSize:{X:800,Y:400},WidgetTree:{RootWidget:{
  Class:"CanvasPanel", Slots:[{LayoutData:{Offsets:{Left:80,Top:40,Right:160,Bottom:40}},
    Content:{Class:"Button",Name:"Apply",Properties:{Text:"Apply"}}}]
}}});
assert.equal(umg.source,"unreal_umg");
assert.deepEqual(umg.widgets.find(w=>w.kind==="button").rect,[.1,.1,.2,.1]);
assert.equal(ui.importGenericUiJson({Widgets:[{Class:"Slider",Name:"Volume"}]}).widgets[0].kind,"slider");
assert.equal(ui.importGenericUiJson('[{"type":"button","x":0.1,"y":0.2,"w":0.3,"h":0.1}]').widgets[0].kind,"button");
assert.throws(()=>ui.importGenericUiJson("{"));

let doc = ui.createEmptyDoc("Demo","builder",1000,500);
doc = ui.addWidget(doc,"button",{id:"a",rect:[.1,.1,.2,.1]});
doc = ui.addWidget(doc,"label",{id:"b",rect:[.5,.5,.2,.1]});
const before = JSON.stringify(doc);
const moved = ui.moveWidget(doc,"a",.014,.037,10);
assert.deepEqual(moved.widgets[0].rect,[.11,.14,.2,.1]);
assert.deepEqual(ui.moveWidget(doc,"a",10,-10).widgets[0].rect,[.8,0,.2,.1]);
assert.deepEqual(ui.resizeWidget(doc,"a",[.1,.1,.214,.117],10).widgets[0].rect,[.1,.1,.21,.12]);
assert.equal(ui.magneticAlign(doc,"a",[.299,.2,.2,.1]).rect[0],.3);
const locked = ui.updateWidget(doc,"a",{locked:true});
assert.equal(ui.moveWidget(locked,"a",1,1),locked);
const grouped = ui.groupWidgets(doc,["a","b"],"pair");
assert.equal(ui.moveWidget(grouped,"a",.1,0).widgets[1].rect[0],.6);
assert.ok(ui.ungroupWidgets(grouped,"pair").widgets.every(w=>!w.groupId));
const copy = ui.duplicateWidget(doc,"a");
assert.equal(copy.widgets.length,3);
assert.deepEqual(ui.deleteWidget(copy,copy.widgets[2].id),doc);
for (const dir of ["up","front","back","down"]) {
  const z = ui.reorderZ(doc,["up","front"].includes(dir)?"a":"b",dir);
  assert.ok(z.widgets.find(w=>w.id==="a").z > z.widgets.find(w=>w.id==="b").z);
}
const history = ui.applyOp(ui.createHistory(doc),moved);
assert.equal(ui.undo(history).present,doc);
assert.equal(ui.redo(ui.undo(history)).present,moved);
assert.equal(ui.canRedo(ui.applyOp(ui.undo(history),copy)),false);
assert.equal(JSON.stringify(doc),before);

assert.ok(ui.UI_STUDIO_PRESETS.length>=2);
for (const {doc:d} of ui.UI_STUDIO_PRESETS) {
  const java = ui.exportMinecraftScreenJava(d);
  const page = ui.exportHtmlCss(d);
  const tree = JSON.parse(ui.exportUnrealUmgJson(d));
  assert.equal(tree.WidgetTree.RootWidget.Class,"CanvasPanel");
  assert.ok(tree.WidgetTree.RootWidget.Children.length);
  assert.match(page,/<!doctype html>/i);
  if (d.widgets.some(w=>w.kind==="button")) {
    assert.match(java,/addRenderableWidget\(Button.builder/);
    assert.match(java,/drawString\(g,/);
    assert.match(page,/<button /);
    assert.ok(ui.importMinecraftJavaScreen(java,undefined,{useDescriptor:false}).widgets.some(w=>w.kind==="button"));
  }
  const fields = d => d.widgets.map(({id,kind,label,rect,pin,action,parentId})=>({id,kind,label,rect,pin,action,parentId}));
  for (const round of [ui.importGenericUiJson(ui.exportBuilderLayoutJson(d)),ui.importMinecraftJavaScreen(java),ui.importHtmlCssUi(page),ui.importGenericUiJson(tree)]) {
    assert.deepEqual(fields(round),fields(d),round.source);
  }
}
console.log("Universal UI passed all import, editing, history and round-trip checks.");
