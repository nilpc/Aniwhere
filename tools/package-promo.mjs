import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const web = fileURLToPath(new URL("../apps/web/", import.meta.url));
const ffmpeg = process.env.FFMPEG || (process.platform === "win32"
  ? web + "node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe"
  : "ffmpeg");
const dir = web + "public/media/";
mkdirSync(dir, {recursive: true});
// The original promo is exactly 450 frames. Each fragment starts on an IDR.
execFileSync(ffmpeg, [
  "-v","error","-y","-i",web + "out/neon-ronin.mp4","-an",
  "-c:v","libx264","-pix_fmt","yuv420p","-crf","18","-g","90","-bf","0",
  "-sc_threshold","0","-movflags","+empty_moov+frag_keyframe+default_base_moof",
  dir + "neon-ronin.mp4",
]);
const data = readFileSync(dir + "neon-ronin.mp4");
const offsets = [];
for (let pos = 0; pos < data.length;) {
  const size = data.readUInt32BE(pos);
  if (size < 8 || pos + size > data.length) throw Error("Invalid MP4 box");
  const type = data.toString("ascii", pos + 4, pos + 8);
  if (type === "moof" || type === "mfra") offsets.push(pos);
  pos += size;
}
if (offsets.length !== 6) throw Error("Expected five media fragments and a seek index");
const manifest = [
  "#EXTM3U", "#EXT-X-VERSION:7", "#EXT-X-TARGETDURATION:3",
  "#EXT-X-PLAYLIST-TYPE:VOD", "#EXT-X-INDEPENDENT-SEGMENTS",
  `#EXT-X-MAP:URI="neon-ronin.mp4",BYTERANGE="${offsets[0]}@0"`,
];
for (let i = 0; i < 5; i++) {
  manifest.push("#EXTINF:3.000,", `#EXT-X-BYTERANGE:${offsets[i+1]-offsets[i]}@${offsets[i]}`, "neon-ronin.mp4");
}
writeFileSync(dir + "neon-ronin.m3u8", [...manifest,"#EXT-X-ENDLIST",""].join("\n"));
