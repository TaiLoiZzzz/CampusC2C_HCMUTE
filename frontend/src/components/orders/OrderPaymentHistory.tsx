import { StatusBadge } from "@/components/ui/StatusBadge";
import { CANCEL_REASON_LABELS } from "@/lib/constants";
import { formatDateTimeVi, formatVnd } from "@/lib/formatters";
import type { PaymentTransactionPublic } from "@/types";

function parseRefundReason(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const obj = JSON.parse(raw) as { refund_reason?: string };
    return obj.refund_reason || null;
  } catch {
    return null;
  }
}

export function OrderPaymentHistory({ transactions }: { transactions: PaymentTransactionPublic[] }) {
  if (transactions.length === 0) return null;

  return (
    <section className="rounded-[14px] border border-[#E2E8F0] bg-white p-5">
      <h2 className="mb-3 text-lg font-semibold text-[#0F172A]">
        Lịch sử thanh toán đơn hàng
      </h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[540px] text-left text-sm">
          <thead>
            <tr className="border-b border-[#E2E8F0] text-xs uppercase text-[#475569]">
              <th className="py-2.5 pr-4">Thời gian</th>
              <th className="py-2.5 pr-4">Kênh thanh toán</th>
              <th className="py-2.5 pr-4 text-right">Số tiền</th>
              <th className="py-2.5 pr-4">Xác thực</th>
              <th className="py-2.5">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {transactions.map((txn) => {
              const refReason = parseRefundReason(txn.raw_payload_json);
              return (
                <tr key={txn.id}>
                  <td className="py-3 pr-4 text-xs text-[#475569] tabular-nums">
                    {formatDateTimeVi(txn.created_at)}
                  </td>
                  <td className="py-3 pr-4 text-xs font-semibold text-[#0F172A]">
                    {txn.gateway === "VIETQR_SANDBOX" ? "Chuyển khoản VietQR" : "Ví Credit"}
                  </td>
                  <td className="py-3 pr-4 text-right font-semibold text-[#0F172A] tabular-nums">
                    {formatVnd(txn.amount_vnd)}
                  </td>
                  <td className="py-3 pr-4 text-xs font-medium">
                    {txn.signature_valid === 1 ? (
                      <span className="text-[#166534]">Hợp lệ</span>
                    ) : (
                      <span className="text-[#B91C1C]">Sai chữ ký</span>
                    )}
                  </td>
                  <td className="py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={txn.status} />
                      {refReason ? (
                        <span className="text-xs text-[#475569]">
                          ({CANCEL_REASON_LABELS[refReason] || refReason})
                        </span>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
