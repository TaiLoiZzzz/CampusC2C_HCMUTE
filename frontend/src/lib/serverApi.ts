import { headers } from "next/headers";
import type { ApiMeta, ApiSuccess } from "@/types";

const INTERNAL_API_BASE =
  process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:4000/api";

/** Chuyển tiếp IP người xem để backend giới hạn truy cập theo từng người, không gộp chung vào IP của Next.js. */
async function buildForwardedHeaders(): Promise<HeadersInit> {
  const forwardedFor = (await headers()).get("x-forwarded-for");
  return forwardedFor ? { "X-Forwarded-For": forwardedFor } : {};
}

export async function serverGet<T>(
  path: string
): Promise<{ data: T; meta?: ApiMeta } | null> {
  const forwardedHeaders = await buildForwardedHeaders();
  try {
    const res = await fetch(`${INTERNAL_API_BASE}${path}`, {
      cache: "no-store",
      headers: forwardedHeaders,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as ApiSuccess<T>;
    if (!json.ok) return null;
    return { data: json.data, meta: json.meta };
  } catch {
    return null;
  }
}
