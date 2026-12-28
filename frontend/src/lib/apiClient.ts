import type { ApiFailure, ApiMeta, ApiSuccess } from "@/types";

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";

export class ApiClientError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<{ data: T; meta?: ApiMeta }> {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  const ct = res.headers.get("content-type") || "";
  if (!ct.includes("application/json")) {
    if (!res.ok) {
      throw new ApiClientError(res.status, "HTTP_ERROR", `Yêu cầu thất bại (HTTP ${res.status}).`);
    }
    throw new ApiClientError(res.status, "INVALID_RESPONSE", "Máy chủ không trả về định dạng JSON hợp lệ.");
  }

  const json = (await res.json()) as ApiSuccess<T> | ApiFailure;
  if (!res.ok || !json.ok) {
    const err = !json.ok ? json.error : { code: "HTTP_ERROR", message: "Có lỗi xảy ra." };
    throw new ApiClientError(res.status, err.code, err.message, err.details);
  }

  return { data: json.data, meta: json.meta };
}

export function getReceiptPdfUrl(orderId: number): string {
  return `${API_BASE_URL}/orders/${orderId}/receipt.pdf`;
}
