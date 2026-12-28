"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Clock, CreditCard, ShieldCheck } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/apiClient";
import { formatCountdownMmSs, formatVnd } from "@/lib/formatters";
import type { VietQrSandboxInfo } from "@/types";

interface VietQrSandboxBoxProps {
  orderCode: string;
  info: VietQrSandboxInfo;
  isBuyer: boolean;
  onPaid: () => Promise<void>;
}

export function VietQrSandboxBox({ orderCode, info, isBuyer, onPaid }: VietQrSandboxBoxProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const payload = `VIETQR|${info.bank_bin}|${info.account_no}|${info.amount_vnd}|${info.content}`;
    QRCode.toDataURL(payload, { width: 220, margin: 2 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(""));
  }, [info]);

  const countdown = formatCountdownMmSs(info.expires_at, nowMs);

  async function handleSimulatePay() {
    setErrorMsg("");
    setSubmitting(true);
    try {
      await apiFetch("/payments/sandbox/simulate", {
        method: "POST",
        body: JSON.stringify({ order_code: orderCode }),
      });
      await onPaid();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Thanh toán Sandbox thất bại.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-[14px] border border-[#CBD5E1] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#17457A] px-5 py-3 text-white">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <CreditCard className="h-4 w-4 text-[#FFD84D]" aria-hidden="true" />
          Cổng VietQR Sandbox (Ký quỹ mô phỏng HMAC-SHA256)
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFD84D] px-3 py-0.5 text-xs font-bold text-[#17457A] tabular-nums">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          Giữ chỗ: {countdown.label}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-12 sm:items-center">
        <div className="flex justify-center sm:col-span-5">
          {qrDataUrl ? (
            <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-3">
              <img
                src={qrDataUrl}
                alt={`Mã VietQR Sandbox cho đơn ${orderCode}`}
                width={200}
                height={200}
                className="h-[200px] w-[200px]"
              />
            </div>
          ) : (
            <div className="h-[220px] w-[220px] animate-pulse rounded-[12px] bg-[#F1F5F9]" />
          )}
        </div>

        <div className="space-y-2.5 text-sm sm:col-span-7">
          <p className="text-xs text-[#475569]">
            Tiền được ghi nhận vào tài khoản ký quỹ Sandbox của sàn và chỉ giải phóng sau khi xác
            nhận QR bàn giao tại điểm hẹn.
          </p>
          <dl className="space-y-1.5 rounded-[10px] bg-[#F8FAFC] p-3.5 text-xs">
            <div className="flex justify-between">
              <dt className="text-[#475569]">Ngân hàng (BIN):</dt>
              <dd className="font-mono font-semibold text-[#0F172A]">{info.bank_bin}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#475569]">Số tài khoản Sandbox:</dt>
              <dd className="font-mono font-semibold text-[#0F172A]">{info.account_no}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#475569]">Số tiền thanh toán:</dt>
              <dd className="font-bold text-[#0F172A] tabular-nums">{formatVnd(info.amount_vnd)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#475569]">Nội dung chuyển khoản:</dt>
              <dd className="font-mono font-bold text-[#005A9C]">{info.content}</dd>
            </div>
          </dl>

          {errorMsg ? (
            <p role="alert" className="rounded-[10px] bg-[#FEE2E2] p-2.5 text-xs font-medium text-[#B91C1C]">
              {errorMsg}
            </p>
          ) : null}

          {isBuyer ? (
            <button
              type="button"
              disabled={submitting || countdown.expired}
              onClick={handleSimulatePay}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#005A9C] px-4 text-sm font-semibold text-white transition hover:bg-[#004477] disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {countdown.expired
                ? "Đơn đã hết hạn 15 phút"
                : submitting
                ? "Đang gửi Webhook HMAC..."
                : "Xác nhận thanh toán Sandbox (Mô phỏng)"}
            </button>
          ) : (
            <p className="text-xs font-medium text-[#475569]">
              Đang chờ người mua thực hiện thanh toán qua cổng VietQR Sandbox.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
