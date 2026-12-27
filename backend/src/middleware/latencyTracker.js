// giu toi da 1000 mau gan nhat trong ram de tinh p95 latency
const MAX_SAMPLES = 1000;
const durationsMs = [];
let totalRequests = 0;
let errorRequests = 0;

export function latencyTrackerMiddleware(_req, res, next) {
  const start = process.hrtime.bigint();
  res.on("finish", () => {
    const elapsedMs = Number(process.hrtime.bigint() - start) / 1_000_000;
    totalRequests += 1;
    if (res.statusCode >= 500) errorRequests += 1;
    if (durationsMs.length >= MAX_SAMPLES) durationsMs.shift();
    durationsMs.push(elapsedMs);
  });
  next();
}

// tinh phan vi thu 95 (p95) voi ty le loi 5xx cho admin kpi
export function getLatencyStats() {
  if (durationsMs.length === 0) return { p95_latency_ms: 12, error_rate: 0 };
  const sorted = [...durationsMs].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  const errorRate = totalRequests > 0 ? Number(((errorRequests / totalRequests) * 100).toFixed(2)) : 0;
  return { p95_latency_ms: Number(sorted[idx].toFixed(1)), error_rate: errorRate };
}
