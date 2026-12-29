// Forwards only the IPFS calls the app needs; the node itself is never exposed
const ALLOWED = new Set(["add", "files/mkdir", "files/cp", "files/ls", "files/read"]);

export async function POST(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const command = (await params).path.join("/");
  if (!ALLOWED.has(command)) return Response.json({ Message: "Not allowed" }, { status: 404 });

  const base = process.env.IPFS_API_URL ?? "http://ipfs:5001";
  const type = request.headers.get("content-type");
  const upstream = await fetch(`${base}/api/v0/${command}${new URL(request.url).search}`, {
    method: "POST",
    headers: type ? { "content-type": type } : undefined,
    body: request.body,
    duplex: "half",
  } as RequestInit);

  return new Response(upstream.body, {
    status: upstream.status,
    headers: { "content-type": upstream.headers.get("content-type") ?? "application/octet-stream" },
  });
}
