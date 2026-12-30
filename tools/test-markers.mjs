import assert from "node:assert/strict";
import {markers, releaseMedia, seekTime} from "../apps/web/components/playback.ts";

assert.equal(seekTime(-10,15),0);
assert.equal(seekTime(7,15),7);
assert.equal(seekTime(18,15),14.9);
assert.ok(seekTime(15,14.999999)<14.999999);

const item = {introStart:0, introEnd:3, creditsStart:12, duration:15};
for (const [time,intro,credits] of [
  [-1,false,false], [0,true,false], [2.999,true,false], [3,false,false],
  [11.999,false,false], [12,false,true], [15,false,true], [15.001,false,false],
]) assert.deepEqual(markers(item,time),{intro,credits});
for (const data of [{introStart:null},{introStart:-1},{introStart:3},{introEnd:0},
  {introEnd:null},{introEnd:14},{introEnd:16}]) {
  assert.equal(markers({...item,...data},1).intro,false);
}
for (const creditsStart of [0,15,16,null]) assert.equal(markers({...item,creditsStart},15).credits,false);

const calls = [], controller = new AbortController();
const video = Object.assign(new EventTarget(), {
  pause() {calls.push("pause"); this.dispatchEvent(new Event("pause"));},
  removeAttribute(name) {calls.push("remove " + name);},
  load() {calls.push("load");},
});
video.addEventListener("pause",()=>calls.push("stale listener"),{signal:controller.signal});
const hls = {destroy() {calls.push("destroy");}};
releaseMedia(video,controller,hls);
releaseMedia(video,controller,hls);
assert.deepEqual(calls,["destroy","pause","remove src","load"]);
calls.length=0;
releaseMedia(video,new AbortController());
assert.deepEqual(calls,["pause","remove src","load"]);
console.log("Intro and credits boundaries, invalid markers, native cleanup and one-time HLS disposal passed");
