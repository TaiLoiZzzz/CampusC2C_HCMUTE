import path from "node:path";
import { fileURLToPath } from "node:url";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { latencyTrackerMiddleware } from "./middleware/latencyTracker.js";
import { apiReadLimiter, apiWriteLimiter } from "./middleware/rateLimit.js";
import apiRouter from "./routes/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// khoi tao express app voi day du lop bao ve (helmet, cors cookie, json 1mb, rate limit, do tre)
export function createApp() {
  const app = express();
  app.set("trust proxy", 1);

  // cho phep frontend nextjs khac origin doc anh/pdf ma ko bi chan cross-origin
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:3000", credentials: true }));
  app.use("/uploads", express.static(path.resolve(__dirname, "../uploads")));
  app.use("/api/listings/upload-image", express.json({ limit: "6mb" }));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use(latencyTrackerMiddleware);
  app.use("/api", apiReadLimiter, apiWriteLimiter, apiRouter);

  app.use("/api", notFoundHandler);
  app.use(errorHandler);
  return app;
}
