import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { closeDb, getDb } from "./db/connection.js";
import { startExpireCron } from "./jobs/expireVietQr.js";

// check 3 khoa bi mat truoc khi bat server tranh loi chay ngam
for (const key of ["JWT_SECRET", "WEBHOOK_HMAC_SECRET", "QR_HMAC_SECRET"]) {
  if (!process.env[key]) {
    console.error(`[FATAL] Thiếu biến môi trường ${key} trong file backend/.env!`);
    process.exit(1);
  }
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
if (!fs.existsSync(path.resolve(__dirname, "../assets/fonts/Roboto-Regular.ttf"))) {
  console.warn("[WARN] Chưa thấy backend/assets/fonts/Roboto-Regular.ttf — hãy copy font Roboto để tải Biên nhận PDF.");
}

const PORT = Number(process.env.PORT || 4000);
const db = getDb();
const cronTimer = startExpireCron(db);
const server = createApp().listen(PORT, () => console.log(`Campus C2C Express API running on http://localhost:${PORT}`));

const shutdown = () => {
  clearInterval(cronTimer);
  server.close(() => {
    closeDb();
    process.exit(0);
  });
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
