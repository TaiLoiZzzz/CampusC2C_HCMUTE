"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Clock, Copy, FileText, QrCode, ShieldAlert } from "lucide-react";
import { apiFetch, ApiClientError, getReceiptPdfUrl } from "@/lib/apiClient";
import { formatDateTimeVi } from "@/lib/formatters";
import { HANDOVER_EARLY_MS } from "@/lib/orderRules";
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
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const qrIssued = Boolean(order.has_handover_qr || order.handover_qr_token);

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (!isSeller || !order.handover_qr_token) return;
    QRCode.toDataURL(order.handover_qr_token, { width: 240, margin: 4 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(""));
  }, [isSeller, order.handover_qr_token]);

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

  if (!qrIssued) return null;

  const meetupMs = new Date(order.scheduled_meetup_at).getTime();
  const openAtMs = Number.isFinite(meetupMs) ? meetupMs - HANDOVER_EARLY_MS : 0;
  const isBeforeWindow = Number.isFinite(meetupMs) && nowMs < openAtMs;
  const windowOpenTimeLabel = Number.isFinite(openAtMs)
    ? formatDateTimeVi(new Date(openAtMs).toISOString())
    : "";

  return (
    <section className="rounded-[14px] border border-[#99F6E4] bg-white p-5">
      <div className="flex flex-col justify-between gap-3 border-b border-[#E2E8F0] pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-[#0F172A]">
            <QrCode className="h-5 w-5 text-[#0F766E]" aria-hidden="true" />
            Biên nhận đơn hàng & Mã QR bàn giao
          </h2>
          <p className="mt-0.5 text-xs text-[#475569]">
            Mã QR do Người bán nắm giữ riêng tư (hiệu lực 14 ngày). Chỉ xác nhận trong khung 30 phút
            trước giờ hẹn sau khi kiểm tra đúng sách.
          </p>
        </div>

        <a
          href={getReceiptPdfUrl(order.id)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[10px] border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#0F172A] transition hover:bg-[#F8FAFC]"
        >
          <FileText className="h-4 w-4 text-[#005A9C]" aria-hidden="true" />
          {isSeller ? "Tải Phiếu bàn giao kèm QR (PDF)" : "Tải Biên nhận đơn hàng (PDF)"}
        </a>
      </div>

      {order.status === "MEETUP_SCHEDULED" ? (
        <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-12 md:items-start">
          {isSeller && order.handover_qr_token ? (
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
              <p className="mt-2.5 text-center text-xs text-[#475569]">
                Chỉ xuất trình mã này cho Người mua khi đã gặp mặt trực tiếp và giao sách.
              </p>
              <button
                type="button"
                onClick={handleCopyToken}
                className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
              >
                {copied ? <Check className="h-4 w-4 text-[#166534]" /> : <Copy className="h-4 w-4" />}
                {copied ? "Đã sao chép mã xác nhận" : "Sao chép mã xác nhận QR"}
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
                Quét mã QR trực tiếp từ màn hình hoặc phiếu PDF của Người bán khi hai bên gặp nhau tại
                điểm hẹn để hoàn tất đơn hàng.
              </p>

              {isBeforeWindow ? (
                <div className="flex items-start gap-2 rounded-[10px] border border-[#FDE68A] bg-[#FEF3C7] p-3 text-xs font-medium text-[#92400E]">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Chưa đến thời gian bàn giao. Cửa sổ xác nhận sẽ mở từ{" "}
                    <strong className="tabular-nums">{windowOpenTimeLabel}</strong> (30 phút trước giờ
                    hẹn).
                  </span>
                </div>
              ) : null}

              <div>
                <label htmlFor="qr-token-input" className="mb-1 block text-xs font-semibold text-[#0F172A]">
                  Mã xác nhận nhận hàng
                </label>
                <textarea
                  id="qr-token-input"
                  rows={3}
                  required
                  disabled={isBeforeWindow}
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="Dán mã xác nhận lấy từ mã QR của người bán..."
                  className="w-full rounded-[10px] border border-[#CBD5E1] bg-white p-3 font-mono text-xs text-[#0F172A] focus:border-[#005A9C] focus:outline-none disabled:bg-[#F1F5F9]"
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
                disabled={submitting || isBeforeWindow}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[10px] bg-[#0F766E] px-4 text-sm font-semibold text-white transition hover:bg-[#0D5E57] disabled:opacity-60"
              >
                {isBeforeWindow
                  ? `Mở xác nhận từ ${windowOpenTimeLabel}`
                  : submitting
                  ? "Đang xác thực đơn hàng..."
                  : "Xác nhận đã nhận sách & Hoàn tất"}
              </button>
            </form>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}