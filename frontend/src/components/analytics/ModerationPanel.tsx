"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, EyeOff, Scale, ShieldAlert } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { apiFetch, ApiClientError } from "@/lib/apiClient";
import { formatCredit, formatDateTimeVi, formatVnd } from "@/lib/formatters";
import type { ModerationQueue } from "@/types";

export function ModerationPanel({ onChanged }: { onChanged?: () => void }) {
  const [queue, setQueue] = useState<ModerationQueue | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string>("");
  const [noteByOrder, setNoteByOrder] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await apiFetch<ModerationQueue>("/admin/moderation", { cache: "no-store" });
      setQueue(data);
    } catch {
      setQueue(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  async function handleResolve(orderId: number, decision: "REFUND_TO_BUYER" | "COMPLETE_TO_SELLER") {
    setNotice(null);
    setBusyId(`ord-${orderId}`);
    const note =
      (noteByOrder[orderId] || "").trim() ||
      (decision === "REFUND_TO_BUYER"
        ? "Admin xác minh lỗi mô tả, hoàn tiền/Credit cho người mua."
        : "Admin xác minh đúng mô tả, chốt giao dịch cho người bán.");

    try {
      await apiFetch(`/admin/orders/${orderId}/resolve`, {
        method: "PATCH",
        body: JSON.stringify({ decision, note }),
      });
      await loadQueue();
      onChanged?.();
      setNotice({ type: "ok", text: `Đã phân xử đơn #${orderId} (${decision}).` });
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof ApiClientError ? err.message : "Phân xử tranh chấp thất bại.",
      });
    } finally {
      setBusyId("");
    }
  }

  async function handleHideListing(listingId: number) {
    setNotice(null);
    setBusyId(`lst-${listingId}`);
    try {
      const { data } = await apiFetch<{ status: string; cancelled_orders: number }>(
        `/admin/listings/${listingId}/hide`,
        {
          method: "PATCH",
          body: JSON.stringify({ reason: "Admin gỡ tin vi phạm quy định sàn HCMUTE" }),
        }
      );
      await loadQueue();
      onChanged?.();
      setNotice({
        type: "ok",
        text: `Đã ẩn tin #${listingId} (${data.status}), tự động hủy & hoàn tiền ${data.cancelled_orders} đơn đang mở.`,
      });
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof ApiClientError ? err.message : "Ẩn tin thất bại.",
      });
    } finally {
      setBusyId("");
    }
  }

  if (loading) {
    return <div className="h-48 animate-pulse rounded-[14px] bg-white" />;
  }

  if (!queue) return null;

  return (
    <div className="space-y-6">
      {notice ? (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-[12px] border p-3.5 text-sm font-medium ${
            notice.type === "ok"
              ? "border-[#BBF7D0] bg-[#DCFCE7] text-[#166534]"
              : "border-[#FECACA] bg-[#FEE2E2] text-[#B91C1C]"
          }`}
        >
          {notice.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <ShieldAlert className="h-4 w-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      ) : null}

      <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-5">
        <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-[#0F172A]">
          <Scale className="h-5 w-5 text-[#6D28D9]" aria-hidden="true" />
          Hàng đợi Đơn Tranh chấp (DISPUTED — {queue.disputed_orders.length})
        </h2>

        {queue.disputed_orders.length === 0 ? (
          <p className="rounded-[12px] bg-[#F8FAFC] p-4 text-sm text-[#475569]">
            Không có đơn hàng tranh chấp nào cần xử lý.
          </p>
        ) : (
          <div className="space-y-4">
            {queue.disputed_orders.map((d) => (
              <div
                key={d.id}
                className="rounded-[12px] border border-[#DDD6FE] bg-[#FAF5FF]/40 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[#005A9C]">{d.order_code}</span>
                    <StatusBadge status={d.status} cancelReason={d.cancel_reason} />
                    <span className="font-mono text-xs text-[#475569]">{d.course_code}</span>
                  </div>
                  <span className="text-sm font-bold text-[#0F172A] tabular-nums">
                    {d.payment_method === "CREDIT_SWAP"
                      ? formatCredit(d.amount_credit)
                      : formatVnd(d.amount_vnd)}
                  </span>
                </div>

                <p className="mt-2 font-semibold text-[#0F172A]">{d.listing_title}</p>
                <p className="mt-1 text-xs text-[#475569] tabular-nums">
                  Mua: <strong>{d.buyer_name}</strong> (Uy tín {d.buyer_trust}) • Bán:{" "}
                  <strong>{d.seller_name}</strong> (Uy tín {d.seller_trust}) • Điểm hẹn: {d.spot_name}
                </p>

                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    placeholder="Ghi chú quyết định phân xử..."
                    value={noteByOrder[d.id] || ""}
                    onChange={(e) =>
                      setNoteByOrder((prev) => ({ ...prev, [d.id]: e.target.value }))
                    }
                    className="min-h-[44px] flex-1 rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A]"
                  />
                  <button
                    type="button"
                    disabled={busyId === `ord-${d.id}`}
                    onClick={() => handleResolve(d.id, "REFUND_TO_BUYER")}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60"
                  >
                    Hoàn cho Người mua
                  </button>
                  <button
                    type="button"
                    disabled={busyId === `ord-${d.id}`}
                    onClick={() => handleResolve(d.id, "COMPLETE_TO_SELLER")}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[#005A9C] px-4 text-xs font-semibold text-white hover:bg-[#004477] disabled:opacity-60"
                  >
                    Chốt trả Người bán
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-5">
        <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-[#0F172A]">
          <EyeOff className="h-5 w-5 text-[#DC2626]" aria-hidden="true" />
          Kiểm duyệt Tin đăng gần đây ({queue.listings_for_review.length})
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-xs uppercase text-[#475569]">
                <th className="py-2.5 pr-3">ID / Môn</th>
                <th className="py-2.5 pr-3">Tiêu đề & Người bán</th>
                <th className="py-2.5 pr-3">Giá</th>
                <th className="py-2.5 pr-3">Trạng thái</th>
                <th className="py-2.5 text-right">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {queue.listings_for_review.slice(0, 20).map((l) => (
                <tr key={l.id}>
                  <td className="py-3 pr-3 font-mono text-xs text-[#475569]">
                    #{l.id} • {l.course_code}
                  </td>
                  <td className="py-3 pr-3">
                    <p className="font-semibold text-[#0F172A]">{l.title}</p>
                    <p className="text-xs text-[#475569] tabular-nums">
                      {l.seller_name} • {formatDateTimeVi(l.created_at)}
                    </p>
                  </td>
                  <td className="py-3 pr-3 text-xs font-semibold text-[#0F172A] tabular-nums">
                    {l.price_vnd > 0 ? formatVnd(l.price_vnd) : formatCredit(l.price_credit)}
                  </td>
                  <td className="py-3 pr-3">
                    <StatusBadge status={l.status} />
                  </td>
                  <td className="py-3 text-right">
                    {l.status !== "HIDDEN" && l.status !== "SOLD" ? (
                      <button
                        type="button"
                        disabled={busyId === `lst-${l.id}`}
                        onClick={() => handleHideListing(l.id)}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-[10px] border border-[#FECACA] bg-[#FEE2E2] px-3 text-xs font-semibold text-[#B91C1C] hover:bg-[#FECACA] disabled:opacity-50"
                      >
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        Ẩn tin & Hoàn tiền
                      </button>
                    ) : (
                      <span className="text-xs text-[#475569]">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
