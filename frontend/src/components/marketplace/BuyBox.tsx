"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, CheckCircle2, Lock, MapPin, ShieldAlert } from "lucide-react";
import { ZoneBadge } from "@/components/ui/StatusBadge";
import { apiFetch, ApiClientError } from "@/lib/apiClient";
import { PAYMENT_METHOD_META } from "@/lib/constants";
import { formatCredit, formatVnd } from "@/lib/formatters";
import { getOrCreateSessionId, getStoredUtm, trackFunnelEvent } from "@/lib/utmTracker";
import { useAuth } from "@/providers/AuthProvider";
import type {
  ListingAlternative,
  ListingDetail,
  MeetupSpot,
  OrderBase,
  PaymentMethod,
} from "@/types";
import { ConflictModal409 } from "./ConflictModal409";

interface BuyBoxProps {
  listing: ListingDetail;
  spots: MeetupSpot[];
  selectedSpotId: number;
  onSelectSpotId: (id: number) => void;
}

function getDefaultMeetupDateTime(): string {
  // mac dinh 15 phut toi de sinh vien/nguoi test co the gap mat va xac nhan trong cua so 30 phut
  const d = new Date(Date.now() + 15 * 60_000);
  d.setSeconds(0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function BuyBox({ listing, spots, selectedSpotId, onSelectSpotId }: BuyBoxProps) {
  const router = useRouter();
  const { user, refreshAuth } = useAuth();

  const availableMethods = useMemo<PaymentMethod[]>(() => {
    if (listing.trade_mode === "VND") return ["VND_QR", "VND_CASH_MEETUP"];
    if (listing.trade_mode === "CREDIT") return ["CREDIT_SWAP"];
    if (listing.trade_mode === "BOTH") return ["VND_QR", "VND_CASH_MEETUP", "CREDIT_SWAP"];
    return [];
  }, [listing.trade_mode]);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(availableMethods[0] || "VND_QR");
  const [meetupAt, setMeetupAt] = useState<string>(getDefaultMeetupDateTime);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [conflictState, setConflictState] = useState<{
    open: boolean;
    message: string;
    alternatives: ListingAlternative[];
  }>({ open: false, message: "", alternatives: [] });

  const trackedProductViewRef = useRef(false);
  const trackedInitiateRef = useRef(false);

  useEffect(() => {
    if (!trackedProductViewRef.current) {
      trackedProductViewRef.current = true;
      trackFunnelEvent("product_view", { listing_id: listing.id, course_id: listing.course_id });
    }
  }, [listing.id, listing.course_id]);

  function markInitiateTrade() {
    if (!trackedInitiateRef.current) {
      trackedInitiateRef.current = true;
      trackFunnelEvent("initiate_trade", { listing_id: listing.id, course_id: listing.course_id });
    }
  }

  const activeSpot = spots.find((s) => s.id === selectedSpotId);
  const isOwner = user?.id === listing.seller_id;
  const isActive = listing.status === "ACTIVE" && listing.quantity === 1;

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");

    if (!user) {
      router.push(`/dang-nhap?returnUrl=${encodeURIComponent(`/tin-dang/${listing.slug}`)}`);
      return;
    }

    const scheduledDate = new Date(meetupAt);
    if (Number.isNaN(scheduledDate.getTime()) || scheduledDate.getTime() <= Date.now()) {
      setErrorMsg("Vui lòng chọn thời gian hẹn gặp ở tương lai.");
      return;
    }

    markInitiateTrade();
    trackFunnelEvent("begin_checkout", { listing_id: listing.id, course_id: listing.course_id });

    setSubmitting(true);
    try {
      const utm = getStoredUtm();
      const { data } = await apiFetch<{ order: OrderBase }>("/orders", {
        method: "POST",
        body: JSON.stringify({
          listing_id: listing.id,
          meetup_spot_id: selectedSpotId,
          scheduled_meetup_at: scheduledDate.toISOString(),
          payment_method: paymentMethod,
          session_id: getOrCreateSessionId(),
          utm_source: utm.utm_source,
          utm_medium: utm.utm_medium,
          utm_campaign: utm.utm_campaign,
        }),
      });
      await refreshAuth();
      router.push(`/don-hang/${data.order.id}`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 409 && err.code === "STOCK_RACE_CONFLICT") {
          const alts = Array.isArray(err.details?.alternative_listings)
            ? (err.details.alternative_listings as ListingAlternative[])
            : [];
          setConflictState({ open: true, message: err.message, alternatives: alts });
          return;
        }
        if (err.status === 401) {
          router.push(`/dang-nhap?returnUrl=${encodeURIComponent(`/tin-dang/${listing.slug}`)}`);
          return;
        }
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Không thể tạo đơn giữ chỗ. Vui lòng thử lại.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className="rounded-[14px] border border-[#E2E8F0] bg-white p-5 sm:p-6 lg:sticky lg:top-20">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E2E8F0] pb-4">
          <div className="flex flex-wrap items-baseline gap-3">
            {listing.trade_mode === "VND" || listing.trade_mode === "BOTH" ? (
              <span className="text-2xl font-bold text-[#0F172A] tabular-nums">
                {formatVnd(listing.price_vnd)}
              </span>
            ) : null}
            {listing.trade_mode === "CREDIT" || listing.trade_mode === "BOTH" ? (
              <span className="text-lg font-bold text-[#B45309] tabular-nums">
                {formatCredit(listing.price_credit)}
              </span>
            ) : null}
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#F0F9FF] px-2.5 py-1 text-xs font-semibold text-[#0369A1]">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Sản phẩm chính chủ
          </span>
        </div>

        {!isActive ? (
          <div className="mt-4 rounded-[12px] border border-[#FDE68A] bg-[#FEF3C7] p-4 text-sm text-[#92400E]">
            Tin đăng hiện ở trạng thái <strong>{listing.status}</strong> và tạm khóa giao dịch. Vui lòng
            chọn các tin thay thế cùng mã môn bên dưới.
          </div>
        ) : availableMethods.length === 0 ? (
          <div className="mt-4 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm text-[#475569]">
            Tin đăng này hiện không hỗ trợ thanh toán trực tuyến trên hệ thống.
          </div>
        ) : (
          <form onSubmit={handleCheckout} className="mt-4 space-y-4">
            <div>
              <label htmlFor="buybox-spot" className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
                <MapPin className="h-4 w-4 text-[#005A9C]" aria-hidden="true" />
                Điểm hẹn O2O trong campus
              </label>
              <select
                id="buybox-spot"
                value={selectedSpotId}
                onChange={(e) => {
                  markInitiateTrade();
                  onSelectSpotId(Number(e.target.value));
                }}
                className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
              >
                {spots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              {activeSpot ? (
                <div className="mt-2">
                  <ZoneBadge zone={activeSpot.zone_type} />
                </div>
              ) : null}
            </div>

            <div>
              <label htmlFor="buybox-time" className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
                <CalendarClock className="h-4 w-4 text-[#005A9C]" aria-hidden="true" />
                Thời gian hẹn gặp dự kiến
              </label>
              <input
                id="buybox-time"
                type="datetime-local"
                value={meetupAt}
                onChange={(e) => {
                  markInitiateTrade();
                  setMeetupAt(e.target.value);
                }}
                required
                className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] tabular-nums focus:border-[#005A9C] focus:outline-none"
              />
              <p className="mt-1 text-xs text-[#475569]">
                Xác nhận nhận hàng bằng mã QR được mở từ 30 phút trước giờ hẹn.
              </p>
            </div>

            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-[#0F172A]">
                Phương thức thanh toán / ký quỹ
              </legend>
              <div className="space-y-2">
                {availableMethods.map((m) => {
                  const meta = PAYMENT_METHOD_META[m];
                  const selected = paymentMethod === m;
                  return (
                    <label
                      key={m}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-[10px] border p-3 transition ${
                        selected
                          ? "border-[#005A9C] bg-[#F0F9FF]"
                          : "border-[#E2E8F0] bg-white hover:border-[#94A3B8]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="payment_method"
                        value={m}
                        checked={selected}
                        onChange={() => {
                          markInitiateTrade();
                          setPaymentMethod(m);
                        }}
                        className="mt-1 h-4 w-4 accent-[#005A9C]"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-[#0F172A]">
                          {meta.label}
                        </span>
                        <span className="mt-0.5 block text-xs text-[#475569]">{meta.desc}</span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {paymentMethod === "CREDIT_SWAP" && user ? (
              <div className="rounded-[10px] border border-[#FDE68A] bg-[#FEF3C7] px-3 py-2 text-xs text-[#78350F] tabular-nums">
                Số dư hiện tại của bạn: <strong>{user.credit_balance} Credit</strong> (cần{" "}
                <strong>{listing.price_credit} Credit</strong>).
              </div>
            ) : null}

            {errorMsg ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-[10px] border border-[#FECACA] bg-[#FEE2E2] p-3 text-sm text-[#B91C1C]"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            ) : null}

            {isOwner ? (
              <div className="rounded-[10px] bg-[#F1F5F9] p-3 text-center text-sm font-medium text-[#475569]">
                Đây là tin đăng của bạn. Vào{" "}
                <Link href="/tai-khoan" className="font-semibold text-[#005A9C] underline">
                  Tài khoản
                </Link>{" "}
                để Đẩy tin hoặc theo dõi đơn bán.
              </div>
            ) : (
              <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E2E8F0] bg-white/95 p-3 backdrop-blur-sm lg:static lg:border-0 lg:bg-transparent lg:p-0">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#005A9C] px-5 text-sm font-semibold text-white transition hover:bg-[#004477] disabled:opacity-60"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  {submitting
                    ? "Đang khóa giữ chỗ nguyên tử..."
                    : user
                    ? "Đặt mua & Giữ chỗ ngay"
                    : "Đăng nhập .edu.vn để đặt giữ"}
                </button>
              </div>
            )}
          </form>
        )}
      </div>

      <ConflictModal409
        open={conflictState.open}
        message={conflictState.message}
        alternatives={conflictState.alternatives}
        onClose={() => setConflictState((prev) => ({ ...prev, open: false }))}
      />
    </>
  );
}
