"use client";

import React, { useEffect, useRef } from "react";
import * as echarts from "echarts";
import type { EChartsOption } from "echarts";

interface EChartsPanelProps {
  option: EChartsOption;
  heightClass?: string;
  onChartClick?: (params: Record<string, unknown>) => void;
}

export default function EChartsPanel({
  option,
  heightClass = "h-[320px]",
  onChartClick,
}: EChartsPanelProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const onClickRef = useRef(onChartClick);
  onClickRef.current = onChartClick;

  useEffect(() => {
    if (!containerRef.current) return;
    const chart = echarts.init(containerRef.current);
    chartRef.current = chart;

    chart.on("click", (params) => {
      onClickRef.current?.(params as unknown as Record<string, unknown>);
    });

    const ro = new ResizeObserver(() => {
      chart.resize();
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    chartRef.current?.setOption(option, { notMerge: true });
  }, [option]);

  return <div ref={containerRef} className={`w-full ${heightClass}`} />;
}
