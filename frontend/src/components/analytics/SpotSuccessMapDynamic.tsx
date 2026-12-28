"use client";

import dynamic from "next/dynamic";
import type { AnalyticsCharts } from "@/types";

const SpotSuccessMap = dynamic(() => import("./SpotSuccessMap"), {
  ssr: false,
  loading: () => <div className="h-[290px] w-full animate-pulse rounded-[12px] bg-[#F1F5F9]" />,
});

export function SpotSuccessMapDynamic(props: {
  spots: AnalyticsCharts["meetup_spots_stats"];
  selectedSpotCode?: string;
  onSelectSpotCode: (code: string) => void;
}) {
  return <SpotSuccessMap {...props} />;
}
