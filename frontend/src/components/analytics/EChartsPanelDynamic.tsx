"use client";

import dynamic from "next/dynamic";
import type { EChartsOption } from "echarts";

const EChartsPanel = dynamic(() => import("./EChartsPanel"), {
  ssr: false,
  loading: () => <div className="h-[320px] w-full animate-pulse rounded-[10px] bg-[#F1F5F9]" />,
});

interface EChartsPanelDynamicProps {
  option: EChartsOption;
  heightClass?: string;
  onChartClick?: (params: Record<string, unknown>) => void;
}

export function EChartsPanelDynamic(props: EChartsPanelDynamicProps) {
  return <EChartsPanel {...props} />;
}
