export function formatVnd(amount: number | null | undefined): string {
  const n = Number(amount || 0);
  return `${n.toLocaleString("vi-VN")} đ`;
}

export function formatCredit(amount: number | null | undefined): string {
  const n = Number(amount || 0);
  return `${n.toLocaleString("vi-VN")} Credit`;
}

export function formatDateTimeVi(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatCountdownMmSs(targetIso: string | null | undefined, nowMs: number): { label: string; expired: boolean } {
  if (!targetIso) return { label: "00:00", expired: true };
  const diff = new Date(targetIso).getTime() - nowMs;
  if (Number.isNaN(diff) || diff <= 0) return { label: "00:00", expired: true };
  const totalSec = Math.floor(diff / 1000);
  const mins = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const secs = String(totalSec % 60).padStart(2, "0");
  return { label: `${mins}:${secs}`, expired: false };
}

export function calcHaversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api").replace(/\/api\/?$/, "");

export function resolveListingImage(url: string | null | undefined, category?: string): string {
  if (url && url.trim()) {
    const clean = url.trim();
    if (clean.startsWith("/uploads/")) return `${API_ORIGIN}${clean}`;
    return clean;
  }
  if (category === "EQUIPMENT") return "/images/products/gear-calculator.webp";
  if (category === "NOTES") return "/images/products/notes-pack.webp";
  return "/images/products/book-it.webp";
}
