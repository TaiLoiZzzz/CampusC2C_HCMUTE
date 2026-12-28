import { Suspense } from "react";
import type { Metadata } from "next";
import { RegisterOtpForm } from "@/components/auth/RegisterOtpForm";

export const metadata: Metadata = {
  title: "Đăng ký & Xác thực .edu.vn",
  robots: { index: false, follow: false },
};

export default function RegisterPage() {
  return (
    <div className="px-4 py-10 sm:px-6 lg:px-8">
      <Suspense fallback={<div className="mx-auto h-96 max-w-md animate-pulse rounded-[14px] bg-white" />}>
        <RegisterOtpForm />
      </Suspense>
    </div>
  );
}
