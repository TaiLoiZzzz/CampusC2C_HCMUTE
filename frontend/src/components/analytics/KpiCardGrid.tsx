import { formatCredit, formatVnd } from "@/lib/formatters";
import type { AnalyticsOverview } from "@/types";

export function KpiCardGrid({ kpi }: { kpi: AnalyticsOverview }) {
  const cards = [
    {
      group: "1. Doanh thu & Kinh tế",
      label: "Doanh thu thuần VND",
      value: formatVnd(kpi.net_revenue_vnd),
      sub: `AOV: ${formatVnd(kpi.aov_vnd)} • Credit: ${formatCredit(kpi.credit_volume)}`,
      accent: "text-[#0F172A]",
    },
    {
      group: "2. Chuyển đổi & Giữ chân",
      label: "Tỷ lệ chuyển đổi phễu",
      value: `${kpi.conversion_rate}%`,
      sub: `Mua lặp lại (Repeat): ${kpi.repeat_purchase_rate}%`,
      accent: "text-[#005A9C]",
    },
    {
      group: "3. Tăng trưởng Viral",
      label: "Hệ số lan tỏa K-Factor",
      value: kpi.k_factor.toFixed(2),
      sub: "Đo từ tỷ lệ mời & xác thực .edu.vn",
      accent: "text-[#B45309]",
    },
    {
      group: "4. Thanh toán & Rời bỏ",
      label: "Thanh toán VietQR OK",
      value: `${kpi.payment_success_rate}%`,
      sub: `Rời bỏ checkout: ${kpi.abandonment_rate}%`,
      accent: "text-[#0F766E]",
    },
    {
      group: "5. Vận hành O2O & API",
      label: "Gặp mặt thành công",
      value: `${kpi.meetup_success_rate}%`,
      sub: `Chu kỳ ${kpi.order_cycle_hours}h • p95: ${kpi.p95_latency_ms}ms (${kpi.error_rate}% lỗi)`,
      accent: "text-[#166534]",
    },
    {
      group: "6. Hài lòng & Tranh chấp",
      label: "CSAT & Chỉ số NPS",
      value: `${kpi.csat_avg}/5`,
      sub: `NPS: ${kpi.nps_score} (thang -100..100) • Tranh chấp: ${kpi.dispute_rate}%`,
      accent: "text-[#6D28D9]",
    },
  ];

  return (
    <section aria-label="6 nhóm chỉ số KPI">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <div key={c.group} className="rounded-[14px] border border-[#E2E8F0] bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#475569]">{c.group}</p>
            <p className="mt-1 text-xs font-medium text-[#475569]">{c.label}</p>
            <p className={`mt-2 text-3xl font-bold tracking-tight tabular-nums ${c.accent}`}>
              {c.value}
            </p>
            <p className="mt-2 text-xs text-[#475569] tabular-nums">{c.sub}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
