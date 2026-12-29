async function forward(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const base = process.env.LEDGER_API_URL ?? "http://api:4000";
  const path = (await params).path.map(encodeURIComponent).join("/");

  try {
    const upstream = await fetch(`${base}/${path}`, {
      method: request.method,
      headers: { "content-type": "application/json" },
      body: request.method === "POST" ? await request.text() : undefined,
      cache: "no-store",
    });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { "content-type": "application/json" },
    });
  } catch {
    return Response.json({ error: "Ledger API unreachable" }, { status: 502 });
  }
}

export { forward as GET, forward as POST };
