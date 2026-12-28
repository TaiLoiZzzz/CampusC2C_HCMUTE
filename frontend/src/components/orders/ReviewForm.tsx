"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Star } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/apiClient";

interface ReviewFormProps {
  orderId: number;
}

export function ReviewForm({ orderId }: ReviewFormProps) {
  const storageKey = `campus_reviewed_${orderId}`;
  const [csat, setCsat] = useState(5);
  const [nps, setNps] = useState(10);
  const [comment, setComment] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined" && window.localStorage.getItem(storageKey) === "1") {
      setSubmitted(true);
    }
  }, [storageKey]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);
    try {
      await apiFetch("/reviews", {
        method: "POST",
        body: JSON.stringify({
          order_id: orderId,
          csat_score: csat,
          nps_score: nps,
          comment: comment.trim(),
        }),
      });
      if (typeof window !== "undefined") window.localStorage.setItem(storageKey, "1");
      setSubmitted(true);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        if (typeof window !== "undefined") window.localStorage.setItem(storageKey, "1");
        setSubmitted(true);
        return;
      }
      setErrorMsg(err instanceof ApiClientError ? err.message : "Gửi đánh giá thất bại.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="flex items-center gap-2.5 rounded-[14px] border border-[#BBF7D0] bg-[#DCFCE7] p-4 text-sm font-semibold text-[#166534]">
        <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
        Bạn đã hoàn tất đánh giá CSAT/NPS cho đơn hàng này. Cảm ơn đóng góp của bạn!
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-[14px] border border-[#E2E8F0] bg-white p-5">
      <h2 className="text-lg font-semibold text-[#0F172A]">Đánh giá trải nghiệm giao dịch (CSAT & NPS)</h2>

      {errorMsg ? (
        <p role="alert" className="rounded-[10px] bg-[#FEE2E2] p-3 text-xs font-medium text-[#B91C1C]">
          {errorMsg}
        </p>
      ) : null}

      <div>
        <span className="mb-2 block text-sm font-semibold text-[#0F172A]">
          Mức độ hài lòng (CSAT: {csat}/5 sao)
        </span>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5].map((score) => (
            <button
              key={score}
              type="button"
              onClick={() => setCsat(score)}
              className={`inline-flex min-h-[44px] items-center gap-1 rounded-[10px] border px-3.5 text-sm font-semibold tabular-nums transition ${
                csat === score
                  ? "border-[#F59E0B] bg-[#FEF3C7] text-[#78350F]"
                  : "border-[#CBD5E1] bg-white text-[#475569]"
              }`}
            >
              <Star className="h-4 w-4" aria-hidden="true" />
              {score}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="nps-score" className="mb-2 block text-sm font-semibold text-[#0F172A]">
          Mức độ sẵn sàng giới thiệu sàn cho bạn bè (NPS: {nps}/10)
        </label>
        <div className="flex flex-wrap gap-1.5">
          {Array.from({ length: 11 }, (_, i) => i).map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => setNps(val)}
              className={`min-h-[44px] min-w-[40px] rounded-[10px] border text-sm font-semibold tabular-nums transition ${
                nps === val
                  ? "border-[#005A9C] bg-[#005A9C] text-white"
                  : "border-[#CBD5E1] bg-white text-[#0F172A]"
              }`}
            >
              {val}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="review-comment" className="mb-1 block text-sm font-semibold text-[#0F172A]">
          Nhận xét thêm (tùy chọn)
        </label>
        <textarea
          id="review-comment"
          rows={2}
          maxLength={400}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Đúng giờ, sách đúng mô tả..."
          className="w-full rounded-[10px] border border-[#CBD5E1] p-3 text-sm text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex min-h-[44px] items-center rounded-[10px] bg-[#005A9C] px-5 text-sm font-semibold text-white transition hover:bg-[#004477] disabled:opacity-60"
      >
        {submitting ? "Đang gửi..." : "Gửi đánh giá CSAT/NPS"}
      </button>
    </form>
  );
}
