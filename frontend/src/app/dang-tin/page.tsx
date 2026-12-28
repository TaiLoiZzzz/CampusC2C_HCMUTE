import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { PublishListingForm } from "@/components/marketplace/PublishListingForm";

export const metadata: Metadata = {
  title: "Đăng tin bán tài liệu",
  robots: { index: false, follow: false },
};

export default function PublishListingPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <AuthGuard mode="student">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-[14px] bg-white" />}>
          <PublishListingForm />
        </Suspense>
      </AuthGuard>
    </div>
  );
}
