# Bước 4: Thiết kế Chi tiết Hợp đồng API Contract (`/api/*`) & Kiến trúc Bảo mật Server

Tài liệu Bước 4 khóa toàn bộ **Hợp đồng Giao tiếp API**, **Cấu trúc Payload JSON Request/Response**, **Chuỗi Phòng thủ Bảo mật 6 Lớp (OWASP Top 10:2025)**, **Quy tắc Transaction SQLite WAL** và **Bộ Kịch bản Kiểm thử Thực chiến** cho Monorepo **Next.js (App Router SSR) + Node.js/Express.js + SQLite (`better-sqlite3`, WAL)**.

Liên kết đồng bộ 100% với:
- Bước 1 — Danh mục chủ & hằng số: [buoc1_master_data_hcmute.md](file:///E:/TMDTT/design/buoc1_master_data_hcmute.md)
- Bước 2 — CSDL 12 bảng & Seed 20 tuần: [buoc2_thiet_ke_csdl_va_seed.md](file:///E:/TMDTT/design/buoc2_thiet_ke_csdl_va_seed.md) & [hinh_3.6_ERD.png](file:///E:/TMDTT/hinh_anh_thiet_ke/hinh_3.6_ERD.png)
- Bước 3 — Luồng nghiệp vụ & State Machine: [buoc3_luong_nghiep_vu_va_state_machine.md](file:///E:/TMDTT/design/buoc3_luong_nghiep_vu_va_state_machine.md)

---

## 1. Cấu hình Hạ tầng, Biến Môi trường (`.env`) & Chuẩn Giao tiếp

### 1.1. Kiến trúc Chạy & Biến môi trường Bắt buộc (`backend/.env.example`)
- **Frontend Next.js (SSR + UI):** `http://localhost:3000`
- **Backend Express API:** `http://localhost:4000` (prefix chung `/api`)
- **Tệp CSDL SQLite (WAL):** `./data/campus_c2c.db`

```env
PORT=4000
NODE_ENV=development
FRONTEND_URL=http://localhost:3000
DB_PATH=./data/campus_c2c.db

# Bắt buộc tách 3 secret độc lập trên Server (Frontend KHÔNG bao giờ thấy)
JWT_SECRET=thay_bang_chuoi_ngau_nhien_64_ky_tu_jwt
WEBHOOK_HMAC_SECRET=thay_bang_chuoi_ngau_nhien_64_ky_tu_webhook
QR_HMAC_SECRET=thay_bang_chuoi_ngau_nhien_64_ky_tu_handover_qr

# Dịch vụ OTP Email (.edu.vn)
SMTP_MODE=sandbox_preview   # 'smtp' nếu dùng Gmail/SMTP thật; 'sandbox_preview' in link/OTP ra console & response dev
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
```

### 1.2. Chuẩn Định dạng JSON Thống nhất (Response Envelope)
Mọi endpoint trừ `GET /api/orders/:id/receipt.pdf` đều trả về JSON theo 1 chuẩn duy nhất để `SV2` (Frontend) xử lý lỗi đồng bộ:

- **Thành công (`200 OK`, `201 Created`):**
  ```json
  {
    "ok": true,
    "data": { ... },
    "meta": { "page": 1, "limit": 20, "total": 100 }
  }
  ```
- **Thất bại (`400`, `401`, `403`, `404`, `409`, `429`, `500`):** *(tuyệt đối KHÔNG rò rỉ stack trace SQLite ra client khi chạy non-debug)*
  ```json
  {
    "ok": false,
    "error": {
      "code": "STOCK_RACE_CONFLICT",
      "message": "Rất tiếc, tài liệu này vừa được một sinh viên khác đặt giữ trước bạn vài giây.",
      "details": { "alternative_listings": [ ... ] }
    }
  }
  ```

---

## 2. Kiến trúc Bảo mật 6 Lớp & Ma trận Phòng thủ (`Bảng 4.1` cho Báo cáo)

### 2.1. Pipeline Kiểm soát Request trên Express Server

```
Client Request (Next.js / Browser / Webhook / Postman)
  │
  ├─► [Lớp 1] Security Headers & CORS (`helmet`, `cors`, body limit 1MB)
  ├─► [Lớp 2] Rate Limiting (`express-rate-limit` riêng cho Auth/OTP/Referral vs API chung)
  ├─► [Lớp 3] Auth & RBAC (`httpOnly` Cookie JWT -> `requireAuth` -> `requireVerifiedStudent` / `requireAdmin`)
  ├─► [Lớp 4] Input Validation & Anti-XSS (`zod` + `sanitize-html` + chặn `.pdf/.zip/.rar`)
  ├─► [Lớp 5] Server-Side Truth, IDOR Guard & Atomic DB (`BEGIN IMMEDIATE`, check `buyer_id/seller_id`)
  └─► [Lớp 6] Audit Trail Logger (`logAudit()` ghi ngay vào bảng `audit_logs`)
```

### 2.2. Quy tắc Chi tiết từng Lớp Bảo mật
1. **HTTP Hardening & Cookie JWT:**
   - Cookie tên `campus_c2c_token`, cờ **`httpOnly: true`**, **`sameSite: 'lax'`**, `path: '/'`, `maxAge: 7 ngày`, thêm `secure: true` khi `NODE_ENV === 'production'`.
   - `express.json({ limit: '1mb' })` chặn payload phình to gây DoS.
2. **Rate Limiting phân tầng (`express-rate-limit`):**
   - `/api/auth/register`, `/api/auth/verify-otp`, `/api/auth/login`, `/api/referrals/track`: tối đa **`10 request / 15 phút / IP`** (chống brute-force OTP/mật khẩu và spam click link giới thiệu).
   - Các API `/api/*` còn lại: tối đa **`600 lượt đọc`** và **`120 lượt ghi / phút / IP`**; tải ảnh tối đa **`20 lần / 15 phút / tài khoản`**.
   - Nếu vượt ngưỡng, trả `HTTP 429 Too Many Requests` (`code: 'RATE_LIMITED'`).
3. **Middleware Phân quyền 3 Actor (RBAC):**
   - `optionalAuth`: Đọc JWT nếu có (dùng cho `POST /api/events` gắn `user_id` nếu đã đăng nhập, `NULL` nếu là `Guest`).
   - `requireAuth`: Bắt buộc có JWT hợp lệ (`401 UNAUTHORIZED` nếu thiếu/hết hạn).
   - `requireVerifiedStudent`: Kế thừa `requireAuth`, kiểm tra từ DB `user.is_verified === 1` và `email.endsWith('.edu.vn')` (`403 EDU_NOT_VERIFIED` nếu chưa xác thực OTP).
   - `requireAdmin`: Kế thừa `requireAuth`, kiểm tra `user.role === 'ADMIN'` (`403 ADMIN_ONLY` nếu là sinh viên thường gọi vào `/api/admin/*` hoặc `/api/analytics/*`).
4. **Input Validation, Anti-XSS & Chặn Tài liệu lậu:**
   - Mọi `body`/`query`/`params` phải qua schema `zod`.
   - Chuỗi văn bản tự do (`title`, `description`, `comment`, `reason_note`) đi qua `sanitizeHtml(str, { allowedTags: [], allowedAttributes: {} })` để bóc sạch mọi thẻ `<script>`, `onerror=`, `<iframe>`.
   - Tin đăng (`POST /api/listings`) kiểm tra `image_url` (nếu có) chỉ nhận đường dẫn ảnh hợp lệ (`.jpg`, `.jpeg`, `.png`, `.webp`) hoặc đường dẫn `/uploads/images/*` an toàn; **chặn cứng `.pdf`, `.zip`, `.rar`, `.docx`** để phòng ngừa phát tán giáo trình lậu.
5. **Server-Side Truth & Chống IDOR:**
   - Frontend chỉ gửi ID (`listing_id`, `meetup_spot_id`, `payment_method`), **không tin giá tiền hay `seller_id` từ Client**. Nếu Client cố tình gửi trường `client_price` / `amount_vnd` khác với DB tại bước Checkout -> chặn ngay `403` và ghi `PRICE_TAMPER_ATTEMPT`.
   - Mọi endpoint đơn hàng & PDF (`GET /api/orders/:id`, `GET /api/orders/:id/receipt.pdf`, `PATCH confirm`, `POST handover-verify`, `POST dispute`) đều kiểm tra quyền sở hữu dựa trên `req.user.id`. Sai quyền ghi `IDOR_ATTEMPT` vào `audit_logs` và trả `403`.
6. **Danh mục Mã Hành động Chuẩn trong `audit_logs` (`severity`):**
   - `INVALID_EDU_DOMAIN` (`MEDIUM`) — Đăng ký bằng `@gmail.com` / domain ngoài `.edu.vn`.
   - `LOGIN_FAILED` (`LOW` / tăng `MEDIUM` nếu lặp) — Đăng nhập sai mật khẩu.
   - `REFERRAL_FRAUD` (`MEDIUM`) — Tự mời chính mình hoặc trùng IP với người mời.
   - `PRICE_TAMPER_ATTEMPT` (`CRITICAL`) — Cố tình sửa giá checkout hoặc sửa số tiền callback.
   - `PAYMENT_CALLBACK_INVALID` (`HIGH`) — Webhook sai chữ ký `HMAC-SHA256`.
   - `IDOR_ATTEMPT` (`HIGH`) — User B cố đọc/tải biên nhận PDF hoặc thao tác đơn của User A.
   - `RACE_CONDITION_BLOCKED` (`LOW`) — 2 người bấm đặt giữ cùng 1 sách `quantity = 1` ở cùng thời điểm.
   - `LISTING_HIDDEN` (`MEDIUM`) — Admin bấm nút **`Ẩn / Gỡ tin`** vi phạm.
   - `DISPUTE_RESOLVED` (`MEDIUM`) & `NOSHOW_PENALIZED` (`MEDIUM`) — Phân xử tranh chấp và phạt `-15 trust_score`.

### 2.3. Ma trận OWASP Top 10:2025 & Pháp lý VN 2023–2026 (`Bảng 4.1`)

| Nhóm OWASP / Luật VN | Rủi ro trên Campus C2C | Giải pháp Cài đặt Thực tế trên Server | Tác động & Dữ liệu kiểm chứng |
| :--- | :--- | :--- | :--- |
| **A01: Broken Access Control** | Sinh viên xem đơn/biên nhận PDF người khác (**IDOR**); Sinh viên thường mở Admin BI Dashboard | Check `buyer_id`/`seller_id` từ JWT `req.user.id`; tách middleware `requireAdmin` | Trả `403 Forbidden` + ghi `IDOR_ATTEMPT` |
| **A03: Injection (SQLi & XSS)** | Chèn SQL vào thanh tìm kiếm môn học; chèn `<script>` Stored XSS vào mô tả/review | 100% SQL dùng Prepared Statements của `better-sqlite3` (`?`); `sanitize-html` strip tags + `helmet` CSP | Không ghép chuỗi SQL; `<script>` bị loại bỏ hoàn toàn |
| **A04: Insecure Design** | Sửa `price = 0` khi đặt đơn; 2 người mua trùng 1 sách `quantity = 1`; cày nick ảo lấy Credit | Server lấy giá từ `listings`; `BEGIN IMMEDIATE` + `WHERE status='ACTIVE'`; trần `10` referral khác IP & tách `free_post_quota` khỏi `credit_balance` | Trả `403` (`PRICE_TAMPER_ATTEMPT`), `409` (`RACE_CONDITION_BLOCKED`), `REJECTED_FRAUD` |
| **A07: Authentication Failures** | Dùng `@gmail.com` vào sàn; dò mật khẩu/OTP | Regex `.edu.vn` + SQLite `CHECK(email LIKE '%.edu.vn')`; `bcryptjs` (cost `10`); `express-rate-limit` `10 req/15p`; `httpOnly` JWT | Trả `400` (`INVALID_EDU_DOMAIN`), `401` (`LOGIN_FAILED`), `429` |
| **A08: Data Integrity Failures** | Giả mạo Webhook báo trả tiền thành công; gửi trùng callback; tự chế QR bàn giao | Xác thực `HMAC-SHA256` (`crypto.timingSafeEqual`); `UNIQUE(idempotency_key)`; ký HMAC lên `handover_qr_token` | Sai HMAC trả `403` (`PAYMENT_CALLBACK_INVALID`); trùng key trả `200` idempotent |
| **Luật `91/2025/QH15` (PII) & SHTT** | Lộ email cá nhân sinh viên công khai; đăng PDF sách lậu | DTO công khai loại bỏ `users.email`; chặn `.pdf`/`.zip` khi đăng tin + nút Admin `Ẩn / Gỡ tin` | Email chỉ thấy bởi chính chủ/Admin; tin vi phạm chuyển `HIDDEN` |

---

## 3. Đặc tả Đầy đủ 30 Endpoint API & Ví dụ JSON (`Nhóm A – E`)

### 3.1. Nhóm A: Xác thực `.edu.vn`, OTP & Viral Loop (`/api/auth/*`, `/api/referrals/*`)

#### A1. `POST /api/auth/register` *(Public — Rate Limit `10 req/15p`)*
- **Request Body:**
  ```json
  {
    "email": "23110256@student.hcmute.edu.vn",
    "password": "MatKhauManh@2026",
    "full_name": "Nguyễn Văn An",
    "faculty_id": 1,
    "ref_code": "UTEFIT88"
  }
  ```
- **Logic Server:**
  1. Kiểm tra `email` khớp `/^[a-zA-Z0-9._%+-]+@([a-zA-Z0-9-]+\.)*hcmute\.edu\.vn$/i` *(hoặc tổng quát `\.edu\.vn$` theo cấu hình trường)*. **Nếu sai:** ghi `audit_logs` (`INVALID_EDU_DOMAIN`, `severity: 'MEDIUM'`, IP) $\rightarrow$ trả **`400`**:
     ```json
     { "ok": false, "error": { "code": "INVALID_EDU_DOMAIN", "message": "Chỉ chấp nhận email sinh viên/giảng viên đuôi .edu.vn." } }
     ```
  2. Kiểm tra `email` đã tồn tại chưa (`409 EMAIL_EXISTS`).
  3. Băm `password` bằng `bcryptjs.hash(password, 10)`. Sinh mã OTP 6 số ngẫu nhiên (`crypto.randomInt(100000, 999999)`), băm SHA-256 lưu vào `otp_code_hash`, `otp_expires_at = +10 phút`, sinh `referral_code` duy nhất 8 ký tự.
  4. Insert `users` với `is_verified = 0`, `free_post_quota = 3`, **`credit_balance = 0`** *(chỉ cấp `5 Credit` sau khi xác thực OTP thành công để giữ chuẩn kế toán `credit_balance == SUM(credit_ledger.delta_credit)`)*.
  5. Nếu có `ref_code`: tìm `referrer` từ `users`:
     - Nếu `referrer.id === newUser.id` hoặc **cùng `req.ip` với một lượt `EDU_VERIFIED` trước đó của `ref_code`**: insert `referrals` với **`status = 'REJECTED_FRAUD'`** và ghi `audit_logs` (`REFERRAL_FRAUD`, `severity: 'MEDIUM'`).
     - Ngược lại: cập nhật/insert `referrals` trạng thái **`'REGISTERED'`** gắn `referred_user_id = newUser.id`.
  6. Gửi email OTP qua `nodemailer` (ở môi trường dev `SMTP_MODE=sandbox_preview`, trả thêm `dev_otp_preview` trong response để test thuận tiện).
- **Response `201 Created`:**
  ```json
  {
    "ok": true,
    "data": {
      "user_id": 41,
      "email": "23110256@student.hcmute.edu.vn",
      "is_verified": 0,
      "message": "Đã gửi mã OTP 6 số về email .edu.vn (hiệu lực 10 phút)."
    }
  }
  ```

#### A2. `POST /api/auth/verify-otp` *(Public — Rate Limit `10 req/15p`)*
- **Request Body:** `{ "email": "23110256@student.hcmute.edu.vn", "otp_code": "482910" }`
- **Logic Server (`BEGIN IMMEDIATE`):**
  1. Tìm user theo `email`, kiểm tra `otp_expires_at > now` và `sha256(otp_code) === otp_code_hash` (sai -> trả `400 INVALID_OR_EXPIRED_OTP`).
  2. Nếu `is_verified === 0`:
     - Set `is_verified = 1`, `otp_code_hash = NULL`, **`credit_balance = 5`**.
     - Insert `credit_ledger`: `(user_id, order_id=NULL, entry_type='SIGNUP_BONUS', delta_credit=+5, balance_after=5, note='Thưởng tân thủ xác thực .edu.vn')`.
  3. Kiểm tra bảng `referrals` xem user này có dòng `status = 'REGISTERED'` không:
     - Đếm `SELECT COUNT(*) FROM referrals WHERE referrer_id = ? AND status = 'EDU_VERIFIED'`.
     - Nếu `count < 10` và `referral.ip_address` chưa từng xuất hiện ở các dòng `EDU_VERIFIED` của `referrer_id`:
       - Cập nhật `referrals`: `status = 'EDU_VERIFIED'`, `verified_at = now`.
       - Cộng `+1 Credit` cho `referrer_id`: đọc `referrer.credit_balance`, cập nhật `credit_balance = credit_balance + 1`, và insert `credit_ledger`: **`('REFERRAL_BONUS', +1, new_balance)`**.
     - Nếu đã đạt trần `>= 10` lượt: vẫn kích hoạt tài khoản mới bình thường, không cộng thêm quá 10 lượt cho người mời (hoặc đánh dấu nếu spam IP).
  4. Ký JWT đặt vào cookie `campus_c2c_token` và trả `200 OK`.

#### A3. `POST /api/auth/login` *(Public — Rate Limit `10 req/15p`)*
- **Request Body:** `{ "email": "23110256@student.hcmute.edu.vn", "password": "..." }`
- **Logic:** Sai email/mật khẩu $\rightarrow$ ghi `audit_logs` (`LOGIN_FAILED`, `severity: 'LOW'`) $\rightarrow$ trả **`401 INVALID_CREDENTIALS`**. Đúng $\rightarrow$ cấp `httpOnly` cookie JWT, trả **`200 OK`** cùng thông tin user (không gồm `password_hash`, `otp_code_hash`).

#### A4. `POST /api/auth/logout` *(Auth)*
- Xóa cookie `campus_c2c_token` $\rightarrow$ trả `200 OK`.

#### A5. `GET /api/auth/me` *(Auth)*
- **Response `200 OK`:**
  ```json
  {
    "ok": true,
    "data": {
      "user": {
        "id": 41,
        "email": "23110256@student.hcmute.edu.vn",
        "full_name": "Nguyễn Văn An",
        "faculty_id": 1,
        "faculty_code": "FIT",
        "role": "STUDENT",
        "is_verified": 1,
        "free_post_quota": 3,
        "credit_balance": 5,
        "trust_score": 100,
        "referral_code": "UTEFIT88"
      },
      "referral_stats": { "verified_count": 2, "max_reward_cap": 10, "rejected_fraud": 0 },
      "recent_ledger": [ ... ]
    }
  }
  ```

#### A6. `POST /api/referrals/track` *(Public — Rate Limit `10 req/15p`)*
- **Request Body:** `{ "referral_code": "UTEFIT88" }`
- **Logic:** Tìm `referrer` theo `referral_code`. Ghi 1 dòng `'CLICKED'` vào `referrals` kèm `req.ip`. Trả `201 Created`.

---

### 3.2. Nhóm B: Danh mục Chuẩn, SEO SSR & Quản lý Tin đăng (`/api/catalog/*`, `/api/listings/*`)

#### B1. `GET /api/catalog/filters` *(Public)*
- Trả toàn bộ **5 Khoa (`faculties`)**, **30 Mã học phần (`courses`)** và **7 Điểm hẹn (`meetup_spots` với `is_active = 1`)** để dựng bộ lọc, trang SEO và bản đồ Leaflet.

#### B2. `GET /api/listings` *(Public)*
- **Query Params:** `?faculty=FIT&course=ECOM430984&category=TEXTBOOK&trade_mode=BOTH&spot_id=4&q=thuong+mai&page=1&limit=12`
- **Logic:**
  1. Gọi `expireOverdueVietQrOrders()` (lazy sweep các đơn `VND_QR` ở trạng thái `PENDING` quá `15 phút` để mở lại tin ngay khi có người duyệt catalog).
  2. Chỉ lọc `listings.status = 'ACTIVE'` và `quantity = 1`.
  3. Mặc định `ORDER BY CASE WHEN l.is_boosted = 1 AND (l.boost_expires_at IS NULL OR l.boost_expires_at > now) THEN 1 ELSE 0 END DESC, l.created_at DESC`.
  4. **Ẩn PII:** Tuyệt đối **KHÔNG** select/trả `users.email`, `password_hash`, `otp_*`.
- **Response `200 OK`:**
  ```json
  {
    "ok": true,
    "data": [
      {
        "id": 15,
        "slug": "giao-trinh-thuong-mai-dien-tu-ecom430984-15",
        "title": "Giáo trình Thương mại điện tử HCMUTE (bản mới)",
        "category": "TEXTBOOK",
        "condition_percent": 92,
        "trade_mode": "BOTH",
        "price_vnd": 45000,
        "price_credit": 9,
        "quantity": 1,
        "status": "ACTIVE",
        "is_boosted": 1,
        "image_url": "/images/books/ecom.webp",
        "course": { "id": 11, "course_code": "ECOM430984", "course_name": "Thương mại điện tử", "slug": "ecom430984-thuong-mai-dien-tu", "scope_type": "MAJOR" },
        "preferred_spot": { "id": 4, "code": "LIB_ZONE_A", "name": "Thư viện Khu A", "zone_type": "CAMPUS_SAFE", "lat": 10.852629, "lng": 106.772162 },
        "seller": { "id": 5, "full_name": "Trần Minh Khoa", "faculty_code": "FIT", "trust_score": 98, "is_verified": 1 }
      }
    ],
    "meta": { "page": 1, "limit": 12, "total": 34 }
  }
  ```

#### B3. `GET /api/listings/:slug` *(Public — phục vụ Next.js SSR & JSON-LD)*
- Trả chi tiết tin đăng + toàn bộ `description` đã sanitize + danh sách Review gần đây của người bán + `aggregate_rating` (`avg_csat`, `review_count` cho JSON-LD Schema `AggregateRating`) + **`alternative_listings`** (tối đa 3 tin `ACTIVE` khác cùng `course_id`, dùng cả khi hiển thị gợi ý sau lỗi `409 Conflict`).

#### B4. `GET /api/courses/:slug` *(Public — phục vụ SEO `/mon-hoc/[slug]`)*
- Trả thông tin chi tiết học phần (`course_code`, `course_name`, `credits`, `scope_type`, `faculty_name`) + danh sách tin đăng `ACTIVE` thuộc môn này.

#### B5. `POST /api/listings` *(Verified Student)*
- **Request Body:**
  ```json
  {
    "course_id": 11,
    "preferred_spot_id": 4,
    "title": "Giáo trình Thương mại điện tử 2025",
    "description": "Sách sạch không ghi chú, tặng kèm slide ôn thi.",
    "category": "TEXTBOOK",
    "condition_percent": 90,
    "trade_mode": "BOTH",
    "price_vnd": 45000,
    "price_credit": 9,
    "image_url": "/images/sample-textbook.png"
  }
  ```
- **Validation nghiêm ngặt:**
  - Nếu `image_url` có phần mở rộng `.pdf`, `.zip`, `.rar`, `.docx`, `.exe` $\rightarrow$ trả **`400 INVALID_FILE_TYPE`** (`"Sàn chỉ giao dịch giáo trình/thiết bị vật lý và tài liệu ghi chú giấy, không cho phép đính kèm tệp PDF/nén"`).
  - Ràng buộc giá theo `trade_mode`: `VND` phải có `price_vnd > 0`; `CREDIT` phải có `price_credit > 0`; `BOTH` phải có cả hai `> 0`; `BARTER` đặt cả hai `= 0`.
  - Chạy `sanitizeHtml` trên `title` và `description`.
- **Transaction `BEGIN IMMEDIATE`:**
  - Kiểm tra `free_post_quota >= 1` (`0` -> rollback, trả `403 QUOTA_EXHAUSTED`).
  - `UPDATE users SET free_post_quota = free_post_quota - 1 WHERE id = ? AND free_post_quota >= 1`.
  - Insert `listings` với `quantity = 1`, `status = 'ACTIVE'`, `slug` tự sinh có hậu tố `-id`. Trả **`201 Created`**.

#### B6. `POST /api/listings/:id/boost` *(Verified Student + Owner `seller_id`)*
- **Logic `BEGIN IMMEDIATE`:**
  1. Kiểm tra tin tồn tại, `seller_id === req.user.id` (sai trả `403 IDOR_ATTEMPT`), `status === 'ACTIVE'`, và chưa đang boost.
  2. Kiểm tra `user.credit_balance >= 5` (thiếu trả `400 INSUFFICIENT_CREDIT`).
  3. Trừ **`5 Credit`** (`newBalance = credit_balance - 5`), insert `credit_ledger`: `('BOOST_SPEND', -5, newBalance, 'Đẩy tin Paid Boost 7 ngày')`.
  4. Cập nhật `listings`: `is_boosted = 1`, `boost_expires_at = datetime('+7 days')`.
- **Response `200 OK`:** `{ "ok": true, "data": { "listing_id": 15, "is_boosted": 1, "boost_expires_at": "...", "credit_balance_after": 0 } }`.

---

### 3.3. Nhóm C: Đơn hàng O2O, Khóa Nguyên tử `quantity = 1`, Thanh toán Sandbox & Hoàn tiền (`/api/orders/*`, `/api/payments/*`)

#### C1. `GET /api/orders` *(Verified Student)*
- **Query:** `?role=buyer|seller|all&status=PENDING|MEETUP_SCHEDULED|COMPLETED|DISPUTED|CANCELLED`
- Chạy `expireOverdueVietQrOrders()` trước, sau đó chỉ trả các đơn có `buyer_id = req.user.id OR seller_id = req.user.id`.

#### C2. `GET /api/orders/:id` *(Owner: `buyer_id`, `seller_id` hoặc `ADMIN`)*
- Nếu `req.user.id !== order.buyer_id && req.user.id !== order.seller_id && req.user.role !== 'ADMIN'` $\rightarrow$ ghi `audit_logs` (**`IDOR_ATTEMPT`**, `severity: 'HIGH'`) và trả **`403 FORBIDDEN`**.
- Trả chi tiết đơn hàng + thông tin đối tác *(ẩn email nếu muốn tối thiểu hóa PII, hoặc chỉ hiển thị tên + Khoa + `trust_score`)* + `expires_at` + payload mã QR VietQR *(nếu `VND_QR` còn `PENDING`/`CONFIRMED`)* + `handover_qr_token` *(nếu `MEETUP_SCHEDULED`)* + danh sách `payment_transactions` (hiển thị rõ `REFUNDED` khi đã hoàn tiền).

#### C3. `POST /api/orders` *(Verified Student)*
- **Request Body:**
  ```json
  {
    "listing_id": 15,
    "meetup_spot_id": 4,
    "scheduled_meetup_at": "2026-12-28T07:30:00Z",
    "payment_method": "VND_QR",
    "session_id": "sess_abc123",
    "utm_source": "viral_loop",
    "utm_medium": "referral",
    "utm_campaign": "khai_giang_hk1"
  }
  ```
- **5 Bước Kiểm tra + Transaction `BEGIN IMMEDIATE`:**
  1. Đọc `listing` từ SQLite; kiểm tra `listing.seller_id !== req.user.id` (`400 SELF_PURCHASE_BLOCKED`), `seller.is_verified === 1`, kiểm tra `meetup_spots.is_active === 1`, kiểm tra `scheduled_meetup_at` hợp lệ trong tương lai (`> now`).
  2. Kiểm tra `payment_method` khớp `listing.trade_mode`:
     - `trade_mode === 'VND'` $\rightarrow$ chỉ nhận `VND_QR` hoặc `VND_CASH_MEETUP`.
     - `trade_mode === 'CREDIT'` $\rightarrow$ chỉ nhận `CREDIT_SWAP`.
     - `trade_mode === 'BOTH'` $\rightarrow$ nhận `VND_QR`, `VND_CASH_MEETUP`, `CREDIT_SWAP`.
     - `trade_mode === 'BARTER'` $\rightarrow$ chỉ nhận `BARTER_1_1`.
  3. **Chống sửa giá từ Client (`Server-Side Truth`):** Server tự xác định `amount_vnd = listing.price_vnd` (nếu `VND_QR`/`VND_CASH_MEETUP`, ngược lại `0`) và `amount_credit = listing.price_credit` (nếu `CREDIT_SWAP`, ngược lại `0`). Nếu Client cố ý truyền `client_price` / `amount_vnd` / `amount_credit` trong body mà **khác** giá trị Server vừa tính $\rightarrow$ ghi `audit_logs` (**`PRICE_TAMPER_ATTEMPT`**, `severity: 'CRITICAL'`, `target_type: 'listing'`, `target_id: listing_id`) và trả ngay **`403 PRICE_TAMPERING_DETECTED`**.
  4. **Khóa nguyên tử `quantity = 1` trong `BEGIN IMMEDIATE`:**
     - Chạy: `UPDATE listings SET status = 'RESERVED', updated_at = now WHERE id = ? AND status = 'ACTIVE'`.
     - **Nếu `result.changes === 0`:** `ROLLBACK`, ghi `audit_logs` (**`RACE_CONDITION_BLOCKED`**, `severity: 'LOW'`), lấy 3 tin `alternative_listings` cùng `course_id` và trả **`409 STOCK_RACE_CONFLICT`**.
  5. **Khởi tạo dòng tiền theo `payment_method` trong cùng Transaction:**
     - Nếu `CREDIT_SWAP`: Kiểm tra `buyer.credit_balance >= amount_credit` (thiếu $\rightarrow$ `ROLLBACK` trả `400 INSUFFICIENT_CREDIT`). Trừ `credit_balance`, insert `credit_ledger` (**`ESCROW_LOCK`**, `-amount_credit`), đặt `orders.status = 'PAID_ESCROW'`, `paid_at = now`.
     - Nếu `VND_QR`: Đặt `orders.status = 'PENDING'`, `expires_at = +15 phút`; insert dòng đầu tiên vào `payment_transactions` (`gateway = 'VIETQR_SANDBOX'`, `idempotency_key = 'init_' + order_code`, `amount_vnd`, `signature_valid = 1`, `status = 'INITIATED'`). Trả thêm `vietqr_sandbox: { bank_bin, account_no, amount_vnd, content: order_code, expires_at }` để UI vẽ QR & đồng hồ đếm ngược 15 phút.
     - Nếu `VND_CASH_MEETUP` hoặc `BARTER_1_1`: Đặt `orders.status = 'PENDING'`, `expires_at = NULL`.
  6. **`COMMIT`** và trả **`201 Created`**.

#### C4. `PATCH /api/orders/:id/confirm` *(Owner `seller_id`)*
- **Logic `BEGIN IMMEDIATE`:**
  1. Kiểm tra `order.seller_id === req.user.id` (sai $\rightarrow$ ghi `IDOR_ATTEMPT`, trả `403`).
  2. Ghi `confirmed_at = now`:
     - Nếu `order.status === 'PENDING'` và `order.payment_method === 'VND_QR'` *(chưa trả tiền)*: đổi `status = 'CONFIRMED'` (giữ nguyên `expires_at` 15 phút để người mua quét VietQR).
     - Nếu `order.status === 'PAID_ESCROW'` (`VND_QR` đã trả trước hoặc `CREDIT_SWAP`) **HOẶC** `order.payment_method IN ('VND_CASH_MEETUP', 'BARTER_1_1')`: ký tạo **`handover_qr_token`** bằng `QR_HMAC_SECRET` và chuyển thẳng sang **`MEETUP_SCHEDULED`**.
- **Response `200 OK`:** Trả `status` mới và `handover_qr_token` (nếu đã sang `MEETUP_SCHEDULED`).

#### C5. `POST /api/payments/sandbox/simulate` *(Owner `buyer_id` — giả lập đối tác VietQR khi Demo Localhost)*
- **Request Body:** `{ "order_code": "ORD-2026-0042" }`
- **Logic:** Kiểm tra `order.buyer_id === req.user.id` và `payment_method === 'VND_QR'`. Server tự sinh `gateway_txn_id`, `idempotency_key = "sbx_" + order_code`, tính `signature = signHmac(canonical, WEBHOOK_HMAC_SECRET)` rồi chuyển thẳng qua hàm `processPaymentWebhook(...)` dùng chung với `C6` để bảo đảm Demo và thực tế đi qua đúng một đường code duy nhất!

#### C6. `POST /api/payments/webhook` *(HMAC-Verified Endpoint)*
- **Request Body:**
  ```json
  {
    "order_code": "ORD-2026-0042",
    "gateway_txn_id": "VQR99887766",
    "amount_vnd": 45000,
    "idempotency_key": "sbx_ORD-2026-0042",
    "signature": "a94f8c..."
  }
  ```
- **5 Lớp Xử lý Đúng theo `Hình 4.2`:**
  1. **Verify `HMAC-SHA256` (`crypto.timingSafeEqual`):**
     - **Nếu sai chữ ký:** Ghi `audit_logs` (**`PAYMENT_CALLBACK_INVALID`**, `severity: 'HIGH'`), đồng thời nếu `order` tồn tại và `idempotency_key` chưa từng xuất hiện, có thể ghi `payment_transactions` (`signature_valid = 0`, `status = 'FAILED'`) $\rightarrow$ trả **`403 INVALID_HMAC_SIGNATURE`**.
  2. **Kiểm tra `idempotency_key`:** Nếu `SELECT id FROM payment_transactions WHERE idempotency_key = ? AND status IN ('SUCCESS', 'REFUNDED')` đã có dòng $\rightarrow$ trả **`200 OK`** (`{ idempotent: true, message: "Giao dịch đã được xử lý trước đó." }`), không sửa đơn hay cộng/cập nhật lại.
  3. **Kiểm tra hạn giữ chỗ 15 phút & Trạng thái:** Kiểm tra `order.status IN ('PENDING', 'CONFIRMED')` và `order.expires_at > now` (nếu đã quá 15p `EXPIRED_PAYMENT`, trả `409 ORDER_EXPIRED_15M` để hoàn tiền Sandbox).
  4. **Đối chiếu số tiền (`Server-Side Truth`):** Nếu `Number(amount_vnd) !== order.amount_vnd` $\rightarrow$ ghi `audit_logs` (**`PRICE_TAMPER_ATTEMPT`**, `severity: 'CRITICAL'`), cập nhật `payment_transactions` (`signature_valid = 1`, `status = 'FAILED'`) $\rightarrow$ trả **`403 AMOUNT_MISMATCH`**.
  5. **Ghi nhận `SUCCESS` nguyên tử (`BEGIN IMMEDIATE`):**
     - Cập nhật dòng `INITIATED` của đơn (hoặc insert nếu chưa có) trong `payment_transactions`: `idempotency_key`, `gateway_txn_id`, `signature_valid = 1`, `status = 'SUCCESS'`, `raw_payload_json = JSON.stringify(body)`.
     - Nếu `order.status === 'CONFIRMED'` (người bán đã duyệt lịch): ký tạo **`handover_qr_token`** và chuyển thẳng sang **`MEETUP_SCHEDULED`**, ghi `paid_at = now`.
     - Nếu `order.status === 'PENDING'` (người mua trả trước khi người bán duyệt): chuyển sang **`PAID_ESCROW`**, ghi `paid_at = now` (chờ người bán bấm Confirm lịch để phát QR).

#### C7. `GET /api/orders/:id/receipt.pdf` *(Owner `buyer`/`seller` hoặc `ADMIN`)*
- **Chống IDOR:** Kiểm tra quyền sở hữu trước tiên; sai người ghi **`IDOR_ATTEMPT`** & trả `403`.
- Chỉ cho tải khi `order.handover_qr_token` đã được tạo (`MEETUP_SCHEDULED` hoặc `COMPLETED`).
- Dùng `pdfkit` + font Unicode (`Roboto`) + `qrcode` xuất file `.pdf` khổ A5 (`Content-Type: application/pdf`, `Content-Disposition: inline; filename="bien-nhan-${order_code}.pdf"`) theo đúng mẫu 5 vùng đã thống nhất.

#### C8. `POST /api/orders/:id/handover-verify` *(Owner `buyer_id`)*
- **Request Body:** `{ "qr_token": "eyJvcmRlcl9jb2RlIjoiT1JELTIwMjYtMDA0MiIsLi4ufQ.8f4a9c..." }`
- **Logic `BEGIN IMMEDIATE`:**
  1. Kiểm tra `order.buyer_id === req.user.id` (sai $\rightarrow$ `IDOR_ATTEMPT`, `403`).
  2. Kiểm tra `order.status === 'MEETUP_SCHEDULED'` (`400 INVALID_ORDER_STATE`).
  3. Giải mã + gọi `verifyHmac` bằng `QR_HMAC_SECRET` và so sánh `qr_token === order.handover_qr_token`, kiểm tra `exp > now`. Sai $\rightarrow$ ghi `audit_logs` (`INVALID_HANDOVER_QR`, `severity: 'HIGH'`), trả `403`.
  4. Cập nhật `orders`: `status = 'COMPLETED'`, `completed_at = now`.
  5. Cập nhật `listings`: `status = 'SOLD'`, `updated_at = now`. *(Bảo vệ thêm bởi Partial Unique Index `idx_unique_completed_order_per_listing` ở SQLite!)*.
  6. Nếu `order.payment_method === 'CREDIT_SWAP'`: cộng `order.amount_credit` vào `users.credit_balance` của `seller_id` và insert `credit_ledger` (**`RELEASE`**, `+amount_credit`).
- **Response `200 OK`:** Trả `{ status: "COMPLETED", can_review: true }`.

#### C9. `POST /api/orders/:id/cancel-noshow` *(Participant `buyer`/`seller` hoặc `ADMIN`)*
- **Request Body:** `{ "offender_role": "BUYER" | "SELLER", "note": "Chờ quá 30 phút tại Thư viện A không liên lạc được" }`
- **Logic `BEGIN IMMEDIATE`:**
  1. Kiểm tra người gọi thuộc đơn hàng hoặc là `ADMIN`, và `order.status IN ('CONFIRMED', 'PAID_ESCROW', 'MEETUP_SCHEDULED')`.
  2. Chuyển `orders`: `status = 'CANCELLED'`, `cancel_reason = 'NO_SHOW'`.
  3. Trừ **`-15 trust_score`** vào user vi phạm (`MAX(0, trust_score - 15)`), ghi `audit_logs` (`NOSHOW_PENALIZED`).
  4. Mở lại tin đăng: `UPDATE listings SET status = 'ACTIVE' WHERE id = order.listing_id` *(nếu chưa bị `HIDDEN`)*.
  5. **Hoàn tiền / Credit nếu đã ký quỹ:**
     - Nếu `payment_method === 'VND_QR'` và `payment_transactions` đang `'SUCCESS'`: cập nhật `status = 'REFUNDED'`, bổ sung `refund_reason: 'NO_SHOW'` vào `raw_payload_json`.
     - Nếu `payment_method === 'CREDIT_SWAP'`: hoàn `+order.amount_credit` vào ví `buyer_id` và ghi **`REFUND`** vào `credit_ledger`.

#### C10. `POST /api/orders/:id/dispute` *(Owner `buyer_id`)*
- **Request Body:** `{ "reason_note": "Sách thực tế bị rách bìa và thiếu 20 trang cuối." }`
- **Logic:** Kiểm tra `order.buyer_id === req.user.id` và `order.status === 'MEETUP_SCHEDULED'`. Cập nhật `orders`: `status = 'DISPUTED'`, `cancel_reason = 'CONDITION_MISMATCH'`. Toàn bộ tiền `VND_QR` (`SUCCESS`) hoặc `CREDIT_SWAP` (`ESCROW_LOCK`) giữ nguyên đóng băng chờ Admin phân xử ở `E3`.

#### C11. `POST /api/orders/:id/cancel` *(Participant `buyer`/`seller`)*
- **Request Body:** không có.
- **Logic `BEGIN IMMEDIATE`:**
  1. Kiểm tra người gọi thuộc đơn hàng và `order.status IN ('PENDING', 'CONFIRMED', 'PAID_ESCROW', 'MEETUP_SCHEDULED')`.
  2. Đơn `MEETUP_SCHEDULED` chỉ được hủy trước giờ hẹn ít nhất 30 phút, muộn hơn trả `400 CANCEL_TOO_LATE` (dùng `C9` hoặc `C10`).
  3. Chuyển `orders`: `status = 'CANCELLED'`, `cancel_reason = 'USER_CANCEL'`, ghi `audit_logs` (`ORDER_CANCELLED`). Không trừ `trust_score`.
  4. Hoàn tiền `VND_QR` hoặc `CREDIT_SWAP` như `C9`, mở lại tin đăng về `ACTIVE`.

---

### 3.4. Nhóm D: Đánh giá Hậu mãi & Tracking Sự kiện UTM (`/api/reviews`, `/api/events`)

#### D1. `POST /api/reviews` *(Participant — `order.status === 'COMPLETED'`)*
- **Request Body:** `{ "order_id": 42, "csat_score": 5, "nps_score": 9, "comment": "Giao đúng giờ tại Thư viện A, sách rất mới!" }`
- **Logic:** Kiểm tra user tham gia đơn `42`, đơn đã `COMPLETED`, chưa đánh giá trước đó (`UNIQUE(order_id, reviewer_id)`), sanitize `comment`, insert `reviews` (tự suy ra `reviewee_id` là bên còn lại).

#### D2. `POST /api/events` *(Public — Optional Auth)*
- **Request Body:** `{ "session_id": "sess_abc123", "event_type": "product_view", "listing_id": 15, "course_id": 11, "utm_source": "organic_seo", "utm_medium": "organic", "utm_campaign": "khai_giang_hk1", "device_type": "mobile" }`
- **Logic:** Validate 5 bước phễu (`page_view`, `product_view`, `initiate_trade`, `begin_checkout`, `purchase`) & `device_type`, tự đính `user_id` nếu cookie hợp lệ, lưu `events`. Trả `201`.

---

### 3.5. Nhóm E: Quản trị Admin & Dashboard Analytics BI (`/api/admin/*`, `/api/analytics/*`)

#### E1. `GET /api/admin/moderation` *(Admin Only)*
- Trả 2 danh sách phục vụ trang Admin Moderation (`Hình 4.6`):
  - `disputed_orders`: các đơn `status = 'DISPUTED'` kèm tên sách, điểm hẹn, `payment_method`, `amount_vnd`/`amount_credit`, `buyer`/`seller` `trust_score`.
  - `listings_for_review`: danh sách tin `ACTIVE` / `HIDDEN` mới nhất để Admin kiểm tra và bấm nút **`Ẩn / Gỡ tin`**.

#### E2. `PATCH /api/admin/listings/:id/hide` *(Admin Only)*
- **Request Body:** `{ "reason": "Nghi vấn đăng bán file tài liệu vi phạm / sai quy định" }`
- **Logic `BEGIN IMMEDIATE`:**
  1. `UPDATE listings SET status = 'HIDDEN', updated_at = now WHERE id = ?`.
  2. Tìm các đơn của tin này đang ở `PENDING`, `CONFIRMED`, `PAID_ESCROW`, `MEETUP_SCHEDULED`: chuyển tất cả sang **`CANCELLED`** với **`cancel_reason = 'ADMIN_HIDDEN'`**.
  3. Với từng đơn bị hủy ở bước 2: nếu đã trả `VND_QR` (`SUCCESS`) -> đánh dấu `payment_transactions.status = 'REFUNDED'`; nếu là `CREDIT_SWAP` -> hoàn `+amount_credit` qua bút toán **`REFUND`** trong `credit_ledger`.
  4. Ghi `audit_logs` (**`LISTING_HIDDEN`**, `severity: 'MEDIUM'`, `actor_id: req.user.id`, `target_type: 'listing'`, `target_id: id`).

#### E3. `PATCH /api/admin/orders/:id/resolve` *(Admin Only)*
- **Request Body:** `{ "decision": "COMPLETE_TO_SELLER" | "REFUND_TO_BUYER", "note": "Đã kiểm tra chứng từ, sách thiếu trang -> hoàn tiền cho người mua" }`
- **Logic `BEGIN IMMEDIATE`:** Chỉ chạy với đơn đang `status = 'DISPUTED'`:
  - Nếu `'REFUND_TO_BUYER'`: set `orders.status = 'CANCELLED'`, giữ `cancel_reason = 'CONDITION_MISMATCH'`, hoàn `REFUNDED` (`VND_QR`) hoặc `REFUND` (`CREDIT_SWAP`), mở lại tin `ACTIVE` *(hoặc `HIDDEN` nếu vi phạm nặng)*.
  - Nếu `'COMPLETE_TO_SELLER'`: set `orders.status = 'COMPLETED'`, `completed_at = now`, `listings.status = 'SOLD'`, `RELEASE` Credit nếu `CREDIT_SWAP`.
  - Ghi `audit_logs` (**`DISPUTE_RESOLVED`**).

#### E4. `GET /api/analytics/overview` *(Admin Only)*
- **Query bộ lọc toàn cục:** `?weekFrom=1&weekTo=20&facultyId=&category=&paymentMethod=&utmSource=`
- **Công thức tính Chính xác trên SQLite (khớp [TMDT_Chuong3.pdf](file:///E:/TMDTT/docs/TMDT_Chuong3.pdf) trang 26–31):**
  - `net_revenue_vnd`: `SUM(amount_vnd)` của đơn `COMPLETED` trả bằng `VND_QR` hoặc `VND_CASH_MEETUP`.
  - `credit_volume`: `SUM(amount_credit)` của đơn `COMPLETED` dùng `CREDIT_SWAP` *(tách biệt tuyệt đối khỏi VND)*.
  - `aov_vnd`: `net_revenue_vnd / COUNT(đơn VND COMPLETED)`.
  - `conversion_rate`: `(Số session có event 'purchase' / Tổng distinct session_id có 'page_view') × 100`.
  - `repeat_purchase_rate`: `(Số buyer có >= 2 đơn COMPLETED / Tổng số buyer có >= 1 đơn COMPLETED) × 100`.
  - `k_factor`: `(Tổng số người được mời REGISTER / Tổng số người dùng) × (Số người được mời EDU_VERIFIED / Tổng số lời mời CLICKED)`.
  - `abandonment_rate`: `(1 - Số session 'purchase' / Số session 'begin_checkout') × 100`.
  - `payment_success_rate`: `(COUNT(payment_transactions WHERE signature_valid = 1 AND status IN ('SUCCESS', 'REFUNDED')) / NULLIF(COUNT(payment_transactions WHERE signature_valid = 1), 0)) × 100` *(ghi chú: đơn đã trả tiền rồi mới hủy/hoàn sau vẫn tính cổng thanh toán đã thu thành công lúc đó)*.
  - `order_cycle_hours`: Trung bình `(julianday(completed_at) - julianday(created_at)) * 24` trên đơn `COMPLETED`.
  - `meetup_success_rate`: `(Đơn COMPLETED / (Đơn COMPLETED + Đơn NO_SHOW)) × 100`.
  - `p95_latency_ms` & `error_rate`: Tính từ middleware đo độ trễ ring-buffer trên Express (`OFFSET floor(count * 0.95)` — **đúng phân vị thứ 95, không dùng trung bình**).
  - `csat_avg` (`AVG(csat_score)` hoặc `% >= 4`), `nps_score` (`(% đánh giá 9–10 - % đánh giá 0–6)` trên thang **`-100` đến `+100`**, không ghi `%`), `dispute_rate` (`(Số đơn DISPUTED hoặc xử hoàn mismatch / Tổng đơn) × 100`).

#### E5. `GET /api/analytics/charts` *(Admin Only — Cùng bộ lọc động)*
- **Response `200 OK` nuôi đủ 5 biểu đồ ECharts + Leaflet:**
  ```json
  {
    "ok": true,
    "data": {
      "heatmap_20w": {
        "weeks": ["W01", "W02", "...", "W20"],
        "courses": ["MATH132401", "ECOM430984", "..."],
        "values": [[0, 1, 24], [1, 1, 31]]
      },
      "network_graph_faculties": {
        "nodes": [{ "id": "1", "name": "FIT - CNTT", "total_orders": 140 }],
        "links": [{ "source": "1", "target": "4", "weight": 38, "scope": "GENERAL" }]
      },
      "meetup_spots_stats": [
        { "id": 4, "code": "LIB_ZONE_A", "name": "Thư viện Khu A", "lat": 10.852629, "lng": 106.772162, "zone_type": "CAMPUS_SAFE", "completed": 92, "no_show": 6, "success_rate": 93.9 }
      ],
      "funnel_and_timeseries": {
        "funnel": [
          { "step": "page_view", "sessions": 1950 },
          { "step": "product_view", "sessions": 980 },
          { "step": "initiate_trade", "sessions": 295 },
          { "step": "begin_checkout", "sessions": 185 },
          { "step": "purchase", "sessions": 122 }
        ],
        "weekly_series": [
          { "week": "W01", "vnd_revenue": 1250000, "credit_volume": 180, "orders_count": 28 }
        ]
      },
      "security_audit": {
        "summary": { "invalid_callback": 5, "price_tamper": 4, "referral_fraud": 8, "login_failed": 8, "race_blocked": 3 },
        "recent_logs": [ ... ]
      }
    }
  }
  ```

#### E6. `GET /api/analytics/drilldown` *(Admin Only)*
- **Query:** `?type=course|spot|faculty|audit&key=ECOM430984&week=W01`
- Khi Admin click vào 1 ô trên Heatmap, 1 node Khoa trên Network Graph, 1 ghim trên Bản đồ 7 điểm hẹn hoặc 1 loại cảnh báo Audit, Frontend gọi API này mở bảng chi tiết môn học / danh sách đơn / chi tiết `details_json` phục vụ **Drill-down** ở Chương 6 (`Hình 6.4`).

---

## 4. Background Cron Tự động Hết hạn Giữ chỗ (`15 phút` `VND_QR`)

Ngoài lazy check khi `GET /api/listings` và `GET /api/orders`, Server khởi chạy hàm `expireOverdueVietQrOrders()` theo chu kỳ `setInterval(..., 60_000)` chạy trong `BEGIN IMMEDIATE`:
1. Tìm mọi đơn có `payment_method = 'VND_QR'`, `status IN ('PENDING', 'CONFIRMED')`, và `expires_at <= strftime('%Y-%m-%dT%H:%M:%SZ', 'now')`.
2. Với từng đơn quá hạn:
   - `UPDATE orders SET status = 'CANCELLED', cancel_reason = 'EXPIRED_PAYMENT' WHERE id = ?`
   - `UPDATE payment_transactions SET status = 'FAILED' WHERE order_id = ? AND status = 'INITIATED'`
   - `UPDATE listings SET status = 'ACTIVE' WHERE id = ? AND status = 'RESERVED'`

---

## 5. Bộ Lệnh Kiểm thử Bảo mật Thực chiến cho Chương 7 (`Bảng 7.2` & `Hình 7.1`)

Sau khi dựng Backend ở Bước 6, nhóm chỉ cần chạy đúng **6 kịch bản dưới đây** bằng Postman/PowerShell để chụp ảnh ghép vào **`Hình 7.1`** và điền **`Bảng 7.2`**:

| Ca # | Lệnh/Payload Gửi thử (Postman / `Invoke-RestMethod`) | Kết quả Bắt buộc trên Terminal | Log nhảy lên Dashboard BI |
| :-: | :--- | :--- | :--- |
| **1** | `POST /api/auth/register` với `"email": "hacker@gmail.com"` | **`400 Bad Request`** (`INVALID_EDU_DOMAIN`) | `INVALID_EDU_DOMAIN` (`MEDIUM`) |
| **2** | `POST /api/orders` gửi kèm `"client_price": 0` cho sách 45.000đ | **`403 Forbidden`** (`PRICE_TAMPERING_DETECTED`) | `PRICE_TAMPER_ATTEMPT` (`CRITICAL`) |
| **3** | User B gửi `GET /api/orders/1/receipt.pdf` bằng cookie của User B | **`403 Forbidden`** (`IDOR_FORBIDDEN`) | `IDOR_ATTEMPT` (`HIGH`) |
| **4** | `POST /api/listings` chứa `"description": "<script>alert(1)</script>Sách mới"` | Lưu DB chỉ còn `"Sách mới"`, HTML sạch 100% | Không thực thi XSS trên SSR |
| **5** | Chạy 2 request song song `POST /api/orders` vào cùng `listing_id = 15` | Request 1: **`201 Created`**; Request 2: **`409 Conflict`** | `RACE_CONDITION_BLOCKED` (`LOW`) |
| **6** | `POST /api/payments/webhook` gửi `"signature": "chu_ky_gia_123"` hoặc gửi lặp lại `idempotency_key` đã thành công | Sai chữ ký: **`403`**; Gửi lặp: **`200`** (không sửa lại đơn) | `PAYMENT_CALLBACK_INVALID` (`HIGH`) |
