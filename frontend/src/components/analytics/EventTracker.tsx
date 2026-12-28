"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { captureAttributionFromUrl, trackFunnelEvent } from "@/lib/utmTracker";

export function EventTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastTrackedPathRef = useRef<string>("");

  const queryKey = searchParams.toString();

  useEffect(() => {
    captureAttributionFromUrl();
    const fullKey = queryKey ? `${pathname}?${queryKey}` : pathname;
    if (lastTrackedPathRef.current === fullKey) return;
    lastTrackedPathRef.current = fullKey;

    if (!pathname.startsWith("/admin")) {
      trackFunnelEvent("page_view");
    }
  }, [pathname, queryKey]);

  return null;
}
