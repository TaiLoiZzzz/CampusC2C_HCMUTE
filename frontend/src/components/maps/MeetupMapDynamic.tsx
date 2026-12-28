"use client";

import dynamic from "next/dynamic";
import type { MeetupSpot } from "@/types";

const MeetupMap = dynamic(() => import("./MeetupMap"), {
  ssr: false,
  loading: () => (
    <div className="h-[300px] w-full animate-pulse rounded-[12px] border border-[#E2E8F0] bg-[#F1F5F9] sm:h-[340px]" />
  ),
});

interface MeetupMapDynamicProps {
  spots: MeetupSpot[];
  selectedSpotId?: number | null;
  onSelectSpot?: (spotId: number) => void;
  heightClass?: string;
}

export function MeetupMapDynamic(props: MeetupMapDynamicProps) {
  return <MeetupMap {...props} />;
}
