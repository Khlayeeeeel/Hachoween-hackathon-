import type { ErrorEnvelope, HealthStatus } from "@/types/contracts";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api/v1";

export class ApiClientError extends Error {
  code: string;
  retryable: boolean;
  status: number;

  constructor(message: string, code = "API_ERROR", retryable = false, status = 500) {
    super(message);
    this.code = code;
    this.retryable = retryable;
    this.status = status;
  }
}

export async function apiFetch<T>(
  input: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(input, {
    ...init,
    cache: "no-store",
  });

  if (!res.ok) {
    let parsed: ErrorEnvelope | null = null;
    try {
      parsed = (await res.json()) as ErrorEnvelope;
    } catch {
      parsed = null;
    }
    if (parsed?.error) {
      throw new ApiClientError(
        parsed.error.message,
        parsed.error.code,
        parsed.error.retryable,
        res.status
      );
    }
    throw new ApiClientError(
      `Request failed with status ${res.status}`,
      `HTTP_${res.status}`,
      res.status >= 500,
      res.status
    );
  }

  return (await res.json()) as T;
}

export async function fetchWorkspaceHealth(): Promise<HealthStatus> {
  return apiFetch<HealthStatus>("/api/health");
}
