"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, FileText, QrCode, ShieldAlert } from "lucide-react";
import { apiFetch, ApiClientError, getReceiptPdfUrl } from "@/lib/apiClient";
import { trackFunnelEvent } from "@/lib/utmTracker";
import type { OrderDetail } from "@/types";

interface HandoverQrSectionProps {
  order: OrderDetail;
  isBuyer: boolean;
  isSeller: boolean;
  onCompleted: () => Promise<void>;
}

export function HandoverQrSection({ order, isBuyer, isSeller, onCompleted }: HandoverQrSectionProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [tokenInput, setTokenInput] = useState("");
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!order.handover_qr_token) return;
    QRCode.toDataURL(order.handover_qr_token, { width: 240, margin: 4 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(""));
  }, [order.handover_qr_token]);

  async function handleCopyToken() {
    if (!order.handover_qr_token) return;
    await navigator.clipboard.writeText(order.handover_qr_token);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  async function handleVerifyHandover(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);
    try {
      await apiFetch(`/orders/${order.id}/handover-verify`, {
        method: "POST",
        body: JSON.stringify({ qr_token: tokenInput.trim() }),
      });
      trackFunnelEvent("purchase", { listing_id: order.listing_id, course_id: order.course_id });
      await onCompleted();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Xác thực QR bàn giao thất bại.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!order.handover_qr_token) return null;

  return (
    <section className="rounded-[14px] border border-[#99F6E4] bg-white p-5">
      <div className="flex flex-col justify-between gap-3 border-b border-[#E2E8F0] pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-[#0F172A]">
            <QrCode className="h-5 w-5 text-[#0F766E]" aria-hidden="true" />
            Bàn giao O2O & Biên nhận PDF (Xác thực HMAC-SHA256)
          </h2>
          <p className="mt-0.5 text-xs text-[#475569]">
            Token QR bàn giao được ký HMAC-SHA256 (hiệu lực 14 ngày). Chỉ xác nhận sau khi đã kiểm
            tra đúng tình trạng sách tại điểm hẹn.
          </p>
        </div>

        <a
          href={getReceiptPdfUrl(order.id)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[10px] border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#0F172A] transition hover:bg-[#F8FAFC]"
        >
          <FileText className="h-4 w-4 text-[#005A9C]" aria-hidden="true" />
          Tải Biên nhận PDF (HMAC-SHA256)
        </a>
      </div>

      {order.status === "MEETUP_SCHEDULED" ? (
        <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-12 md:items-start">
          {isSeller ? (
            <div className="flex flex-col items-center rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-4 md:col-span-6">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#0F766E]">
                Mã QR dành cho Người bán đưa Người mua quét
              </p>
              {qrDataUrl ? (
                <div className="rounded-[12px] border border-[#CBD5E1] bg-white p-4">
                  <img
                    src={qrDataUrl}
                    alt={`QR bàn giao đơn ${order.order_code}`}
                    width={220}
                    height={220}
                    className="h-[220px] w-[220px]"
                  />
                </div>
              ) : null}
              <button
                type="button"
                onClick={handleCopyToken}
                className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
              >
                {copied ? <Check className="h-4 w-4 text-[#166534]" /> : <Copy className="h-4 w-4" />}
                {copied ? "Đã sao chép token QR" : "Sao chép chuỗi qr_token"}
              </button>
            </div>
          ) : null}

          {isBuyer ? (
            <form
              onSubmit={handleVerifyHandover}
              className={`space-y-3 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-4 ${
                isSeller ? "md:col-span-6" : "md:col-span-12"
              }`}
            >
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Xác nhận đã nhận đúng sách (Người mua)
              </h3>
              <p className="text-xs text-[#475569]">
                Quét mã QR trên màn hình Người bán hoặc trên Biên nhận PDF để lấy chuỗi token xác thực
                HMAC-SHA256 và hoàn tất đơn.
              </p>
              <div>
                <label htmlFor="qr-token-input" className="mb-1 block text-xs font-semibold text-[#0F172A]">
                  Chuỗi QR Token bàn giao
                </label>
                <textarea
                  id="qr-token-input"
                  rows={3}
                  required
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="Dán chuỗi payload.hmac từ mã QR bàn giao..."
                  className="w-full rounded-[10px] border border-[#CBD5E1] bg-white p-3 font-mono text-xs text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
                />
              </div>

              {errorMsg ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[10px] bg-[#FEE2E2] p-2.5 text-xs text-[#B91C1C]"
                >
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[10px] bg-[#0F766E] px-4 text-sm font-semibold text-white transition hover:bg-[#0D5E57] disabled:opacity-60"
              >
                {submitting ? "Đang kiểm tra chữ ký HMAC..." : "Xác nhận nhận sách & Chốt đơn"}
              </button>
            </form>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
