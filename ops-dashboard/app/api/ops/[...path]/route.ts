import type { NextRequest } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ALLOWED = new Set(["capacity", "prompts", "metrics", "flags", "stream"]);

async function forward(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const base = process.env.OPS_API_URL?.replace(/\/+$/, "");
  if (!base) {
    return Response.json(
      { error: { message: "Set OPS_API_URL for the dashboard server." } },
      { status: 503 },
    );
  }
  if (path.length !== 1 || !ALLOWED.has(path[0])) {
    return Response.json({ error: { message: "Not found." } }, { status: 404 });
  }

  const url = new URL(`${base}/api/ops/${path[0]}`);
  url.search = request.nextUrl.search;
  let upstream: Response;
  try {
    upstream = await fetch(url, {
      method: request.method,
      headers: { "Content-Type": "application/json" },
      body: request.method === "PUT" ? await request.text() : undefined,
      cache: "no-store",
      signal: request.signal,
    });
  } catch {
    return Response.json(
      { error: { message: "Could not reach the SpotFinder API. It may be waking up; retrying shortly." } },
      { status: 502 },
    );
  }

  const headers = new Headers({
    "Content-Type": upstream.headers.get("content-type") ?? "application/json",
    "Cache-Control": "no-cache, no-transform",
  });
  if (path[0] === "stream") headers.set("X-Accel-Buffering", "no");
  return new Response(upstream.body, { status: upstream.status, headers });
}

export const GET = forward;
export const PUT = forward;
