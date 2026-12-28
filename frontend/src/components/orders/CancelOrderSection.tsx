"use client";

import React, { useState } from "react";
import { XCircle } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/apiClient";
import type { OrderDetail } from "@/types";

interface CancelOrderSectionProps {
  order: OrderDetail;
  onCancelled: () => Promise<void>;
}

function describeRefund(order: OrderDetail): string {
  if (order.payment_method === "CREDIT_SWAP") return "Credit đang tạm giữ sẽ được hoàn lại cho người mua. ";
  if (order.payment_method === "VND_QR" && order.paid_at) return "Tiền đang tạm giữ sẽ được hoàn lại cho người mua. ";
  return "";
}

export function CancelOrderSection({ order, onCancelled }: CancelOrderSectionProps) {
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  async function handleCancel() {
    setErrorMsg("");
    setSubmitting(true);
    try {
      await apiFetch(`/orders/${order.id}/cancel`, { method: "POST" });
      await onCancelled();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Hủy đơn thất bại.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#0F172A]">
            <XCircle className="h-4 w-4 text-[#475569]" aria-hidden="true" />
            Hủy đơn hàng
          </h2>
          <p className="mt-0.5 text-xs text-[#475569]">
            {describeRefund(order)}Tin đăng sẽ mở bán trở lại và không ai bị trừ điểm uy tín.
          </p>
        </div>

        {confirming ? (
          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={handleCancel}
              className="inline-flex min-h-[44px] items-center rounded-[10px] bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60"
            >
              {submitting ? "Đang hủy đơn..." : "Xác nhận hủy đơn"}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => setConfirming(false)}
              className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              Giữ lại đơn
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-[10px] border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2]"
          >
            Hủy đơn này
          </button>
        )}
      </div>

      {errorMsg ? (
        <p role="alert" className="mt-3 rounded-[10px] bg-[#FEE2E2] p-2.5 text-xs text-[#B91C1C]">
          {errorMsg}
        </p>
      ) : null}
    </section>
  );
}
