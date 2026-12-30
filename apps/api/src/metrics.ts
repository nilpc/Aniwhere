import {IncomingMessage,ServerResponse} from "node:http";
import {BadRequestException} from "@nestjs/common";

const totals:Record<string,number>={};
const buckets=new Map<number,Record<string,number>>();
function activeMinute() {
  const minute=Math.floor(process.uptime()/60);
  for (const key of buckets.keys()) if (key<=minute-5) buckets.delete(key);
  return minute;
}
function increment(name:string,delta=1) {
  totals[name]=(totals[name]??0)+delta;
  const minute=activeMinute();
  const bucket=buckets.get(minute) ?? {};
  bucket[name]=(bucket[name]??0)+delta;
  buckets.set(minute,bucket);
}
export function measure(req:IncomingMessage,res:ServerResponse,next:()=>void) {
  const endpoint=/^\/(media|viewer|playback|catalog)(?:[/?]|$)/.exec(req.url??"")?.[1];
  if (endpoint) res.once("finish",()=>{
    const status=res.statusCode;
    const group=status===401 || status===403 ? "denied" : status===429 ? "limited" :
      status>=500 ? "failure" : status>=400 ? "rejected" : "ok";
    increment(endpoint+"_"+group);
  });
  next();
}
export function record(event:unknown,ms:unknown) {
  if ((event!=="startup" && event!=="stall" && event!=="failure") ||
      typeof ms!=="number" || !Number.isInteger(ms) || ms<0 || ms>600000) throw new BadRequestException();
  if (event==="startup" && ms>4000) increment("player_slow");
  increment("player_"+event);
  increment("player_"+event+"_ms",ms);
}
export function counters() {
  activeMinute();
  const recent:Record<string,number>={};
  for (const bucket of buckets.values()) {
    for (const [key,count] of Object.entries(bucket)) recent[key]=(recent[key]??0)+count;
  }
  return {uptimeSeconds:Math.floor(process.uptime()),totals:{...totals},recent};
}
