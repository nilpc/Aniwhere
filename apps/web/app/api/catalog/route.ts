import {readFile} from "node:fs/promises";

export const dynamic = "force-dynamic";
export async function GET() {
  const headers = {"Cache-Control":"no-store"};
  const unavailable = () => new Response(null, {status:503,headers});
  try {
    if (!process.env.CATALOG_URL) {
      if (process.env.PUBLIC_ORIGIN) return unavailable();
      return Response.json(JSON.parse(await readFile("public/catalog.json","utf8")), {headers});
    }
    const response = await fetch(process.env.CATALOG_URL, {
      cache: "no-store", signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return unavailable();
    const data = await response.json();
    return Array.isArray(data) ? Response.json(data,{headers}) : unavailable();
  } catch {
    return unavailable();
  }
}
