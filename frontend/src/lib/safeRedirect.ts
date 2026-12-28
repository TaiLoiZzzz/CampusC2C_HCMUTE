const BASE_ORIGIN = "http://internal.invalid";

/** Chỉ chấp nhận đường dẫn nội bộ, chặn `//evil.com`, `/\evil.com` và URL tuyệt đối. */
export function getSafeReturnUrl(raw: string | null | undefined): string | null {
  if (!raw || !raw.startsWith("/")) return null;
  try {
    const url = new URL(raw, BASE_ORIGIN);
    if (url.origin !== BASE_ORIGIN || url.pathname.startsWith("//")) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}
