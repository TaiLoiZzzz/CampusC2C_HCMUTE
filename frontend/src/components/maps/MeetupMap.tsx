"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Compass, MapPin } from "lucide-react";
import { HCMUTE_CENTER, HCMUTE_DEFAULT_ZOOM, ZONE_BADGE_MAP } from "@/lib/constants";
import { calcHaversineMeters } from "@/lib/formatters";
import type { MeetupSpot } from "@/types";

interface MeetupMapProps {
  spots: MeetupSpot[];
  selectedSpotId?: number | null;
  onSelectSpot?: (spotId: number) => void;
  heightClass?: string;
}

export default function MeetupMap({
  spots,
  selectedSpotId,
  onSelectSpot,
  heightClass = "h-[300px] sm:h-[340px]",
}: MeetupMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectSpot);
  onSelectRef.current = onSelectSpot;

  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string>("");
  const [gpsLoading, setGpsLoading] = useState(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: HCMUTE_CENTER,
      zoom: HCMUTE_DEFAULT_ZOOM,
      scrollWheelZoom: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    for (const spot of spots) {
      const zoneCfg = ZONE_BADGE_MAP[spot.zone_type] || ZONE_BADGE_MAP.CAMPUS_SAFE;
      const isSelected = spot.id === selectedSpotId;

      const marker = L.circleMarker([spot.lat, spot.lng], {
        radius: isSelected ? 11 : 8,
        color: isSelected ? "#0F172A" : "#FFFFFF",
        weight: isSelected ? 3 : 2,
        fillColor: zoneCfg.pinColor,
        fillOpacity: 0.95,
      });

      const distText = userPos
        ? `<br/><span style="color:#005A9C;font-weight:600">Cách bạn ~${calcHaversineMeters(
            userPos.lat,
            userPos.lng,
            spot.lat,
            spot.lng
          )} m</span>`
        : "";

      marker.bindPopup(
        `<div style="font-size:12px;line-height:1.45">
          <strong>${spot.name}</strong><br/>
          <span>${zoneCfg.label}</span>${distText}
        </div>`
      );

      marker.on("click", () => {
        onSelectRef.current?.(spot.id);
      });

      marker.addTo(group);
      if (isSelected) {
        marker.openPopup();
      }
    }

    if (userPos) {
      L.circleMarker([userPos.lat, userPos.lng], {
        radius: 7,
        color: "#FFFFFF",
        weight: 2,
        fillColor: "#005A9C",
        fillOpacity: 1,
      })
        .bindPopup("Vị trí hiện tại của bạn")
        .addTo(group);
    }
  }, [spots, selectedSpotId, userPos]);

  const sortedSpotsWithDistance = useMemo(() => {
    if (!userPos) return [];
    return [...spots]
      .map((s) => ({
        ...s,
        meters: calcHaversineMeters(userPos.lat, userPos.lng, s.lat, s.lng),
      }))
      .sort((a, b) => a.meters - b.meters);
  }, [spots, userPos]);

  function handleRequestGps() {
    if (!navigator.geolocation) {
      setGpsStatus("Trình duyệt không hỗ trợ định vị — đã giữ mặc định khuôn viên HCMUTE.");
      return;
    }
    setGpsLoading(true);
    setGpsStatus("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextPos = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserPos(nextPos);
        setGpsLoading(false);
        setGpsStatus("Đã xác định vị trí của bạn và tính khoảng cách tới 7 điểm hẹn.");
        if (spots.length > 0 && onSelectRef.current) {
          const nearest = [...spots].sort(
            (a, b) =>
              calcHaversineMeters(nextPos.lat, nextPos.lng, a.lat, a.lng) -
              calcHaversineMeters(nextPos.lat, nextPos.lng, b.lat, b.lng)
          )[0];
          if (nearest) {
            mapRef.current?.setView([nearest.lat, nearest.lng], HCMUTE_DEFAULT_ZOOM);
          }
        }
      },
      () => {
        setGpsLoading(false);
        setUserPos(null);
        mapRef.current?.setView(HCMUTE_CENTER, HCMUTE_DEFAULT_ZOOM);
        setGpsStatus(
          "Đã giữ mặc định tại trung tâm HCMUTE — bạn có thể bấm chọn trực tiếp 1 trong 7 điểm hẹn trên bản đồ."
        );
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#475569]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#166534]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#16A34A]" /> Trong trường
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-[#92400E]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" /> Ký túc xá
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-[#B91C1C]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" /> Cổng ngoài
          </span>
        </div>

        <button
          type="button"
          onClick={handleRequestGps}
          disabled={gpsLoading}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[#CBD5E1] bg-white px-3.5 text-xs font-semibold text-[#0F172A] transition hover:bg-[#F8FAFC] disabled:opacity-60"
        >
          <Compass className="h-4 w-4 text-[#005A9C]" aria-hidden="true" />
          {gpsLoading ? "Đang định vị..." : "Tìm điểm hẹn gần tôi"}
        </button>
      </div>

      {gpsStatus ? (
        <p className="rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#475569]">
          {gpsStatus}
        </p>
      ) : null}

      <div
        ref={containerRef}
        className={`w-full overflow-hidden rounded-[12px] border border-[#E2E8F0] bg-[#F1F5F9] ${heightClass}`}
      />

      {sortedSpotsWithDistance.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {sortedSpotsWithDistance.slice(0, 3).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelectRef.current?.(s.id)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-xs font-medium text-[#0F172A] hover:border-[#005A9C]"
            >
              <MapPin className="h-3.5 w-3.5 text-[#005A9C]" aria-hidden="true" />
              <span>{s.name}</span>
              <span className="font-mono font-semibold text-[#005A9C] tabular-nums">
                ({s.meters}m)
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
