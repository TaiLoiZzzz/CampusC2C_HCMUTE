import { Check } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { CANCEL_REASON_LABELS } from "@/lib/constants";
import type { OrderDetail } from "@/types";

const STEPS = [
  { key: "PENDING", label: "Đặt giữ chỗ" },
  { key: "CONFIRMED", label: "Người bán duyệt" },
  { key: "PAID_ESCROW", label: "Ký quỹ Escrow" },
  { key: "MEETUP_SCHEDULED", label: "Chờ giao QR" },
  { key: "COMPLETED", label: "Hoàn tất" },
] as const;

function resolveStepIndex(order: OrderDetail): number {
  if (order.status === "COMPLETED") return 4;
  if (order.status === "MEETUP_SCHEDULED") return 3;
  if (order.status === "PAID_ESCROW") return 2;
  if (order.status === "CONFIRMED") return 1;
  return 0;
}

export function OrderStepper({ order }: { order: OrderDetail }) {
  const activeIdx = resolveStepIndex(order);
  const isException = order.status === "DISPUTED" || order.status === "CANCELLED";

  return (
    <div className="rounded-[14px] border border-[#E2E8F0] bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-[#475569]">
          Tiến trình đơn hàng
        </h2>
        <StatusBadge status={order.status} cancelReason={order.cancel_reason} />
      </div>

      {isException ? (
        <div
          className={`rounded-[12px] border p-4 text-sm ${
            order.status === "DISPUTED"
              ? "border-[#DDD6FE] bg-[#EDE9FE] text-[#6D28D9]"
              : "border-[#FECACA] bg-[#FEE2E2] text-[#B91C1C]"
          }`}
        >
          <p className="font-semibold">
            {order.status === "DISPUTED"
              ? "Đơn hàng đang được tạm đóng băng ký quỹ để Quản trị viên phân xử (DISPUTED)."
              : "Đơn hàng đã bị hủy (CANCELLED)."}
          </p>
          {order.cancel_reason ? (
            <p className="mt-1 text-xs">
              Lý do: <strong>{CANCEL_REASON_LABELS[order.cancel_reason] || order.cancel_reason}</strong>
            </p>
          ) : null}
        </div>
      ) : (
        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          {STEPS.map((step, idx) => {
            const done = idx <= activeIdx;
            const current = idx === activeIdx;
            return (
              <li
                key={step.key}
                className={`flex items-center gap-2.5 rounded-[10px] border px-3 py-2.5 text-xs font-semibold ${
                  done
                    ? current
                      ? "border-[#005A9C] bg-[#F0F9FF] text-[#005A9C]"
                      : "border-[#BBF7D0] bg-[#DCFCE7] text-[#166534]"
                    : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]"
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs tabular-nums ${
                    done
                      ? current
                        ? "bg-[#005A9C] text-white"
                        : "bg-[#166534] text-white"
                      : "bg-[#E2E8F0] text-[#475569]"
                  }`}
                >
                  {done && !current ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : idx + 1}
                </span>
                <span>{step.label}</span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
