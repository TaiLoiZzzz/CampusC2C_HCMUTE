// chay script nay de tao 12 bang trong sqlite luc moi setup
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getDb, getDbFilePath, closeDb } from "../src/db/connection.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.resolve(__dirname, "../src/db/schema.sql");

const db = getDb();
db.exec(fs.readFileSync(schemaPath, "utf8")); // doc nguyen file sql nap vao db

// lay ten may bang vua tao (tru bang he thong cua sqlite) de in ra check
const tables = db
  .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
  .all()
  .map((r) => r.name);

console.log(`SQLite initialized: ${getDbFilePath()}`);
console.log(`PRAGMA journal_mode=${db.pragma("journal_mode", { simple: true })}, foreign_keys=${db.pragma("foreign_keys", { simple: true })}`);
console.log(`Tables (${tables.length}):`, tables.join(", "));
closeDb();
