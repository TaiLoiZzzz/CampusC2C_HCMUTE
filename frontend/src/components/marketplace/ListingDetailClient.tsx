"use client";

import React, { useState } from "react";
import { MapPin } from "lucide-react";
import { MeetupMapDynamic } from "@/components/maps/MeetupMapDynamic";
import { CATEGORY_LABELS } from "@/lib/constants";
import { formatDateTimeVi, resolveListingImage } from "@/lib/formatters";
import type { AggregateRating, ListingDetail, MeetupSpot, SellerReviewItem } from "@/types";
import { BuyBox } from "./BuyBox";
import { ListingCard } from "./ListingCard";

interface ListingDetailClientProps {
  detail: ListingDetail;
  aggregateRating: AggregateRating;
  reviews: SellerReviewItem[];
  spots: MeetupSpot[];
  alternatives: {
    id: number;
    slug: string;
    title: string;
    condition_percent: number;
    trade_mode: ListingDetail["trade_mode"];
    price_vnd: number;
    price_credit: number;
    image_url: string | null;
  }[];
}

export function ListingDetailClient({
  detail,
  aggregateRating,
  reviews,
  spots,
  alternatives,
}: ListingDetailClientProps) {
  const [selectedSpotId, setSelectedSpotId] = useState<number>(detail.preferred_spot_id || spots[0]?.id || 4);

  return (
    <div className="space-y-10 pb-20 lg:pb-0">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[14px] border border-[#E2E8F0] bg-[#F1F5F9]">
            <img
              src={resolveListingImage(detail.image_url, detail.category)}
              alt={`${detail.title} - ${detail.course_code}`}
              className="h-full w-full object-cover"
            />
            {detail.is_boosted === 1 ? (
              <span className="absolute left-3.5 top-3.5 rounded-full border border-[#F59E0B] bg-[#FEF3C7] px-3 py-1 text-xs font-semibold text-[#78350F]">
                Đẩy tin nổi bật (Paid Boost)
              </span>
            ) : null}
          </div>

          <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-5">
            <h2 className="text-lg font-semibold text-[#0F172A]">Thông số tài liệu & Người bán</h2>
            <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-[10px] bg-[#F8FAFC] p-3">
                <dt className="text-xs text-[#475569]">Học phần chuẩn</dt>
                <dd className="mt-0.5 font-mono font-semibold text-[#0F172A]">
                  {detail.course_code} — {detail.course_name} ({detail.credits} TC)
                </dd>
              </div>
              <div className="rounded-[10px] bg-[#F8FAFC] p-3">
                <dt className="text-xs text-[#475569]">Loại & Độ mới</dt>
                <dd className="mt-0.5 font-semibold text-[#0F172A] tabular-nums">
                  {CATEGORY_LABELS[detail.category] || detail.category} • Mới {detail.condition_percent}%
                </dd>
              </div>
              <div className="rounded-[10px] bg-[#F8FAFC] p-3">
                <dt className="text-xs text-[#475569]">Sinh viên bán (.edu.vn)</dt>
                <dd className="mt-0.5 font-semibold text-[#0F172A]">
                  {detail.seller_name} ({detail.seller_faculty}) • Uy tín{" "}
                  <span className="text-[#0369A1] tabular-nums">{detail.seller_trust}/100</span>
                </dd>
              </div>
              <div className="rounded-[10px] bg-[#F8FAFC] p-3">
                <dt className="text-xs text-[#475569]">Đánh giá từ người mua</dt>
                <dd className="mt-0.5 font-semibold text-[#0F172A] tabular-nums">
                  {aggregateRating.review_count > 0 && aggregateRating.avg_csat
                    ? `${aggregateRating.avg_csat}/5 sao (${aggregateRating.review_count} đánh giá)`
                    : "Chưa có đánh giá"}
                </dd>
              </div>
            </dl>

            <div className="mt-5 border-t border-[#E2E8F0] pt-4">
              <h3 className="text-sm font-semibold text-[#0F172A]">Mô tả tình trạng thực tế</h3>
              <p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#475569]">
                {detail.description || "Sinh viên chưa bổ sung ghi chú chi tiết thêm."}
              </p>
            </div>
          </section>

          <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-5">
            <div className="mb-3 flex items-center gap-2">
              <MapPin className="h-5 w-5 text-[#005A9C]" aria-hidden="true" />
              <h2 className="text-lg font-semibold text-[#0F172A]">
                Bản đồ 7 Điểm hẹn O2O quanh HCMUTE
              </h2>
            </div>
            <p className="mb-3 text-xs text-[#475569]">
              Điểm hẹn gợi ý của người bán: <strong>{detail.spot_name}</strong>. Bấm trực tiếp vào ghim
              trên bản đồ để chọn nơi giao nhận.
            </p>
            <MeetupMapDynamic
              spots={spots}
              selectedSpotId={selectedSpotId}
              onSelectSpot={(id) => setSelectedSpotId(id)}
            />
          </section>

          {reviews.length > 0 ? (
            <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-5">
              <h2 className="text-lg font-semibold text-[#0F172A]">Đánh giá gần đây về người bán</h2>
              <div className="mt-3 space-y-3">
                {reviews.map((rev, idx) => (
                  <div key={idx} className="rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#0F172A]">{rev.reviewer_name}</span>
                      <span className="font-semibold text-[#B45309] tabular-nums">
                        {rev.csat_score}/5 sao • {formatDateTimeVi(rev.created_at)}
                      </span>
                    </div>
                    {rev.comment ? (
                      <p className="mt-1.5 text-sm text-[#475569]">{rev.comment}</p>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>

        <div className="lg:col-span-5">
          <BuyBox
            listing={detail}
            spots={spots}
            selectedSpotId={selectedSpotId}
            onSelectSpotId={setSelectedSpotId}
          />
        </div>
      </div>

      {alternatives.length > 0 ? (
        <section>
          <h2 className="mb-4 text-xl font-semibold text-[#0F172A]">
            Tài liệu khác cùng học phần {detail.course_code}
          </h2>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {alternatives.map((alt) => (
              <ListingCard
                key={alt.id}
                item={{
                  id: alt.id,
                  slug: alt.slug,
                  title: alt.title,
                  category: detail.category,
                  condition_percent: alt.condition_percent,
                  trade_mode: alt.trade_mode,
                  price_vnd: alt.price_vnd,
                  price_credit: alt.price_credit,
                  quantity: 1,
                  status: "ACTIVE",
                  is_boosted: 0,
                  boost_expires_at: null,
                  image_url: alt.image_url,
                  created_at: detail.created_at,
                  course_code: detail.course_code,
                  spot_code: detail.spot_code,
                  spot_name: detail.spot_name,
                  zone_type: detail.zone_type,
                  seller_id: detail.seller_id,
                  seller_name: "Sinh viên HCMUTE",
                  seller_faculty: detail.seller_faculty,
                  seller_trust: 100,
                }}
              />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
