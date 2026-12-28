"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, MapPin, ShieldAlert } from "lucide-react";
import { MeetupMapDynamic } from "@/components/maps/MeetupMapDynamic";
import { ZoneBadge } from "@/components/ui/StatusBadge";
import { apiFetch, ApiClientError } from "@/lib/apiClient";
import { PAYMENT_METHOD_META } from "@/lib/constants";
import { formatCredit, formatDateTimeVi, formatVnd } from "@/lib/formatters";
import { canCancelOrder, HANDOVER_EARLY_MS } from "@/lib/orderRules";
import { useAuth } from "@/providers/AuthProvider";
import type { OrderDetailResponse } from "@/types";
import { CancelOrderSection } from "./CancelOrderSection";
import { HandoverQrSection } from "./HandoverQrSection";
import { OrderPaymentHistory } from "./OrderPaymentHistory";
import { OrderStepper } from "./OrderStepper";
import { ReviewForm } from "./ReviewForm";
import { VietQrSandboxBox } from "./VietQrSandboxBox";

export function OrderDetailView({ orderId }: { orderId: number }) {
  const { user, refreshAuth } = useAuth();
  const [payload, setPayload] = useState<OrderDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  const [exceptionMode, setExceptionMode] = useState<"none" | "noshow" | "dispute">("none");
  const [exceptionNote, setExceptionNote] = useState("");

  const fetchDetail = useCallback(async () => {
    try {
      const { data } = await apiFetch<OrderDetailResponse>(`/orders/${orderId}`, {
        cache: "no-store",
      });
      setPayload(data);
      setLoadError("");
    } catch (err) {
      setLoadError(err instanceof ApiClientError ? err.message : "Không tải được chi tiết đơn hàng.");
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void fetchDetail();
  }, [fetchDetail]);

  async function refreshEverything() {
    await Promise.all([fetchDetail(), refreshAuth()]);
  }

  async function handleSellerConfirm() {
    setActionError("");
    setActionBusy(true);
    try {
      await apiFetch(`/orders/${orderId}/confirm`, { method: "PATCH" });
      await refreshEverything();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : "Xác nhận lịch hẹn thất bại.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleSubmitException(e: React.FormEvent) {
    e.preventDefault();
    if (!payload || !user) return;
    setActionError("");
    setActionBusy(true);

    const isBuyer = user.id === payload.order.buyer_id;
    try {
      if (exceptionMode === "noshow") {
        await apiFetch(`/orders/${orderId}/cancel-noshow`, {
          method: "POST",
          body: JSON.stringify({
            offender_role: isBuyer ? "SELLER" : "BUYER",
            note: exceptionNote.trim() || "Không tới điểm hẹn đúng giờ",
          }),
        });
      } else if (exceptionMode === "dispute") {
        await apiFetch(`/orders/${orderId}/dispute`, {
          method: "POST",
          body: JSON.stringify({ reason_note: exceptionNote.trim() }),
        });
      }
      setExceptionMode("none");
      setExceptionNote("");
      await refreshEverything();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : "Thao tác ngoại lệ thất bại.");
    } finally {
      setActionBusy(false);
    }
  }

  if (loading) {
    return <div className="h-64 animate-pulse rounded-[14px] border border-[#E2E8F0] bg-white" />;
  }

  if (loadError || !payload) {
    return (
      <div className="rounded-[14px] border border-[#FECACA] bg-white p-8 text-center">
        <h1 className="text-lg font-bold text-[#B91C1C]">Không thể mở đơn hàng</h1>
        <p className="mt-1 text-sm text-[#475569]">{loadError}</p>
        <Link
          href="/don-hang"
          className="mt-4 inline-flex min-h-[44px] items-center rounded-[10px] bg-[#005A9C] px-4 text-sm font-semibold text-white"
        >
          Quay về danh sách đơn hàng
        </Link>
      </div>
    );
  }

  const { order, transactions, vietqr_sandbox } = payload;
  const isBuyer = user?.id === order.buyer_id;
  const isSeller = user?.id === order.seller_id;
  const canSellerConfirm =
    isSeller && (order.status === "PENDING" || order.status === "PAID_ESCROW");
  const canReportNoShow = ["CONFIRMED", "PAID_ESCROW", "MEETUP_SCHEDULED"].includes(order.status);
  const canBuyerDispute = isBuyer && order.status === "MEETUP_SCHEDULED";
  const meetupMs = new Date(order.scheduled_meetup_at).getTime();
  const isBeforeMeetupTime = Number.isFinite(meetupMs) && Date.now() < meetupMs;
  const isBeforeDisputeWindow = Number.isFinite(meetupMs) && Date.now() < meetupMs - HANDOVER_EARLY_MS;
  const canCancel = (isBuyer || isSeller) && canCancelOrder(order, Date.now());

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <Link href="/don-hang" className="text-xs font-semibold text-[#005A9C] hover:underline">
            ← Danh sách đơn hàng
          </Link>
          <h1 className="mt-1 flex flex-wrap items-center gap-2 text-2xl font-bold text-[#0F172A]">
            <span>Đơn hàng</span>
            <span className="font-mono text-[#005A9C]">{order.order_code}</span>
          </h1>
        </div>
        <div className="text-xs text-[#475569] tabular-nums">
          Khởi tạo: {formatDateTimeVi(order.created_at)}
        </div>
      </div>

      {actionError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[12px] border border-[#FECACA] bg-[#FEE2E2] p-3.5 text-sm text-[#B91C1C]"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      ) : null}

      <OrderStepper order={order} />

      {vietqr_sandbox ? (
        <VietQrSandboxBox
          orderCode={order.order_code}
          info={vietqr_sandbox}
          isBuyer={isBuyer}
          onPaid={refreshEverything}
        />
      ) : null}

      {canSellerConfirm ? (
        <section className="flex flex-col justify-between gap-3 rounded-[14px] border border-[#BAE6FD] bg-[#F0F9FF] p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Xác nhận lịch hẹn giao nhận (Người bán)
            </h2>
            <p className="mt-0.5 text-xs text-[#475569]">
              Bấm xác nhận để chốt giờ hẹn và phát hành mã QR bàn giao cho người mua.
            </p>
          </div>
          <button
            type="button"
            disabled={actionBusy}
            onClick={handleSellerConfirm}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[10px] bg-[#005A9C] px-5 text-sm font-semibold text-white hover:bg-[#004477] disabled:opacity-60"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {actionBusy ? "Đang xác nhận..." : "Xác nhận lịch hẹn"}
          </button>
        </section>
      ) : null}

      <HandoverQrSection
        order={order}
        isBuyer={isBuyer}
        isSeller={isSeller}
        onCompleted={refreshEverything}
      />

      {order.status === "COMPLETED" && (isBuyer || isSeller) ? <ReviewForm orderId={order.id} /> : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-5 lg:col-span-6">
          <h2 className="mb-3 text-lg font-semibold text-[#0F172A]">Thông tin sản phẩm & Đối tác</h2>
          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-[#475569]">Tài liệu:</dt>
              <dd className="text-right font-semibold text-[#0F172A]">
                <Link href={`/tin-dang/${order.listing_slug}`} className="hover:text-[#005A9C]">
                  {order.listing_title}
                </Link>
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#475569]">Học phần:</dt>
              <dd className="font-mono font-semibold text-[#0F172A]">
                {order.course_code} — {order.course_name}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#475569]">Phương thức:</dt>
              <dd className="font-medium text-[#0F172A]">
                {PAYMENT_METHOD_META[order.payment_method]?.label || order.payment_method}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#475569]">Giá trị đơn:</dt>
              <dd className="font-bold text-[#0F172A] tabular-nums">
                {order.payment_method === "CREDIT_SWAP"
                  ? formatCredit(order.amount_credit)
                  : formatVnd(order.amount_vnd)}
              </dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-[#E2E8F0] pt-2.5">
              <dt className="text-[#475569]">Người mua:</dt>
              <dd className="text-right text-[#0F172A] tabular-nums">
                <strong>{order.buyer_name}</strong> ({order.buyer_faculty} • Uy tín{" "}
                {order.buyer_trust}/100 • <code className="font-mono text-xs">{order.buyer_email}</code>)
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#475569]">Người bán:</dt>
              <dd className="text-right text-[#0F172A] tabular-nums">
                <strong>{order.seller_name}</strong> ({order.seller_faculty} • Uy tín{" "}
                {order.seller_trust}/100 • <code className="font-mono text-xs">{order.seller_email}</code>)
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-5 lg:col-span-6">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-lg font-semibold text-[#0F172A]">
              <MapPin className="h-5 w-5 text-[#005A9C]" aria-hidden="true" />
              Điểm hẹn O2O
            </h2>
            <ZoneBadge zone={order.zone_type} />
          </div>
          <p className="mb-3 text-sm text-[#475569]">
            <strong>{order.spot_name}</strong> • Giờ hẹn:{" "}
            <strong className="tabular-nums">{formatDateTimeVi(order.scheduled_meetup_at)}</strong>
          </p>
          <MeetupMapDynamic
            spots={[
              {
                id: order.meetup_spot_id,
                code: "SPOT",
                name: order.spot_name,
                lat: order.lat,
                lng: order.lng,
                zone_type: order.zone_type,
              },
            ]}
            selectedSpotId={order.meetup_spot_id}
            heightClass="h-[220px]"
          />
        </section>
      </div>

      <OrderPaymentHistory transactions={transactions} />

      {canCancel ? <CancelOrderSection order={order} onCancelled={refreshEverything} /> : null}

      {canReportNoShow || canBuyerDispute ? (
        <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-[#0F172A]">
                <AlertTriangle className="h-4 w-4 text-[#DC2626]" aria-hidden="true" />
                Xử lý ngoại lệ tại điểm hẹn
              </h2>
              <p className="text-xs text-[#475569]">
                Chỉ sử dụng khi đối phương vắng mặt hoặc sách thực tế sai mô tả. Thao tác này sẽ đóng
                hoặc đóng băng đơn hàng để Admin xử lý.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {canReportNoShow ? (
                <button
                  type="button"
                  disabled={isBeforeMeetupTime}
                  title={isBeforeMeetupTime ? "Chỉ được báo đối tác không đến hẹn sau khi đã đến giờ hẹn." : undefined}
                  onClick={() =>
                    setExceptionMode((m) => (m === "noshow" ? "none" : "noshow"))
                  }
                  className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[#FECACA] bg-[#FEE2E2] px-4 text-xs font-semibold text-[#B91C1C] hover:bg-[#FECACA] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isBeforeMeetupTime ? "Báo vắng mặt (mở sau giờ hẹn)" : "Báo đối tác không đến hẹn"}
                </button>
              ) : null}
              {canBuyerDispute ? (
                <button
                  type="button"
                  disabled={isBeforeDisputeWindow}
                  title={isBeforeDisputeWindow ? "Chỉ được khiếu nại sản phẩm khi đã đến khung giờ hẹn gặp." : undefined}
                  onClick={() =>
                    setExceptionMode((m) => (m === "dispute" ? "none" : "dispute"))
                  }
                  className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[#DDD6FE] bg-[#EDE9FE] px-4 text-xs font-semibold text-[#6D28D9] hover:bg-[#DDD6FE] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isBeforeDisputeWindow ? "Khiếu nại (mở từ 30p trước hẹn)" : "Khiếu nại sản phẩm sai mô tả"}
                </button>
              ) : null}
            </div>
          </div>

          {exceptionMode !== "none" ? (
            <form onSubmit={handleSubmitException} className="mt-4 space-y-3 border-t border-[#E2E8F0] pt-4">
              <p className="text-xs font-semibold text-[#0F172A]">
                {exceptionMode === "noshow"
                  ? "Xác nhận báo đối phương vắng mặt tại điểm hẹn: hệ thống sẽ hoàn tiền/Credit và trừ 15 điểm uy tín bên vi phạm."
                  : "Mở yêu cầu hỗ trợ tranh chấp: tiền/Credit được tạm giữ nguyên vẹn để Quản trị viên phân xử."}
              </p>
              <textarea
                rows={2}
                required={exceptionMode === "dispute"}
                minLength={exceptionMode === "dispute" ? 5 : undefined}
                value={exceptionNote}
                onChange={(e) => setExceptionNote(e.target.value)}
                placeholder={
                  exceptionMode === "dispute"
                    ? "Mô tả lỗi sách thực tế (tối thiểu 5 ký tự)..."
                    : "Ghi chú tình huống tại điểm hẹn..."
                }
                className="w-full rounded-[10px] border border-[#CBD5E1] p-3 text-sm text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="inline-flex min-h-[44px] items-center rounded-[10px] bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60"
                >
                  {actionBusy ? "Đang xử lý..." : "Xác nhận gửi báo cáo"}
                </button>
                <button
                  type="button"
                  onClick={() => setExceptionMode("none")}
                  className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#0F172A]"
                >
                  Hủy bỏ
                </button>
              </div>
            </form>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
