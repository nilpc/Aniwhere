import assert from "node:assert/strict";
import { hashPassword, matches, sessionDigest, newToken, validState } from "../apps/api/src/account.ts";
import { connect } from "../apps/web/public/viewer.js";
const password = "local testing only";
const encoded = await hashPassword(password);
assert.equal(await matches(password, encoded), true);
assert.equal(await matches("wrong password", encoded), false);
assert.equal(await matches(password), false);
assert.notEqual(sessionDigest(newToken()), sessionDigest(newToken()));
assert.ok(validState({ saved: [1, 10], progress: { 5: 7.1 }, captions: true, finished: [2] }));
for (const input of [{progress:{5:15}}, {progress:{10:3}}, {saved:[1,1]},
  {autoNext:"true"}, {finished:[11]}, {volume:3}, {viewer_id:2}, {saved:[-1]}])
  assert.equal(validState(input), false);
const writes = [];
const profiles = [0,1,2].map(slot => ({slot, revision:0, state:{}}));
let warning = "";
globalThis.document = {
  querySelector: () => null,
  getElementById: () => ({ set textContent(text) { warning = text; }, remove() { warning = ""; } }),
};
globalThis.fetch = async (_, req) => {
  const body = JSON.parse(req.body);
  if (body.action === "load") return Response.json({username:"demo", profiles});
  writes.push(body);
  const row = profiles[body.slot];
  if (row.revision !== body.revision) return new Response(null, {status:409});
  row.state = body.state;
  return Response.json({revision: ++row.revision});
};
const first = await connect(), stale = await connect();
const settle = () => new Promise(resolve => setImmediate(resolve));
first.write(0, "progress", {5:4});
first.write(0, "captions", true);
first.write(1, "progress", {5:2});
await settle();
assert.equal(writes.length, 2);
assert.equal(profiles[0].state.captions,true);
assert.equal(profiles[1].state.progress[5],2);
first.write(0,"progress",{5:8});
await settle();
assert.equal(profiles[0].revision,2);
stale.write(0,"progress",{5:1});
await settle();
assert.match(warning,/changed elsewhere/);
const afterConflict = writes.length;
stale.write(0, "progress", {5:3});
stale.write(2, "saved", [5]);
await settle();
assert.deepEqual(writes.slice(afterConflict).map(row => row.slot), [2]);
assert.deepEqual(profiles[2].state.saved, [5]);
assert.equal(profiles[0].state.progress[5], 8);
const secondDevice = await connect();
assert.deepEqual(secondDevice.read(0,"progress",{}),{5:8});
assert.deepEqual(secondDevice.read(2,"progress",{}),{});
const transport = globalThis.fetch;
let attempts = 0;
globalThis.fetch = async (url, req) => {
  if (++attempts === 1) return new Response(null, {status:503});
  return transport(url, req);
};
secondDevice.write(1, "progress", {5:3});
await settle();
secondDevice.write(1, "progress", {5:6});
await new Promise(resolve => setTimeout(resolve, 650));
assert.equal(attempts, 2);
assert.deepEqual(profiles[1].state.progress, {5:6});
console.log("Password verification, snapshot validation, coalesced saves, isolated profiles and stale-write handling passed (mock transport)");
