"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { HCMUTE_CENTER, HCMUTE_DEFAULT_ZOOM, ZONE_BADGE_MAP } from "@/lib/constants";
import type { AnalyticsCharts } from "@/types";

interface SpotSuccessMapProps {
  spots: AnalyticsCharts["meetup_spots_stats"];
  selectedSpotCode?: string;
  onSelectSpotCode: (code: string) => void;
}

export default function SpotSuccessMap({ spots, selectedSpotCode, onSelectSpotCode }: SpotSuccessMapProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const clickRef = useRef(onSelectSpotCode);
  clickRef.current = onSelectSpotCode;

  useEffect(() => {
    if (!ref.current || mapRef.current) return;
    const map = L.map(ref.current, {
      center: HCMUTE_CENTER,
      zoom: HCMUTE_DEFAULT_ZOOM,
      scrollWheelZoom: false,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);
    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerRef.current;
    if (!group) return;
    group.clearLayers();

    for (const s of spots) {
      const zoneCfg = ZONE_BADGE_MAP[s.zone_type] || ZONE_BADGE_MAP.CAMPUS_SAFE;
      const isSelected = Boolean(selectedSpotCode && s.code === selectedSpotCode);
      const dimmed = Boolean(selectedSpotCode && !isSelected);
      const marker = L.circleMarker([s.lat, s.lng], {
        radius: isSelected ? 12 : 9,
        color: isSelected ? "#0F172A" : "#FFFFFF",
        weight: isSelected ? 3 : 2,
        fillColor: zoneCfg.pinColor,
        fillOpacity: dimmed ? 0.35 : 0.95,
      });

      marker.bindPopup(
        `<div style="font-size:12px;line-height:1.45">
          <strong>${s.name}</strong><br/>
          Thành công: <strong>${s.success_rate}%</strong> (${s.completed} hoàn tất / NO_SHOW: ${s.no_show})
        </div>`
      );
      marker.on("click", () => clickRef.current(s.code));
      marker.addTo(group);
    }
  }, [spots, selectedSpotCode]);

  return <div ref={ref} className="h-[290px] w-full overflow-hidden rounded-[12px] border border-[#E2E8F0]" />;
}
