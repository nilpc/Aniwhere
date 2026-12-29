import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { Writable } from "node:stream";
import { finished } from "node:stream/promises";
import { serveClip } from "./clip.mjs";

const dir = "apps/web/public/media/";
const mp4 = readFileSync(dir + "neon-ronin.mp4");
const playlist = readFileSync(dir + "neon-ronin.m3u8", "utf8");
const probe = process.env.FFPROBE || (process.platform === "win32"
  ? "apps/web/node_modules/@remotion/compositor-win32-x64-msvc/ffprobe.exe"
  : "ffprobe");

async function request(range, method = "GET") {
  const chunks = [];
  const res = new Writable({ write(chunk, encoding, done) { chunks.push(chunk); done(); } });
  const headers = {};
  res.setHeader = (key, value) => { headers[key] = value; };
  res.writeHead = (code, values) => { res.statusCode = code; Object.assign(headers, values); };
  serveClip({ headers: {range}, method }, res);
  await finished(res);
  return { status: res.statusCode || 200, body: Buffer.concat(chunks), headers };
}
const ranges = [...playlist.matchAll(/(\d+)@(\d+)/g)];
assert.equal(ranges.length, 6);
let init;
let offset = 0;
for (const [, length, from] of ranges) {
  assert.equal(+from, offset);
  offset += +length;
  const result = await request("bytes=" + from + "-" + (offset - 1));
  assert.equal(result.status, 206);
  assert.equal(result.headers["Content-Range"], "bytes " + from + "-" + (offset - 1) + "/" + mp4.length);
  assert.deepEqual(result.body, mp4.subarray(+from, offset));
  if (!init) { init = result.body; continue; }
  const info = JSON.parse(execFileSync(probe, [
    "-v", "error", "-select_streams", "v:0", "-count_frames", "-show_entries",
    "stream=nb_read_frames,codec_name,width,height,start_time", "-of","json", "pipe:0",
  ], {input: Buffer.concat([init, result.body])})).streams[0];
  assert.equal(info.codec_name, "h264");
  assert.equal(+info.nb_read_frames, 90);
  assert.equal(info.width, 960);
  assert.equal(info.height, 540);
  console.log("Decoded 90 frames at", info.start_time);
}
assert.equal((await request("bytes=999999999-")).status, 416);
assert.equal((await request("bytes=8-3")).status, 416);
assert.deepEqual((await request("bytes=-48")).body, mp4.subarray(-48));
assert.deepEqual((await request("bytes=0-")).body, mp4);
assert.equal((await request(undefined, "HEAD")).headers["Content-Length"], mp4.length);
assert.ok(readFileSync("Aniwhere.html", "utf8").includes(mp4.toString("base64")));
console.log("HTTP byte ranges, seekable MP4 and embedded offline copy passed");
