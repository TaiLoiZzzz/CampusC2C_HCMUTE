"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LogIn, ShieldAlert } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/apiClient";
import { getSafeReturnUrl } from "@/lib/safeRedirect";
import { useAuth } from "@/providers/AuthProvider";
import type { UserPublic } from "@/types";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshAuth } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [needsVerify, setNeedsVerify] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    setNeedsVerify(false);
    setSubmitting(true);

    try {
      const { data } = await apiFetch<{ user: UserPublic }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      });
      await refreshAuth();
      const returnUrl = getSafeReturnUrl(searchParams.get("returnUrl"));
      if (returnUrl) {
        router.push(returnUrl);
      } else if (data.user.role === "ADMIN") {
        router.push("/admin/dashboard");
      } else {
        router.push("/");
      }
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
        if (err.status === 403 && err.code === "EDU_NOT_VERIFIED") {
          setNeedsVerify(true);
        }
      } else {
        setErrorMsg("Không thể đăng nhập. Vui lòng thử lại.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-[14px] border border-[#E2E8F0] bg-white p-6 sm:p-8">
      <div className="mb-6 text-center">
        <img src="/images/logo_ngang.svg" alt="CampusC2C_UTE" className="mx-auto mb-3 h-8 w-auto" />
        <h1 className="text-xl font-bold text-[#0F172A]">Đăng nhập hệ thống</h1>
        <p className="mt-1 text-sm text-[#475569]">
          Sử dụng email sinh viên <code className="font-mono">.edu.vn</code> hoặc tài khoản Quản trị.
        </p>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="mb-4 rounded-[10px] border border-[#FECACA] bg-[#FEE2E2] p-3 text-sm text-[#B91C1C]"
        >
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
          {needsVerify ? (
            <Link
              href={`/dang-ky?email=${encodeURIComponent(email.trim().toLowerCase())}`}
              className="mt-2 inline-block font-semibold text-[#005A9C] underline"
            >
              Đến trang Đăng ký lại để nhận mã OTP mới →
            </Link>
          ) : null}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="mb-1 block text-sm font-semibold text-[#0F172A]">
            Email tài khoản
          </label>
          <input
            id="login-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="mssv@student.hcmute.edu.vn"
            className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] px-3.5 text-sm text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="login-password" className="mb-1 block text-sm font-semibold text-[#0F172A]">
            Mật khẩu
          </label>
          <input
            id="login-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Nhập mật khẩu"
            className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] px-3.5 text-sm text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#005A9C] px-4 text-sm font-semibold text-white transition hover:bg-[#004477] disabled:opacity-60"
        >
          <LogIn className="h-4 w-4" aria-hidden="true" />
          {submitting ? "Đang xác thực..." : "Đăng nhập"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-[#475569]">
        Chưa có tài khoản?{" "}
        <Link href="/dang-ky" className="font-semibold text-[#005A9C] hover:underline">
          Đăng ký .edu.vn (+5 Credit)
        </Link>
      </p>
    </div>
  );
}
