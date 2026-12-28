import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { OrderDetailView } from "@/components/orders/OrderDetailView";

export const metadata: Metadata = {
  title: "Chi tiết Đơn hàng O2O",
  robots: { index: false, follow: false },
};

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <AuthGuard mode="student">
        <OrderDetailView orderId={orderId} />
      </AuthGuard>
    </div>
  );
}
