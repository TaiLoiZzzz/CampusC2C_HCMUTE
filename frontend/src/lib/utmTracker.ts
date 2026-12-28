import { API_BASE_URL } from "./apiClient";

export type FunnelEventType =
  | "page_view"
  | "product_view"
  | "initiate_trade"
  | "begin_checkout"
  | "purchase";

export interface UtmContext {
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
}

const SESSION_KEY = "campus_session_id";
const UTM_KEY = "campus_utm_ctx";
const REF_KEY = "campus_ref_code";
const REF_TRACKED_KEY = "campus_ref_tracked";

export function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "sess_ssr";
  let id = window.localStorage.getItem(SESSION_KEY);
  if (!id) {
    const rand = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID().slice(0, 12) : Date.now().toString(36);
    id = `sess_${rand}`;
    window.localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

export function detectDeviceType(): "desktop" | "mobile" | "tablet" {
  if (typeof window === "undefined") return "desktop";
  const w = window.innerWidth;
  if (w < 640) return "mobile";
  if (w < 1024) return "tablet";
  return "desktop";
}

export function captureAttributionFromUrl(): { utm: UtmContext; refCode: string | null } {
  if (typeof window === "undefined") {
    return { utm: { utm_source: null, utm_medium: null, utm_campaign: null }, refCode: null };
  }

  const params = new URLSearchParams(window.location.search);
  const src = params.get("utm_source");
  const med = params.get("utm_medium");
  const cmp = params.get("utm_campaign");

  if (src || med || cmp) {
    const next: UtmContext = {
      utm_source: src?.slice(0, 60) || null,
      utm_medium: med?.slice(0, 60) || null,
      utm_campaign: cmp?.slice(0, 80) || null,
    };
    window.localStorage.setItem(UTM_KEY, JSON.stringify(next));
  }

  const ref = params.get("ref")?.trim().toUpperCase();
  if (ref && ref.length >= 3 && ref.length <= 24) {
    window.localStorage.setItem(REF_KEY, ref);
    if (window.sessionStorage.getItem(REF_TRACKED_KEY) !== ref) {
      window.sessionStorage.setItem(REF_TRACKED_KEY, ref);
      fetch(`${API_BASE_URL}/referrals/track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ referral_code: ref }),
        credentials: "include",
        keepalive: true,
      }).catch(() => {});
    }
  }

  return {
    utm: getStoredUtm(),
    refCode: window.localStorage.getItem(REF_KEY),
  };
}

export function getStoredUtm(): UtmContext {
  if (typeof window === "undefined") {
    return { utm_source: null, utm_medium: null, utm_campaign: null };
  }
  try {
    const raw = window.localStorage.getItem(UTM_KEY);
    if (!raw) return { utm_source: null, utm_medium: null, utm_campaign: null };
    const parsed = JSON.parse(raw) as Partial<UtmContext>;
    return {
      utm_source: parsed.utm_source || null,
      utm_medium: parsed.utm_medium || null,
      utm_campaign: parsed.utm_campaign || null,
    };
  } catch {
    return { utm_source: null, utm_medium: null, utm_campaign: null };
  }
}

export function trackFunnelEvent(
  eventType: FunnelEventType,
  extra: { listing_id?: number | null; course_id?: number | null } = {}
): void {
  if (typeof window === "undefined") return;
  const sessionId = getOrCreateSessionId();
  const utm = getStoredUtm();
  const deviceType = detectDeviceType();

  fetch(`${API_BASE_URL}/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    keepalive: true,
    body: JSON.stringify({
      session_id: sessionId,
      event_type: eventType,
      listing_id: extra.listing_id || null,
      course_id: extra.course_id || null,
      utm_source: utm.utm_source,
      utm_medium: utm.utm_medium,
      utm_campaign: utm.utm_campaign,
      device_type: deviceType,
    }),
  }).catch(() => {});
}
