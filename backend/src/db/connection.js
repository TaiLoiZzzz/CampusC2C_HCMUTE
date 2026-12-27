// mo ket noi sqlite dung chung cho ca backend vs may file script
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import "dotenv/config";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, "../..");
const dbFile = path.resolve(backendRoot, process.env.DB_PATH || "./data/campus_c2c.db");

let dbInstance = null;

export function getDb() {
  if (dbInstance) return dbInstance; // xai lai conn cu cho do ton

  fs.mkdirSync(path.dirname(dbFile), { recursive: true });
  const db = new Database(dbFile);
  // phai bat may cai pragma nay luc mo db ko la mat fk voi hay bi loi lock sqlite
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");

  dbInstance = db;
  return dbInstance;
}

export function getDbFilePath() {
  return dbFile;
}

export function closeDb() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
