"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, KeyRound, Mail, ShieldAlert, Sparkles } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/apiClient";
import { captureAttributionFromUrl } from "@/lib/utmTracker";
import { isEduVnEmail } from "@/lib/validators";
import { useAuth } from "@/providers/AuthProvider";
import type { CatalogFilters, UserPublic } from "@/types";

interface RegisterResponse {
  user_id: number;
  email: string;
  is_verified: number;
  message: string;
  dev_otp_preview?: string;
}

export function RegisterOtpForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshAuth } = useAuth();

  const [step, setStep] = useState<"register" | "otp">("register");
  const [faculties, setFaculties] = useState<CatalogFilters["faculties"]>([]);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [facultyId, setFacultyId] = useState<number>(1);
  const [password, setPassword] = useState("");
  const [refCode, setRefCode] = useState((searchParams.get("ref") || "").toUpperCase());

  const [otpCode, setOtpCode] = useState("");
  const [devOtpPreview, setDevOtpPreview] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  useEffect(() => {
    const { refCode: storedRef } = captureAttributionFromUrl();
    if (!refCode && storedRef) {
      setRefCode(storedRef);
    }
  }, [refCode]);

  useEffect(() => {
    apiFetch<CatalogFilters>("/catalog/filters")
      .then(({ data }) => {
        setFaculties(data.faculties);
        if (data.faculties[0]) setFacultyId(data.faculties[0].id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (step !== "otp" || secondsLeft <= 0) return;
    const timer = window.setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [step, secondsLeft]);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");

    if (!isEduVnEmail(email)) {
      setErrorMsg("Sàn chỉ chấp nhận email sinh viên/giảng viên có đuôi .edu.vn.");
      return;
    }
    if (password.length < 6 || new TextEncoder().encode(password).length > 72) {
      setErrorMsg("Mật khẩu phải từ 6 ký tự và tối đa 72 bytes.");
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await apiFetch<RegisterResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
          full_name: fullName.trim(),
          faculty_id: Number(facultyId),
          ref_code: refCode.trim() || null,
        }),
      });
      setEmail(data.email);
      setDevOtpPreview(data.dev_otp_preview || null);
      setSecondsLeft(600);
      setInfoMsg(data.message);
      setStep("otp");
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Đăng ký thất bại.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");

    if (!/^\d{6}$/.test(otpCode.trim())) {
      setErrorMsg("Mã OTP phải gồm đúng 6 chữ số.");
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch<{ user: UserPublic }>("/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp_code: otpCode.trim(),
        }),
      });
      await refreshAuth();
      const returnUrl = searchParams.get("returnUrl");
      router.push(returnUrl && returnUrl.startsWith("/") ? returnUrl : "/tai-khoan");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Xác thực OTP thất bại.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div className="mx-auto max-w-md rounded-[14px] border border-[#E2E8F0] bg-white p-6 sm:p-8">
      <div className="mb-6 text-center">
        <img src="/images/logo_ngang.svg" alt="CampusC2C_UTE" className="mx-auto mb-3 h-8 w-auto" />
        <h1 className="text-xl font-bold text-[#0F172A]">
          {step === "register" ? "Đăng ký tài khoản sinh viên .edu.vn" : "Xác thực OTP Email .edu.vn"}
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          {step === "register"
            ? "Nhận ngay 5 Credit tân thủ và 3 lượt đăng tin miễn phí sau khi xác thực."
            : `Nhập mã OTP 6 chữ số đã gửi về ${email}.`}
        </p>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-[10px] border border-[#FECACA] bg-[#FEE2E2] p-3 text-sm text-[#B91C1C]"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {step === "register" ? (
        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="mb-1 block text-sm font-semibold text-[#0F172A]">
              Họ và tên sinh viên
            </label>
            <input
              id="reg-name"
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nguyễn Văn An"
              className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] px-3.5 text-sm text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1 block text-sm font-semibold text-[#0F172A]">
              Email trường (.edu.vn)
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="mssv@student.hcmute.edu.vn"
              className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] px-3.5 text-sm text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="reg-faculty" className="mb-1 block text-sm font-semibold text-[#0F172A]">
              Khoa trực thuộc
            </label>
            <select
              id="reg-faculty"
              value={facultyId}
              onChange={(e) => setFacultyId(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
            >
              {faculties.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.code} — {f.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="reg-password" className="mb-1 block text-sm font-semibold text-[#0F172A]">
              Mật khẩu
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Tối thiểu 6 ký tự"
              className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] px-3.5 text-sm text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="reg-ref" className="mb-1 block text-sm font-semibold text-[#0F172A]">
              Mã giới thiệu (không bắt buộc)
            </label>
            <input
              id="reg-ref"
              type="text"
              maxLength={24}
              value={refCode}
              onChange={(e) => setRefCode(e.target.value.toUpperCase())}
              placeholder="VD: UTEFIT02"
              className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] px-3.5 font-mono text-sm uppercase text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#005A9C] px-4 text-sm font-semibold text-white transition hover:bg-[#004477] disabled:opacity-60"
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            {submitting ? "Đang gửi mã OTP..." : "Đăng ký & Gửi mã OTP"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          {infoMsg ? (
            <div className="flex items-start gap-2 rounded-[10px] border border-[#BAE6FD] bg-[#F0F9FF] p-3 text-sm text-[#0369A1]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{infoMsg}</span>
            </div>
          ) : null}

          {devOtpPreview ? (
            <div className="flex items-center justify-between gap-2 rounded-[10px] border border-[#FDE68A] bg-[#FEF3C7] p-3 text-xs text-[#78350F]">
              <span>
                SMTP Sandbox OTP: <strong className="font-mono text-sm">{devOtpPreview}</strong>
              </span>
              <button
                type="button"
                onClick={() => setOtpCode(devOtpPreview)}
                className="min-h-[36px] rounded-lg bg-[#78350F] px-2.5 font-semibold text-white"
              >
                Điền mã
              </button>
            </div>
          ) : null}

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="otp-code" className="text-sm font-semibold text-[#0F172A]">
                Mã xác thực 6 số
              </label>
              <span className="font-mono text-xs font-semibold text-[#B45309] tabular-nums">
                Còn {mm}:{ss}
              </span>
            </div>
            <input
              id="otp-code"
              type="text"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              required
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
              placeholder="123456"
              className="min-h-[48px] w-full rounded-[10px] border border-[#CBD5E1] text-center font-mono text-2xl font-bold tracking-[0.35em] text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#005A9C] px-4 text-sm font-semibold text-white transition hover:bg-[#004477] disabled:opacity-60"
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            {submitting ? "Đang xác thực..." : "Xác thực OTP & Nhận 5 Credit"}
          </button>

          <button
            type="button"
            onClick={() => {
              setStep("register");
              setOtpCode("");
              setErrorMsg("");
            }}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[10px] border border-[#CBD5E1] bg-white text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            <Sparkles className="h-4 w-4 text-[#005A9C]" aria-hidden="true" />
            Quay lại gửi lại mã OTP mới
          </button>
        </form>
      )}

      <p className="mt-6 text-center text-sm text-[#475569]">
        Đã có tài khoản?{" "}
        <Link href="/dang-nhap" className="font-semibold text-[#005A9C] hover:underline">
          Đăng nhập ngay
        </Link>
      </p>
    </div>
  );
}
