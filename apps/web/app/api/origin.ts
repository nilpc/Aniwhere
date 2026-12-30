import type {NextRequest} from "next/server";

export function allowedOrigin(request:NextRequest) {
  const origin=request.headers.get("origin");
  const configured=process.env.PUBLIC_ORIGIN;
  if (!origin || origin.endsWith("/") || origin.length>300) return null;
  if (configured) {
    if (!configured.startsWith("https://") || origin!==configured) return null;
  } else if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return null;
  try {
    const parsed=new URL(origin);
    return parsed.origin===origin && parsed.host===request.headers.get("host") ? origin : null;
  } catch {return null;}
}
