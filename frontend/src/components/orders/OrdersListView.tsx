"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { EmptyState } from "@/components/layout/EmptyState";
import { StatusBadge, ZoneBadge } from "@/components/ui/StatusBadge";
import { apiFetch } from "@/lib/apiClient";
import { PAYMENT_METHOD_META } from "@/lib/constants";
import { formatCredit, formatDateTimeVi, formatVnd, resolveListingImage } from "@/lib/formatters";
import type { OrderStatus, OrderSummary } from "@/types";

const STATUS_TABS: { value: "" | OrderStatus; label: string }[] = [
  { value: "", label: "Tất cả" },
  { value: "PENDING", label: "Chờ xử lý" },
  { value: "CONFIRMED", label: "Đã duyệt lịch" },
  { value: "PAID_ESCROW", label: "Đã thanh toán" },
  { value: "MEETUP_SCHEDULED", label: "Chờ gặp & quét QR" },
  { value: "COMPLETED", label: "Hoàn tất" },
  { value: "DISPUTED", label: "Đang hỗ trợ" },
  { value: "CANCELLED", label: "Đã hủy" },
];

export function OrdersListView() {
  const searchParams = useSearchParams();
  const [role, setRole] = useState<"all" | "buyer" | "seller">(
    (searchParams.get("role") as "all" | "buyer" | "seller") || "all"
  );
  const [status, setStatus] = useState<string>(searchParams.get("status") || "");
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ role });
    if (status) params.set("status", status);
    apiFetch<OrderSummary[]>(`/orders?${params.toString()}`, { cache: "no-store" })
      .then(({ data }) => setOrders(data))
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, [role, status]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-[#0F172A]">
            <ShoppingBag className="h-6 w-6 text-[#005A9C]" aria-hidden="true" />
            Đơn hàng của tôi
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Theo dõi trạng thái thanh toán, tải biên nhận PDF và quét QR xác nhận khi gặp mặt tại trường.
          </p>
        </div>

        <div className="flex rounded-[10px] border border-[#CBD5E1] bg-white p-1">
          {[
            { value: "all", label: "Tất cả" },
            { value: "buyer", label: "Tôi mua" },
            { value: "seller", label: "Tôi bán" },
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setRole(tab.value as "all" | "buyer" | "seller")}
              className={`min-h-[40px] rounded-[8px] px-3.5 text-xs font-semibold transition ${
                role === tab.value ? "bg-[#005A9C] text-white" : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((t) => (
          <button
            key={t.label}
            type="button"
            onClick={() => setStatus(t.value)}
            className={`min-h-[44px] rounded-full border px-3.5 text-xs font-semibold transition ${
              status === t.value
                ? "border-[#005A9C] bg-[#005A9C] text-white"
                : "border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-44 animate-pulse rounded-[14px] border border-[#E2E8F0] bg-white" />
      ) : orders.length === 0 ? (
        <EmptyState
          title="Chưa có đơn hàng nào ở trạng thái này"
          description="Bạn có thể đặt giữ chỗ tài liệu tại trang chủ hoặc chuyển tab vai trò mua/bán."
          actionLabel="Khám phá giáo trình"
          actionHref="/"
        />
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {orders.map((o) => (
              <Link
                key={o.id}
                href={`/don-hang/${o.id}`}
                className="block rounded-[14px] border border-[#E2E8F0] bg-white p-4 transition hover:border-[#005A9C]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#005A9C]">{o.order_code}</span>
                  <StatusBadge status={o.status} cancelReason={o.cancel_reason} />
                </div>
                <p className="mt-2 font-semibold text-[#0F172A]">{o.listing_title}</p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] tabular-nums">
                  <span className="font-bold text-[#0F172A]">
                    {o.payment_method === "CREDIT_SWAP"
                      ? formatCredit(o.amount_credit)
                      : formatVnd(o.amount_vnd)}
                  </span>
                  <ZoneBadge zone={o.spot_zone} />
                </div>
              </Link>
            ))}
          </div>

          <div className="hidden overflow-hidden rounded-[14px] border border-[#E2E8F0] bg-white md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs uppercase text-[#475569]">
                  <th className="px-4 py-3">Mã đơn</th>
                  <th className="px-4 py-3">Tài liệu / Môn học</th>
                  <th className="px-4 py-3">Thanh toán & Điểm hẹn</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3.5 align-top">
                      <span className="font-mono text-xs font-bold text-[#005A9C]">{o.order_code}</span>
                      <p className="mt-1 text-xs text-[#475569] tabular-nums">
                        {formatDateTimeVi(o.created_at)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <img
                          src={resolveListingImage(o.listing_image)}
                          alt={o.listing_title}
                          className="h-12 w-14 shrink-0 rounded-lg border border-[#E2E8F0] object-cover"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-[#0F172A]">{o.listing_title}</p>
                          <p className="mt-0.5 text-xs text-[#475569]">
                            <span className="font-mono font-semibold">{o.course_code}</span> • Mua:{" "}
                            {o.buyer_name} / Bán: {o.seller_name}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#0F172A] tabular-nums">
                        {o.payment_method === "CREDIT_SWAP"
                          ? formatCredit(o.amount_credit)
                          : formatVnd(o.amount_vnd)}
                      </p>
                      <p className="mt-0.5 text-xs text-[#475569]">
                        {PAYMENT_METHOD_META[o.payment_method]?.label || o.payment_method}
                      </p>
                      <p className="mt-0.5 text-xs text-[#475569]">{o.spot_name}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={o.status} cancelReason={o.cancel_reason} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        href={`/don-hang/${o.id}`}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A] hover:border-[#005A9C] hover:text-[#005A9C]"
                      >
                        Chi tiết
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
