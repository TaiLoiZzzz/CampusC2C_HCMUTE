"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, X } from "lucide-react";
import { formatCredit, formatVnd, resolveListingImage } from "@/lib/formatters";
import type { ListingCardItem } from "@/types";

interface ConflictModal409Props {
  open: boolean;
  message: string;
  alternatives: ListingCardItem[];
  onClose: () => void;
}

export function ConflictModal409({ open, message, alternatives, onClose }: ConflictModal409Props) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="conflict-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="w-full max-w-xl rounded-[14px] border border-[#E2E8F0] bg-white p-6 shadow-[0_16px_32px_rgba(15,23,42,0.12)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FEF3C7] text-[#92400E]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="conflict-modal-title" className="text-lg font-bold text-[#0F172A]">
                Rất tiếc, tài liệu vừa được giữ chỗ (409)
              </h2>
              <p className="mt-1 text-sm text-[#475569]">{message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng thông báo"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] text-[#475569] hover:bg-[#F1F5F9]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5">
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Gợi ý sách khác cùng mã học phần đang còn hàng:
          </h3>
          {alternatives.length === 0 ? (
            <p className="mt-2 rounded-[10px] bg-[#F8FAFC] p-3 text-sm text-[#475569]">
              Hiện chưa còn tin khác cùng học phần này. Bạn có thể quay lại trang chủ để tìm theo Khoa.
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {alternatives.map((alt) => (
                <Link
                  key={alt.id}
                  href={`/tin-dang/${alt.slug}`}
                  onClick={onClose}
                  className="flex items-center justify-between gap-3 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 transition hover:border-[#005A9C] hover:bg-white"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={resolveListingImage(alt.image_url, alt.category)}
                      alt={alt.title}
                      className="h-12 w-16 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#0F172A]">{alt.title}</p>
                      <p className="mt-0.5 text-xs text-[#475569] tabular-nums">
                        Mới {alt.condition_percent}% •{" "}
                        {alt.trade_mode === "CREDIT"
                          ? formatCredit(alt.price_credit)
                          : formatVnd(alt.price_vnd)}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[#475569]">
                        {alt.seller_name} • {alt.spot_name}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#005A9C]" aria-hidden="true" />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            Đóng
          </button>
          <Link
            href="/"
            onClick={onClose}
            className="inline-flex min-h-[44px] items-center rounded-[10px] bg-[#005A9C] px-4 text-sm font-semibold text-white hover:bg-[#004477]"
          >
            Tìm tin khác
          </Link>
        </div>
      </div>
    </div>
  );
}
