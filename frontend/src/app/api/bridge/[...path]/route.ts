import { NextRequest, NextResponse } from "next/server";
import type { ErrorEnvelope } from "@/types/contracts";

const DESKTOP_BRIDGE_URL =
  process.env.DESKTOP_BRIDGE_URL ?? "http://127.0.0.1:3030";

async function proxyToBridge(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const targetPath = path.map(encodeURIComponent).join("/");
  const search = request.nextUrl.search;
  const targetUrl = `${DESKTOP_BRIDGE_URL}/${targetPath}${search}`;

  try {
    const headers = new Headers();
    const ct = request.headers.get("content-type");
    if (ct) headers.set("content-type", ct);

    const body =
      request.method === "GET" || request.method === "HEAD"
        ? undefined
        : await request.arrayBuffer();

    const bridgeRes = await fetch(targetUrl, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    const resHeaders = new Headers();
    const resCt = bridgeRes.headers.get("content-type");
    if (resCt) resHeaders.set("content-type", resCt);
    const disp = bridgeRes.headers.get("content-disposition");
    if (disp) resHeaders.set("content-disposition", disp);

    return new NextResponse(await bridgeRes.arrayBuffer(), {
      status: bridgeRes.status,
      headers: resHeaders,
    });
  } catch {
    const err: ErrorEnvelope = {
      error: {
        code: "DESKTOP_BRIDGE_UNAVAILABLE",
        message: "MIRAGE Desktop Bridge is not running on 127.0.0.1:3030.",
        retryable: true,
        request_id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
      },
    };
    return NextResponse.json(err, { status: 503 });
  }
}

export const GET = proxyToBridge;
export const POST = proxyToBridge;
export const PUT = proxyToBridge;
export const DELETE = proxyToBridge;
