import local from "../../../public/catalog.json";
export async function GET() {
  if (!process.env.CATALOG_URL) return Response.json(local);
  const response = await fetch(process.env.CATALOG_URL, {
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) return new Response(null, { status: 503 });
  return Response.json(await response.json());
}
