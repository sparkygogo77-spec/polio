import { test } from "node:test";
import assert from "node:assert/strict";
import { byChat, catalog, destinations } from "../src/features/previews/catalog.ts";

const thread = "12345678-1234-4444-8888-000000000000";
const row = {id:"example", thread, url:"http://127.0.0.1:3917/preview", build:"build-123abc",
  name:"Example sandbox",update:"Try the new mob",at:"2026-01-01T00:00:00Z"};

test("the gallery accepts only registered local page destinations", () => {
  const urls = [
    "https://example.org/builder","http://localhost:3456/","http://127.0.0.1:47821/","http://127.0.0.1:80/",
    "http://127.0.0.1:4000/api/health","http://127.0.0.1:4000/admin","http://127.0.0.1:4000/../builder",
    "http://127.0.0.1:3917/preview?token=abc","http://127.0.0.1:4000/preview?view=https://example.org",
    "http://127.0.0.1:3917/preview#abc","http://127.0.0.1:3333@elsewhere.invalid/",
  ];
  for (const url of urls) assert.deepEqual(catalog({items:[{...row,url}]}),[],url);
  assert.throws(()=>catalog(null));
  const [valid]=catalog({items:[{...row,notes:"private"},row]});
  assert.equal("notes" in valid,false);
  assert.deepEqual(destinations(valid).map(([v])=>v),["Sandbox","Builder","New mob","Singed"]);
  assert.ok(destinations(valid).every(([,url])=>new URL(url).origin === new URL(row.url).origin));
});

test("own chat grouping survives a port change and standalone pages keep their own controls", () => {
  const standalone = {...row,id:"example-two",url:"http://127.0.0.1:42969/Original-abilities.html"};
  const other={...row,thread:"aaaaaaaa-1111-2222-3333-444444444444",id:"another",url:"http://127.0.0.1:3928/builder?sandbox=doom"};
  const groups=byChat(catalog({items:[row,other,standalone]}));
  assert.deepEqual(groups.map(g=>g.length),[2,1]);
  assert.deepEqual(destinations(groups[0][1]),[["Preview",standalone.url]]);
  assert.deepEqual(destinations(groups[1][0]),[["Builder",other.url]]);
});
