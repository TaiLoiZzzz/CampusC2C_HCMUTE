import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { OrdersListView } from "@/components/orders/OrdersListView";

export const metadata: Metadata = {
  title: "Đơn hàng của tôi",
  robots: { index: false, follow: false },
};

export default function OrdersPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <AuthGuard mode="student">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-[14px] bg-white" />}>
          <OrdersListView />
        </Suspense>
      </AuthGuard>
    </div>
  );
}
