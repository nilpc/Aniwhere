import { NextRequest, NextResponse } from "next/server";

import {allowedOrigin} from "../origin";

const cookie = "aniwhere_login";
export async function POST(req: NextRequest) {
  const api = process.env.CATALOG_URL;
  if (!api) return new Response(null, {status: 404});
  const origin = allowedOrigin(req);
  if (!origin || req.headers.get("content-type") !== "application/json")
    return new Response(null, {status: 403});
  const reader=req.body?.getReader();
  if (!reader) return new Response(null,{status:400});
  const decoder=new TextDecoder();
  let data="",size=0;
  for (;;) {
    const {done,value}=await reader.read();
    if (done) break;
    size+=value.byteLength;
    if (size>16384) {
      await reader.cancel();
      return new Response(null,{status:413});
    }
    data+=decoder.decode(value,{stream:true});
  }
  data+=decoder.decode();
  let action;
  try { action = JSON.parse(data).action; } catch { return new Response(null, {status: 400}); }
  const legacy = req.cookies.get("aniwhere_session")?.value;
  const token = req.cookies.get(cookie)?.value ?? legacy;
  if (action === "load" && !token) return NextResponse.json(null);
  try {
    const result = await fetch(new URL("/viewer", api), {
      method: "POST", body: data, cache: "no-store", signal: AbortSignal.timeout(8000),
      headers: {"Content-Type": "application/json", "X-Session": token || "",
        "X-Client-IP": process.env.PUBLIC_ORIGIN ? req.headers.get("x-real-ip") || "" : ""},
    });
    if (!result.ok && !(action === "load" && result.status === 401))
      return new Response(null, {status: result.status});
    const payload = result.ok ? await result.json() : null;
    const response = NextResponse.json(payload?.token ? {ok: true} : payload,
      { headers: {"Cache-Control": "private, no-store"} });
    if (legacy) response.cookies.set("aniwhere_session","",{path:"/api/viewer",maxAge:0});
    if (payload?.token || !payload || action === "logout" || (legacy && action === "load")) {
      const value = payload?.token || (payload && action === "load" ? token : "");
      response.cookies.set(cookie, value || "", {
        httpOnly: true, sameSite: "strict", path: "/api",
        secure: origin.startsWith("https:"), maxAge: value ? 604800 : 0,
      });
    }
    return response;
  } catch {
    return new Response(null, {status: 503});
  }
}
