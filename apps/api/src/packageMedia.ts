import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync} from "node:fs";

export type Job = {
  key:string; titleId:number; season:number; number:number;
  source:string; captions:string; audio:"source"|"silence"|string;
  introStart:number; introEnd:number; creditsStart:number;
};

export function input(name:string) {
  if (!/^(fixtures\/)?[a-zA-Z0-9_-]+\.(json|mp4|wav|vtt)$/.test(name)) throw Error("Invalid input name");
  const path = realpathSync("/input/"+name);
  if (!path.startsWith("/input/") || !statSync(path).isFile()) throw Error("Invalid input");
  return path;
}

function ffmpeg(...args:string[]) {
  execFileSync("ffmpeg",["-nostdin","-v","error","-xerror","-protocol_whitelist","file,pipe",...args],
    {timeout:900000,stdio:"pipe"});
}

function probe(path:string) {
  return JSON.parse(execFileSync("ffprobe",["-v","error","-protocol_whitelist","file",
    "-show_entries","format=duration:stream=codec_type,codec_name,height","-of","json",path],
    {encoding:"utf8",timeout:30000}));
}

function validateCues(text:string,duration:number) {
  const [header,...cues] = text.replace(/\r/g,"").trim().split(/\n\n+/);
  if (header !== "WEBVTT" || !cues.length) throw Error("Missing captions");
  for (const cue of cues) {
    const [timing,...lines] = cue.split("\n");
    const times = timing.split(" --> ").map(value => {
      if (!/^\d{2}:[0-5]\d:[0-5]\d\.\d{3}$/.test(value)) throw Error("Invalid cue");
      const [h,m,s] = value.split(":").map(Number);
      return h*3600+m*60+s;
    });
    if (times.length!==2 || times[0]>=times[1] || times[1]>duration || !lines.join("").trim())
      throw Error("Invalid cue range");
  }
}

export function packageMedia(job:Job) {
  const source=input(job.source);
  const seconds=Number(probe(source).format.duration);
  const duration=Math.round(seconds);
  const {introStart:start,introEnd:end,creditsStart:credits}=job;
  if (!Number.isFinite(seconds) || duration<5 || duration>14400 || Math.abs(duration-seconds)>.1 ||
      ![start,end,credits].every(Number.isInteger) || !(0<=start && start<end && end<=credits && credits<duration))
    throw Error("Invalid duration or markers");
  const captions=readFileSync(input(job.captions),"utf8");
  validateCues(captions,duration);
  const audio = job.audio==="source" ? [] : job.audio==="silence"
    ? ["-f","lavfi","-i","anullsrc=r=48000:cl=stereo"] : ["-i",input(job.audio)];
  const id=randomUUID();
  const dir="/home/node/objects/"+id;
  const name=(part:string)=>id+"-"+part;
  const path=(part:string)=>dir+"/"+name(part);
  mkdirSync(dir,{recursive:true});
  try {
    const master=["#EXTM3U","#EXT-X-VERSION:3","#EXT-X-INDEPENDENT-SEGMENTS"];
    for (const [height,rate] of [[180,180],[540,1600]]) {
      const playlist=height+".m3u8";
      ffmpeg("-i",source,...audio,"-map","0:v:0","-map",audio.length?"1:a:0":"0:a:0",
        "-t",String(duration),"-shortest","-vf",`scale=${height*16/9}:${height}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=${height*16/9}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1`,
        "-c:v","libx264","-threads","3","-preset","veryfast","-pix_fmt","yuv420p","-r","30",
        "-g","60","-keyint_min","60","-sc_threshold","0","-b:v",rate+"k","-maxrate",rate+"k","-bufsize",rate*2+"k",
        "-c:a","aac","-ac","2","-ar","48000","-b:a","96k",
        "-f","hls","-hls_time","2","-hls_playlist_type","vod","-hls_segment_filename",path(height+"-%05d.ts"),path(playlist));
      const lines=readFileSync(path(playlist),"utf8").trim().split("\n");
      const segments=lines.filter(line=>line.endsWith(".ts"));
      const lengths=lines.filter(line=>line.startsWith("#EXTINF:")).map(line=>parseFloat(line.slice(8)));
      if (lines.at(-1)!=="#EXT-X-ENDLIST" || !segments.length || segments.length!==lengths.length ||
          Math.abs(lengths.reduce((a,b)=>a+b,0)-duration)>.1) throw Error("Incomplete rendition");
      let peak=0;
      for (const [index,segment] of segments.entries()) {
        if (segment!==name(height+"-"+String(index).padStart(5,"0")+".ts")) throw Error("Unexpected segment");
        const size=statSync(dir+"/"+segment).size;
        if (!size) throw Error("Empty segment");
        peak=Math.max(peak,Math.ceil(size*8/lengths[index]));
      }
      const {streams}=probe(dir+"/"+segments[0]);
      if (!streams.some((s:any)=>s.codec_name==="h264" && s.height===height) ||
          !streams.some((s:any)=>s.codec_name==="aac")) throw Error("Missing track");
      ffmpeg("-i",path(playlist),"-map","0:v","-map","0:a","-f","null","-");
      master.push(`#EXT-X-STREAM-INF:BANDWIDTH=${peak},RESOLUTION=${height*16/9}x${height}`,name(playlist));
    }
    ffmpeg("-i",source,"-vf",`fps=15/${duration},scale=160:90,tile=5x3`,"-frames:v","1","-update","1",path("sheet.jpg"));
    ffmpeg("-i",source,"-t","5","-an","-vf","scale=480:-2","-c:v","libx264","-pix_fmt","yuv420p",
      "-movflags","+faststart",path("preview.mp4"));
    if (!statSync(path("sheet.jpg")).size || Number(probe(path("preview.mp4")).format.duration)<4.9)
      throw Error("Incomplete preview");
    writeFileSync(path("captions.vtt"),captions);
    writeFileSync(path("master.m3u8"),master.join("\n")+"\n");
    return {dir,duration,assets:readdirSync(dir),manifest:name("master.m3u8"),captions:name("captions.vtt"),
      thumbnails:name("sheet.jpg"),preview:name("preview.mp4")};
  } catch (error) {
    rmSync(dir,{recursive:true,force:true});
    throw error;
  }
}
