import { NextResponse } from "next/server";
import type { ComponentHealth, HealthStatus } from "@/types/contracts";

const BACKEND_INTERNAL_URL =
  process.env.BACKEND_INTERNAL_URL ?? "http://127.0.0.1:8000";
const DESKTOP_BRIDGE_URL =
  process.env.DESKTOP_BRIDGE_URL ?? "http://127.0.0.1:3030";

async function checkBridge(checkedAt: string): Promise<ComponentHealth> {
  try {
    const res = await fetch(`${DESKTOP_BRIDGE_URL}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
    if (res.ok) {
      const data = (await res.json()) as { sandbox_mode?: string };
      return {
        name: "desktop_bridge",
        status: "ready",
        mode: data.sandbox_mode ?? "loopback",
        detail: "Desktop bridge filesystem & terminal service is running on 127.0.0.1:3030.",
        checked_at: checkedAt,
      };
    }
  } catch {
    // bridge offline
  }
  return {
    name: "desktop_bridge",
    status: "unavailable",
    mode: "offline",
    detail: "Desktop bridge is not running on 127.0.0.1:3030 (Files & Terminal unavailable).",
    checked_at: checkedAt,
  };
}

export async function GET() {
  const checkedAt = new Date().toISOString();
  const bridgeHealth = await checkBridge(checkedAt);

  try {
    const res = await fetch(`${BACKEND_INTERNAL_URL}/api/v1/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });

    if (!res.ok) {
      const degraded: HealthStatus = {
        status: "unavailable",
        version: "0.1.0",
        environment:
          process.env.NODE_ENV === "production" ? "production" : "development",
        engine_mode: "demo",
        components: [
          {
            name: "application_core",
            status: "unavailable",
            mode: "local_fastapi",
            detail: `Backend responded with HTTP ${res.status}.`,
            checked_at: checkedAt,
          },
          bridgeHealth,
        ],
        timestamp: checkedAt,
      };
      return NextResponse.json(degraded, { status: 200 });
    }

    const payload = (await res.json()) as Partial<HealthStatus> & {
      models?: Record<string, boolean>;
    };
    const rawComponents = Array.isArray(payload.components)
      ? payload.components
      : [];
    const components = rawComponents.filter(
      (c) => c.name !== "desktop_bridge"
    );

    if (components.length === 0) {
      const isOk = (payload.status as unknown as string) === "ok" || payload.status === "ready";
      components.push({
        name: "application_core",
        status: isOk ? "ready" : "degraded",
        mode: "local_fastapi",
        detail: "FastAPI ML & OCR engine running on 127.0.0.1:8000.",
        checked_at: checkedAt,
      });

      if (payload.models) {
        if (payload.models.fraud) {
          components.push({
            name: "investigation_engine",
            status: "ready",
            mode: "xgboost",
            detail: "XGBoost fraud model connected and ready.",
            checked_at: checkedAt,
          });
        }
        if (payload.models.insurance_dossier_ocr) {
          components.push({
            name: "document_processor",
            status: "ready",
            mode: "rapidocr_pymupdf",
            detail: "RapidOCR + PyMuPDF document extraction engine ready.",
            checked_at: checkedAt,
          });
        }
      }
    }

    components.push(bridgeHealth);
    const overallReady =
      ((payload.status as unknown as string) === "ok" || payload.status === "ready") &&
      bridgeHealth.status === "ready";

    return NextResponse.json(
      {
        status: overallReady ? "ready" : "degraded",
        version: payload.version ?? "0.1.0",
        environment:
          process.env.NODE_ENV === "production" ? "production" : "development",
        engine_mode: payload.engine_mode ?? "demo",
        components,
        timestamp: checkedAt,
      },
      { status: 200 }
    );
  } catch {
    const unavailable: HealthStatus = {
      status: "unavailable",
      version: "0.1.0",
      environment:
        process.env.NODE_ENV === "production" ? "production" : "development",
      engine_mode: "demo",
      components: [
        {
          name: "application_core",
          status: "unavailable",
          mode: "local_fastapi",
          detail: "FastAPI backend is unreachable on loopback (127.0.0.1:8000).",
          checked_at: checkedAt,
        },
        bridgeHealth,
      ],
      timestamp: checkedAt,
    };
    return NextResponse.json(unavailable, { status: 200 });
  }
}
