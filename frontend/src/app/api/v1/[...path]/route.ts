import { NextRequest, NextResponse } from "next/server";
import type { ErrorEnvelope } from "@/types/contracts";

const BACKEND_INTERNAL_URL =
  process.env.BACKEND_INTERNAL_URL ?? "http://127.0.0.1:8000";

async function proxyToBackend(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const targetPath = path.map(encodeURIComponent).join("/");
  const search = request.nextUrl.search;
  const targetUrl = `${BACKEND_INTERNAL_URL}/api/v1/${targetPath}${search}`;

  try {
    const headers = new Headers();
    const contentType = request.headers.get("content-type");
    if (contentType) {
      headers.set("content-type", contentType);
    }
    const reqId = request.headers.get("x-request-id");
    if (reqId) {
      headers.set("x-request-id", reqId);
    }

    const body =
      request.method === "GET" || request.method === "HEAD"
        ? undefined
        : await request.arrayBuffer();

    const backendRes = await fetch(targetUrl, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(120000),
    });

    const resHeaders = new Headers();
    const resContentType = backendRes.headers.get("content-type");
    if (resContentType) {
      resHeaders.set("content-type", resContentType);
    }
    const resReqId = backendRes.headers.get("x-request-id");
    if (resReqId) {
      resHeaders.set("x-request-id", resReqId);
    }

    const payload = await backendRes.arrayBuffer();
    return new NextResponse(payload, {
      status: backendRes.status,
      headers: resHeaders,
    });
  } catch {
    const err: ErrorEnvelope = {
      error: {
        code: "BACKEND_UNAVAILABLE",
        message: "Local MIRAGE backend service is unreachable.",
        retryable: true,
        request_id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
      },
    };
    return NextResponse.json(err, { status: 503 });
  }
}

export const GET = proxyToBackend;
export const POST = proxyToBackend;
export const PATCH = proxyToBackend;
export const DELETE = proxyToBackend;
