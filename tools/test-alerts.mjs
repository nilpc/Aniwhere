import assert from "node:assert/strict";
import {assess} from "./alerts.mjs";
const services=["db healthy","api healthy","web healthy","media healthy"];
const check=(recent={},jobs={},media=90,db=90,healthy=services)=>
  assess(healthy,{recent,jobs},media,db);
assert.deepEqual(check({player_stall_ms:900,viewer_denied:10,viewer_ok:41},{},15,15),[]);
assert.deepEqual(check({player_slow:1,player_startup:100,player_startup_ms:100000}),["playback"]);
assert.deepEqual(check({player_stall_ms:901,media_denied:9,media_limited:1,media_ok:40}),
  ["rebuffering","media denials"]);
assert.deepEqual(check({viewer_failure:1,player_failure:1},{stalled:1},14,12,services.slice(1)),
  ["db","publisher","media storage","database storage","playback","viewer errors"]);
assert.deepEqual(check({}, {failed:1}),["publisher"]);
assert.deepEqual(check(),[]);
console.log("Health, storage, publishing, playback, rebuffer, denial and error alert simulations passed");
