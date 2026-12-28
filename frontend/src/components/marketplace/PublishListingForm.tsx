"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Camera, CheckCircle2, ImageIcon, PlusCircle, ShieldAlert, Upload } from "lucide-react";
import { MeetupMapDynamic } from "@/components/maps/MeetupMapDynamic";
import { ZoneBadge } from "@/components/ui/StatusBadge";
import { apiFetch, ApiClientError } from "@/lib/apiClient";
import { CATEGORY_LABELS, SAMPLE_IMAGES } from "@/lib/constants";
import { resolveListingImage } from "@/lib/formatters";
import { validateListingImageUrl } from "@/lib/validators";
import { useAuth } from "@/providers/AuthProvider";
import type { CatalogFilters, ListingCardItem, ListingCategory } from "@/types";

async function fileToUploadDataUrl(file: File): Promise<string> {
  const readAsDataUrl = (blob: Blob) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Không đọc được tệp ảnh."));
      reader.readAsDataURL(blob);
    });

  if (file.size <= 2 * 1024 * 1024) {
    return readAsDataUrl(file);
  }

  const rawDataUrl = await readAsDataUrl(file);
  return new Promise<string>((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => {
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Trình duyệt không hỗ trợ nén ảnh."));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.86));
    };
    img.onerror = () => reject(new Error("Tệp ảnh không hợp lệ."));
    img.src = rawDataUrl;
  });
}

export function PublishListingForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, refreshAuth } = useAuth();

  const [filters, setFilters] = useState<CatalogFilters>({
    faculties: [],
    courses: [],
    meetup_spots: [],
  });
  const [courseId, setCourseId] = useState<number>(Number(searchParams.get("course_id")) || 1);
  const [spotId, setSpotId] = useState<number>(4);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<ListingCategory>("TEXTBOOK");
  const [conditionPercent, setConditionPercent] = useState<number>(90);
  const [tradeMode, setTradeMode] = useState<"VND" | "CREDIT" | "BOTH">("BOTH");
  const [priceVnd, setPriceVnd] = useState<number>(50000);
  const [priceCredit, setPriceCredit] = useState<number>(4);
  const [imageUrl, setImageUrl] = useState<string>(SAMPLE_IMAGES[0].url);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [showUrlFallback, setShowUrlFallback] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    apiFetch<CatalogFilters>("/catalog/filters")
      .then(({ data }) => {
        setFilters(data);
        const paramCourse = Number(searchParams.get("course_id"));
        if (paramCourse && data.courses.some((c) => c.id === paramCourse)) {
          setCourseId(paramCourse);
        } else if (data.courses[0]) {
          setCourseId(data.courses[0].id);
        }
        if (data.meetup_spots[0]) {
          const libSpot = data.meetup_spots.find((s) => s.code === "LIB_ZONE_A") || data.meetup_spots[0];
          setSpotId(libSpot.id);
        }
      })
      .catch(() => {});
  }, [searchParams]);

  const imgErr = validateListingImageUrl(imageUrl);
  const selectedSpot = filters.meetup_spots.find((s) => s.id === spotId);
  const quotaLeft = user?.free_post_quota ?? 0;

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setErrorMsg("Chỉ chấp nhận tệp ảnh thật (.jpg, .png hoặc .webp).");
      return;
    }

    setErrorMsg("");
    setUploadSuccess(false);
    setUploadingImg(true);
    try {
      const dataUrl = await fileToUploadDataUrl(file);
      const { data } = await apiFetch<{ image_url: string }>("/listings/upload-image", {
        method: "POST",
        body: JSON.stringify({ data_url: dataUrl }),
      });
      setImageUrl(data.image_url);
      setUploadSuccess(true);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Tải ảnh lên thất bại, vui lòng thử lại.");
    } finally {
      setUploadingImg(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");

    if (imgErr) {
      setErrorMsg(imgErr);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        course_id: courseId,
        preferred_spot_id: spotId,
        title: title.trim(),
        description: description.trim(),
        category,
        condition_percent: conditionPercent,
        trade_mode: tradeMode,
        price_vnd: tradeMode === "CREDIT" ? 0 : Number(priceVnd),
        price_credit: tradeMode === "VND" ? 0 : Number(priceCredit),
        image_url: imageUrl.trim() || null,
      };
      const { data } = await apiFetch<{ listing: ListingCardItem }>("/listings", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      await refreshAuth();
      router.push(`/tin-dang/${data.listing.slug}`);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Đăng tin thất bại.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col justify-between gap-3 rounded-[14px] border border-[#E2E8F0] bg-white p-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Đăng bán / Trao đổi Tài liệu</h1>
          <p className="mt-1 text-sm text-[#475569]">
            Mỗi tin đăng dành cho 1 cuốn sách hoặc bộ dụng cụ bạn đang có (trừ 1 lượt đăng miễn phí).
          </p>
        </div>
        <div className="shrink-0 rounded-[12px] border border-[#BAE6FD] bg-[#F0F9FF] px-4 py-2.5 text-right">
          <span className="block text-xs font-medium text-[#0369A1]">Lượt đăng còn lại</span>
          <span className="text-xl font-bold text-[#005A9C] tabular-nums">{quotaLeft} lượt</span>
        </div>
      </div>

      {quotaLeft <= 0 ? (
        <div className="rounded-[14px] border border-[#FECACA] bg-[#FEE2E2] p-5 text-sm text-[#B91C1C]">
          <strong>Bạn đã dùng hết lượt đăng tin miễn phí.</strong> Bạn vẫn có thể mua sách hoặc quản
          lý đơn bán hiện tại trong mục{" "}
          <Link href="/tai-khoan" className="font-semibold underline">
            Tài khoản
          </Link>
          .
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-[14px] border border-[#E2E8F0] bg-white p-6 lg:col-span-7">
          {errorMsg ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[10px] border border-[#FECACA] bg-[#FEE2E2] p-3 text-sm text-[#B91C1C]"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          <div>
            <label htmlFor="lst-course" className="mb-1 block text-sm font-semibold text-[#0F172A]">
              Mã học phần (30 môn chuẩn HCMUTE)
            </label>
            <select
              id="lst-course"
              value={courseId}
              onChange={(e) => setCourseId(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
            >
              <optgroup label="Học phần Đại cương">
                {filters.courses
                  .filter((c) => c.scope_type === "GENERAL")
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.course_code} — {c.course_name}
                    </option>
                  ))}
              </optgroup>
              <optgroup label="Học phần Chuyên ngành">
                {filters.courses
                  .filter((c) => c.scope_type === "MAJOR")
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.course_code} — {c.course_name}
                    </option>
                  ))}
              </optgroup>
            </select>
          </div>

          <div>
            <label htmlFor="lst-title" className="mb-1 block text-sm font-semibold text-[#0F172A]">
              Tiêu đề tài liệu / thiết bị
            </label>
            <input
              id="lst-title"
              type="text"
              required
              minLength={5}
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Giáo trình Thương mại điện tử HCMUTE (bản mới 95%)"
              className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] px-3.5 text-sm text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="lst-cat" className="mb-1 block text-sm font-semibold text-[#0F172A]">
                Loại sản phẩm
              </label>
              <select
                id="lst-cat"
                value={category}
                onChange={(e) => {
                  const nextCat = e.target.value as ListingCategory;
                  setCategory(nextCat);
                  if (SAMPLE_IMAGES.some((s) => s.url === imageUrl)) {
                    setImageUrl(resolveListingImage(null, nextCat));
                  }
                }}
                className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="lst-cond" className="mb-1 block text-sm font-semibold text-[#0F172A]">
                Độ mới thực tế ({conditionPercent}%)
              </label>
              <input
                id="lst-cond"
                type="range"
                min={10}
                max={100}
                value={conditionPercent}
                onChange={(e) => setConditionPercent(Number(e.target.value))}
                className="mt-3 w-full accent-[#005A9C]"
              />
            </div>
          </div>

          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold text-[#0F172A]">Hình thức giao dịch</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {[
                { value: "VND", label: "Chỉ VND" },
                { value: "CREDIT", label: "Chỉ Credit" },
                { value: "BOTH", label: "Cả VND & Credit" },
              ].map((opt) => (
                <label
                  key={opt.value}
                  className={`flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[10px] border px-3 text-sm font-semibold transition ${
                    tradeMode === opt.value
                      ? "border-[#005A9C] bg-[#F0F9FF] text-[#005A9C]"
                      : "border-[#CBD5E1] bg-white text-[#0F172A]"
                  }`}
                >
                  <input
                    type="radio"
                    name="trade_mode"
                    value={opt.value}
                    checked={tradeMode === opt.value}
                    onChange={() => setTradeMode(opt.value as "VND" | "CREDIT" | "BOTH")}
                    className="h-4 w-4 accent-[#005A9C]"
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {tradeMode !== "CREDIT" ? (
              <div>
                <label htmlFor="lst-vnd" className="mb-1 block text-sm font-semibold text-[#0F172A]">
                  Giá bán (VNĐ)
                </label>
                <input
                  id="lst-vnd"
                  type="number"
                  min={1000}
                  step={1000}
                  required
                  value={priceVnd}
                  onChange={(e) => setPriceVnd(Number(e.target.value))}
                  className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] px-3.5 text-sm text-[#0F172A] tabular-nums focus:border-[#005A9C] focus:outline-none"
                />
              </div>
            ) : null}

            {tradeMode !== "VND" ? (
              <div>
                <label htmlFor="lst-crd" className="mb-1 block text-sm font-semibold text-[#0F172A]">
                  Giá đổi (Credit)
                </label>
                <input
                  id="lst-crd"
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={priceCredit}
                  onChange={(e) => setPriceCredit(Number(e.target.value))}
                  className="min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] px-3.5 text-sm text-[#0F172A] tabular-nums focus:border-[#005A9C] focus:outline-none"
                />
              </div>
            ) : null}
          </div>

          <div>
            <label htmlFor="lst-desc" className="mb-1 block text-sm font-semibold text-[#0F172A]">
              Mô tả chi tiết
            </label>
            <textarea
              id="lst-desc"
              rows={3}
              maxLength={1500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ghi rõ tình trạng trang sách, ghi chú, phụ kiện đi kèm..."
              className="w-full rounded-[10px] border border-[#CBD5E1] p-3 text-sm text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-[14px] border border-[#E2E8F0] bg-white p-5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
                <Camera className="h-4 w-4 text-[#005A9C]" aria-hidden="true" />
                Ảnh thật sản phẩm
              </span>
              {uploadSuccess ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-semibold text-[#166534]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Đã tải ảnh lên
                </span>
              ) : null}
            </div>

            <div className="relative aspect-[4/3] overflow-hidden rounded-[12px] border border-[#E2E8F0] bg-[#F1F5F9]">
              <img
                src={resolveListingImage(imgErr ? null : imageUrl, category)}
                alt="Xem trước ảnh tin đăng"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="mt-3">
              <label
                htmlFor="lst-file-upload"
                className={`flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] border-2 border-dashed border-[#005A9C]/40 bg-[#F0F9FF] px-4 text-sm font-semibold text-[#005A9C] transition hover:border-[#005A9C] hover:bg-[#E0F2FE] ${
                  uploadingImg ? "pointer-events-none opacity-60" : ""
                }`}
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                {uploadingImg ? "Đang tải ảnh lên..." : "Tải ảnh chụp từ máy / điện thoại"}
              </label>
              <input
                id="lst-file-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploadingImg}
                onChange={handleFileUpload}
                className="sr-only"
              />
              <p className="mt-1.5 text-xs text-[#475569]">
                Hỗ trợ ảnh JPG, PNG hoặc WebP. Ảnh rõ bìa sách sẽ giúp bán nhanh hơn.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowUrlFallback((v) => !v)}
              className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#005A9C] hover:underline"
            >
              <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
              {showUrlFallback ? "Ẩn tùy chọn ảnh gợi ý & link ảnh" : "Hoặc chọn ảnh minh họa / nhập link ảnh"}
            </button>

            {showUrlFallback ? (
              <div className="mt-2.5 space-y-2.5 border-t border-[#E2E8F0] pt-3">
                <input
                  id="lst-img"
                  type="text"
                  aria-label="Đường dẫn ảnh sản phẩm"
                  value={imageUrl}
                  onChange={(e) => {
                    setUploadSuccess(false);
                    setImageUrl(e.target.value);
                  }}
                  placeholder="https://... hoặc /images/products/book-it.webp"
                  className="min-h-[40px] w-full rounded-[10px] border border-[#CBD5E1] px-3 text-xs text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
                />
                {imgErr ? <p className="text-xs font-medium text-[#B91C1C]">{imgErr}</p> : null}

                <div className="flex flex-wrap gap-1.5">
                  {SAMPLE_IMAGES.map((sample) => (
                    <button
                      key={sample.url}
                      type="button"
                      onClick={() => {
                        setUploadSuccess(false);
                        setImageUrl(sample.url);
                      }}
                      className="min-h-[34px] rounded-full border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-xs font-medium text-[#0F172A] hover:border-[#005A9C]"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : imgErr ? (
              <p className="mt-1.5 text-xs font-medium text-[#B91C1C]">{imgErr}</p>
            ) : null}
          </div>

          <div className="rounded-[14px] border border-[#E2E8F0] bg-white p-5">
            <label htmlFor="lst-spot" className="mb-1.5 block text-sm font-semibold text-[#0F172A]">
              Điểm hẹn O2O ưu tiên tại campus
            </label>
            <select
              id="lst-spot"
              value={spotId}
              onChange={(e) => setSpotId(Number(e.target.value))}
              className="mb-2 min-h-[44px] w-full rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] focus:border-[#005A9C] focus:outline-none"
            >
              {filters.meetup_spots.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            {selectedSpot ? <ZoneBadge zone={selectedSpot.zone_type} /> : null}
            <div className="mt-3">
              <MeetupMapDynamic
                spots={filters.meetup_spots}
                selectedSpotId={spotId}
                onSelectSpot={setSpotId}
                heightClass="h-[220px]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || quotaLeft <= 0 || Boolean(imgErr)}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#005A9C] px-5 text-sm font-semibold text-white transition hover:bg-[#004477] disabled:opacity-60"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            {submitting ? "Đang xuất bản tin..." : "Xuất bản tin ngay (-1 lượt miễn phí)"}
          </button>
        </div>
      </form>
    </div>
  );
}
