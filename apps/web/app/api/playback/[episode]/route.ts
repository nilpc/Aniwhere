import { NextRequest } from "next/server";

import {allowedOrigin} from "../../origin";

export async function POST(request: NextRequest, { params }: { params: Promise<{ episode: string }> }) {
  const {episode} = await params;
  const catalog = process.env.CATALOG_URL;
  const port = Number(process.env.LOCAL_MEDIA_PORT);
  const localPort = Number.isInteger(port) && port>=1 && port<=65535;
  if (!catalog || (!process.env.PUBLIC_ORIGIN && !localPort) || !/^[a-z0-9-]{1,64}$/.test(episode))
    return new Response(null,{status:404});
  const origin = allowedOrigin(request);
  if (!origin)
    return new Response(null,{status:403});
  const token = request.cookies.get("aniwhere_login")?.value;
  if (!token) return new Response(null,{status:401});
  const slot = request.headers.get("x-profile") ?? "0";
  if (!/^[012]$/.test(slot)) return new Response(null,{status:400});
  try {
    const response = await fetch(new URL("/playback/" + episode,catalog), {
      cache:"no-store", signal:AbortSignal.timeout(4000),
      headers:{"X-Session":token,"X-Profile":slot},
    });
    if (!response.ok) return new Response(null,{status:response.status});
    const data = await response.json();
    const base = (process.env.PUBLIC_ORIGIN || "http://" + new URL(origin).hostname + ":" + port) + "/api/stream/" + data.playbackId + "/";
    for (const key of ["manifest","captions","thumbnails","preview"]) if (data[key]) data[key] = base + data[key];
    return Response.json(data,{headers:{"Cache-Control":"private, no-store"}});
  } catch {
    return new Response(null,{status:503});
  }
}
