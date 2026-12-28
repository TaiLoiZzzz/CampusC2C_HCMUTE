"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Copy, LogOut, ShieldCheck, Sparkles, UserCheck } from "lucide-react";
import { CreditChip } from "@/components/ui/CreditChip";
import { apiFetch, ApiClientError } from "@/lib/apiClient";
import { LEDGER_TYPE_LABELS } from "@/lib/constants";
import { formatCredit, formatDateTimeVi, formatVnd } from "@/lib/formatters";
import { useAuth } from "@/providers/AuthProvider";
import type { ListingCardItem } from "@/types";

export function AccountDashboard() {
  const router = useRouter();
  const { user, profile, refreshAuth, logout } = useAuth();

  const [myListings, setMyListings] = useState<ListingCardItem[]>([]);
  const [loadingListings, setLoadingListings] = useState(false);
  const [boostBusyId, setBoostBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const loadMyListings = useCallback(async () => {
    if (!user || user.role !== "STUDENT") return;
    setLoadingListings(true);
    try {
      const { data } = await apiFetch<ListingCardItem[]>("/listings?seller_id=me&limit=24");
      setMyListings(data.filter((item) => item.trade_mode !== "BARTER"));
    } catch {
      setMyListings([]);
    } finally {
      setLoadingListings(false);
    }
  }, [user]);

  useEffect(() => {
    void loadMyListings();
  }, [loadMyListings]);

  async function handleBoost(listingId: number) {
    setNotice(null);
    setBoostBusyId(listingId);
    try {
      const { data } = await apiFetch<{
        listing_id: number;
        credit_balance_after: number;
      }>(`/listings/${listingId}/boost`, { method: "POST" });
      await refreshAuth();
      await loadMyListings();
      setNotice({
        type: "ok",
        text: `Đã đẩy tin #${data.listing_id} lên Top 7 ngày (-5 Credit). Số dư còn ${data.credit_balance_after} Credit.`,
      });
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof ApiClientError ? err.message : "Không thể đẩy tin.",
      });
    } finally {
      setBoostBusyId(null);
    }
  }

  async function handleCopyRef() {
    if (!user) return;
    const shareUrl = `${window.location.origin}/dang-ky?ref=${user.referral_code}`;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  async function handleLogout() {
    await logout();
    router.push("/");
    router.refresh();
  }

  if (!user || !profile) return null;

  const refShareLink =
    typeof window !== "undefined"
      ? `${window.location.origin}/dang-ky?ref=${user.referral_code}`
      : `/dang-ky?ref=${user.referral_code}`;

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-[14px] border border-[#E2E8F0] bg-white p-6 md:flex-row md:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F0F9FF] px-3 py-1 text-xs font-semibold text-[#0369A1]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {user.role === "ADMIN" ? "Quản trị viên hệ thống" : "Đã xác thực .edu.vn"}
            </span>
            {user.faculty_code ? (
              <span className="rounded-full bg-[#F1F5F9] px-2.5 py-1 font-mono text-xs font-semibold text-[#0F172A]">
                {user.faculty_code}
              </span>
            ) : null}
          </div>
          <h1 className="mt-2 text-2xl font-bold text-[#0F172A]">{user.full_name}</h1>
          <p className="mt-0.5 text-sm text-[#475569]">
            {user.email} {user.faculty_name ? `• ${user.faculty_name}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {user.role === "ADMIN" ? (
            <Link
              href="/admin/dashboard"
              className="inline-flex min-h-[44px] items-center rounded-[10px] bg-[#005A9C] px-4 text-sm font-semibold text-white hover:bg-[#004477]"
            >
              Mở Admin BI Dashboard
            </Link>
          ) : (
            <Link
              href="/don-hang"
              className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              Đơn hàng của tôi
            </Link>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[#FECACA] bg-[#FEE2E2] px-4 text-sm font-semibold text-[#B91C1C] hover:bg-[#FECACA]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Đăng xuất
          </button>
        </div>
      </section>

      {notice ? (
        <div
          role="status"
          className={`rounded-[12px] border p-4 text-sm font-medium ${
            notice.type === "ok"
              ? "border-[#BBF7D0] bg-[#DCFCE7] text-[#166534]"
              : "border-[#FECACA] bg-[#FEE2E2] text-[#B91C1C]"
          }`}
        >
          {notice.text}
        </div>
      ) : null}

      {user.role === "STUDENT" ? (
        <>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="rounded-[14px] border border-[#E2E8F0] bg-white p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                Số dư Ví Credit nội bộ
              </p>
              <p className="mt-2 text-3xl font-bold text-[#B45309] tabular-nums">
                {formatCredit(user.credit_balance)}
              </p>
              <p className="mt-2 text-xs text-[#475569]">
                Dùng để đổi giáo trình (<code className="font-mono">CREDIT_SWAP</code>) hoặc đẩy tin
                Paid Boost (5 Credit / 7 ngày).
              </p>
            </div>

            <div className="rounded-[14px] border border-[#E2E8F0] bg-white p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                Uy tín & Lượt đăng miễn phí
              </p>
              <div className="mt-2 flex items-baseline gap-4">
                <span className="text-3xl font-bold text-[#0F172A] tabular-nums">
                  {user.trust_score}/100
                </span>
                <span className="rounded-full bg-[#F0F9FF] px-3 py-1 text-xs font-semibold text-[#0369A1] tabular-nums">
                  {user.free_post_quota} lượt đăng còn lại
                </span>
              </div>
              <p className="mt-2 text-xs text-[#475569]">
                Vắng mặt khi hẹn gặp (NO_SHOW) bị trừ 15 điểm uy tín.
              </p>
            </div>

            <div className="rounded-[14px] border border-[#E2E8F0] bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                  Mời bạn Viral Loop (+1 Credit)
                </p>
                <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#005A9C] tabular-nums">
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {profile.referral_stats.verified_count}/{profile.referral_stats.max_reward_cap}
                </span>
              </div>
              <div className="mt-2.5 flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  aria-label="Liên kết giới thiệu bạn bè"
                  value={refShareLink}
                  className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] bg-[#F8FAFC] px-3 font-mono text-xs text-[#0F172A]"
                />
                <button
                  type="button"
                  onClick={handleCopyRef}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-[10px] bg-[#005A9C] px-3.5 text-xs font-semibold text-white hover:bg-[#004477]"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Đã chép" : "Chép"}
                </button>
              </div>
              <p className="mt-2 text-xs text-[#475569] tabular-nums">
                Mã của bạn: <strong className="font-mono">{user.referral_code}</strong> • Bị chặn trùng
                IP: {profile.referral_stats.rejected_fraud}
              </p>
            </div>
          </div>

          <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-[#0F172A]">
                  Tin đang rao bán của tôi (có thể Paid Boost)
                </h2>
                <p className="text-xs text-[#475569]">
                  Các tin đã có người đặt (RESERVED) hoặc đã bán (SOLD) hiển thị trong{" "}
                  <Link href="/don-hang?role=seller" className="font-semibold text-[#005A9C] underline">
                    Đơn bán của tôi
                  </Link>
                  .
                </p>
              </div>
              <Link
                href="/dang-tin"
                className="inline-flex min-h-[44px] items-center rounded-[10px] bg-[#005A9C] px-4 text-sm font-semibold text-white hover:bg-[#004477]"
              >
                + Đăng tin mới
              </Link>
            </div>

            {loadingListings ? (
              <div className="h-24 animate-pulse rounded-[12px] bg-[#F1F5F9]" />
            ) : myListings.length === 0 ? (
              <p className="rounded-[12px] bg-[#F8FAFC] p-5 text-sm text-[#475569]">
                Bạn chưa có tin đăng nào đang ở trạng thái mở bán (ACTIVE).
              </p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {myListings.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/tin-dang/${item.slug}`}
                        className="font-semibold text-[#0F172A] hover:text-[#005A9C]"
                      >
                        {item.title}
                      </Link>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#475569] tabular-nums">
                        <span className="font-mono font-semibold">{item.course_code}</span>
                        {item.price_vnd > 0 ? <span>{formatVnd(item.price_vnd)}</span> : null}
                        {item.price_credit > 0 ? (
                          <span className="font-semibold text-[#B45309]">
                            {formatCredit(item.price_credit)}
                          </span>
                        ) : null}
                        <span>• {item.spot_name}</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {item.is_boosted === 1 ? (
                        <CreditChip amount={5} label="Đang Boost" />
                      ) : (
                        <button
                          type="button"
                          disabled={boostBusyId === item.id || user.credit_balance < 5}
                          onClick={() => handleBoost(item.id)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[#F59E0B] bg-[#FEF3C7] px-3.5 text-xs font-semibold text-[#78350F] transition hover:bg-[#FDE68A] disabled:opacity-50"
                        >
                          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          {boostBusyId === item.id ? "Đang đẩy tin..." : "Đẩy tin (-5 Credit / 7 ngày)"}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-6">
            <h2 className="mb-4 text-lg font-semibold text-[#0F172A]">
              Sổ cái biến động Credit (Credit Ledger — Append-only)
            </h2>
            {profile.recent_ledger.length === 0 ? (
              <p className="text-sm text-[#475569]">Chưa có bút toán Credit nào.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] text-xs uppercase text-[#475569]">
                      <th className="py-2.5 pr-4">Thời gian</th>
                      <th className="py-2.5 pr-4">Loại giao dịch</th>
                      <th className="py-2.5 pr-4">Ghi chú</th>
                      <th className="py-2.5 pr-4 text-right">Biến động</th>
                      <th className="py-2.5 text-right">Số dư sau GD</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {profile.recent_ledger.map((row) => (
                      <tr key={row.id}>
                        <td className="py-3 pr-4 text-xs text-[#475569] tabular-nums">
                          {formatDateTimeVi(row.created_at)}
                        </td>
                        <td className="py-3 pr-4 font-medium text-[#0F172A]">
                          {LEDGER_TYPE_LABELS[row.entry_type] || row.entry_type}
                        </td>
                        <td className="py-3 pr-4 text-xs text-[#475569]">{row.note || "—"}</td>
                        <td
                          className={`py-3 pr-4 text-right font-bold tabular-nums ${
                            row.delta_credit > 0 ? "text-[#166534]" : "text-[#B91C1C]"
                          }`}
                        >
                          {row.delta_credit > 0 ? `+${row.delta_credit}` : row.delta_credit} Credit
                        </td>
                        <td className="py-3 text-right font-semibold text-[#0F172A] tabular-nums">
                          {row.balance_after} Credit
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
