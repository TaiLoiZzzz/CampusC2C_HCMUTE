# Bước 2: Thiết kế Cơ sở Dữ liệu (12 Bảng SQLite) & Kịch bản Seed Data 20 Tuần

Tài liệu thiết kế Bước 2 áp dụng phương pháp **3 bước Data Modelling** (Chaffey, 2009, p. 619), nguyên tắc **phân tách 3 tầng dữ liệu** ([TMDT_Chuong3.pdf](file:///E:/TMDTT/docs/TMDT_Chuong3.pdf), slide 14 & 23) và tư duy **Design for Analysis (DFA)** (Chaffey, 2009, p. 704). Toàn bộ bảng và cột dưới đây liên kết trực tiếp với bộ danh mục ở [buoc1_master_data_hcmute.md](file:///E:/TMDTT/design/buoc1_master_data_hcmute.md) và sơ đồ [hinh_3.6_ERD.png](file:///E:/TMDTT/hinh_anh_thiet_ke/hinh_3.6_ERD.png).

---

## 1. Quy ước Kỹ thuật SQLite (`better-sqlite3`)

1. **Bắt buộc cấu hình 3 `PRAGMA` khi mở kết nối DB:**
   - `PRAGMA journal_mode = WAL;` — Cho phép Next.js SSR và Dashboard BI đọc song song trong khi Express thực hiện ghi giao dịch, tránh khóa toàn bộ file `.db`.
   - `PRAGMA foreign_keys = ON;` — Bắt buộc bật vì SQLite mặc định tắt kiểm tra khóa ngoại.
   - `PRAGMA busy_timeout = 5000;` — Tự động chờ tối đa 5 giây khi có ghi đồng thời thay vì báo lỗi `SQLITE_BUSY`.
2. **Quy ước kiểu dữ liệu:**
   - Khóa chính dùng `INTEGER PRIMARY KEY AUTOINCREMENT`.
   - Tiền VND, Credit, tỷ lệ phần trăm, điểm số dùng **`INTEGER`** (tránh sai số làm tròn số thực `REAL`). Riêng tọa độ bản đồ `lat`, `lng` dùng **`REAL`**.
   - Thời gian dùng **`TEXT`** chuẩn ISO-8601 UTC (`YYYY-MM-DDTHH:MM:SSZ`) để sắp xếp từ điển trùng khớp thứ tự thời gian và dùng trực tiếp `strftime()` cho Heatmap 20 tuần.
3. **Phòng thủ 2 lớp cho hàng độc bản `quantity = 1`:**
   - Lớp ứng dụng: `BEGIN IMMEDIATE` + `UPDATE listings SET status = 'RESERVED' WHERE id = ? AND status = 'ACTIVE'`.
   - Lớp DB: Đặt **Partial Unique Index** `idx_unique_completed_order_per_listing` trên `orders(listing_id) WHERE status = 'COMPLETED'` — cho phép 1 tin đăng có thể có nhiều đơn `CANCELLED` trong quá khứ nếu bị bom kèo/hết hạn, nhưng tuyệt đối không bao giờ có 2 đơn `COMPLETED`.
4. **Bảo toàn toàn vẹn, đối soát & tinh gọn phạm vi:** Tin đăng bị ẩn/gỡ dùng Soft-Delete (`status = 'HIDDEN'`); ví Credit dùng sổ cái `credit_ledger` chỉ ghi thêm (**append-only**). Đã chốt bỏ tính năng Chat nội bộ để giữ gọn trọn vẹn trong đúng **12 bảng cốt lõi** khớp với sơ đồ [hinh_3.6_ERD.png](file:///E:/TMDTT/hinh_anh_thiet_ke/hinh_3.6_ERD.png).

---

## 2. Từ điển Dữ liệu Chi tiết 12 Bảng (Khớp `Hình 3.6 ERD`)

### Tầng 1: Master Data (5 bảng — Dữ liệu chủ ổn định)

#### 2.1. Bảng `faculties` (Danh mục Khoa)
| Cột | Kiểu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PK AUTOINCREMENT` | Mã định danh Khoa |
| `code` | `TEXT` | `UNIQUE NOT NULL` | Mã viết tắt (`FIT`, `FME`, `FEEE`, `FE`, `FCE`) |
| `name` | `TEXT` | `NOT NULL` | Tên đầy đủ của Khoa |
| `slug` | `TEXT` | `UNIQUE NOT NULL` | Chuỗi thân thiện URL SEO |

#### 2.2. Bảng `courses` (Danh mục 30 Mã học phần HCMUTE)
| Cột | Kiểu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PK AUTOINCREMENT` | Mã định danh học phần |
| `course_code` | `TEXT` | `UNIQUE NOT NULL` | Mã học phần thật (`MATH132401`, `ECOM430984`...) |
| `course_name` | `TEXT` | `NOT NULL` | Tên học phần |
| `credits` | `INTEGER` | `NOT NULL CHECK(credits BETWEEN 1 AND 10)` | Số tín chỉ |
| `slug` | `TEXT` | `UNIQUE NOT NULL` | Đường dẫn SEO `/mon-hoc/[slug]` |
| `scope_type` | `TEXT` | `NOT NULL CHECK(scope_type IN ('GENERAL','MAJOR'))` | `GENERAL`: Đại cương liên khoa; `MAJOR`: Chuyên ngành |
| `faculty_id` | `INTEGER` | `FK -> faculties(id)` *(Nullable)* | `NULL` nếu `GENERAL`; ID Khoa chủ quản nếu `MAJOR` |

#### 2.3. Bảng `meetup_spots` (7 Điểm hẹn an toàn quanh HCMUTE)
| Cột | Kiểu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PK AUTOINCREMENT` | Mã điểm hẹn |
| `code` | `TEXT` | `UNIQUE NOT NULL` | Mã điểm (`MAIN_GATE`, `LIB_ZONE_A`...) |
| `name` | `TEXT` | `NOT NULL` | Tên hiển thị trên UI/Map |
| `lat` | `REAL` | `NOT NULL` | Vĩ độ Google Maps/OSM |
| `lng` | `REAL` | `NOT NULL` | Kinh độ Google Maps/OSM |
| `zone_type` | `TEXT` | `NOT NULL CHECK(zone_type IN ('CAMPUS_SAFE','DORM','OUTER_GATE'))` | Phân vùng an toàn phục vụ Dashboard |
| `is_active` | `INTEGER` | `NOT NULL DEFAULT 1 CHECK(is_active IN (0,1))` | Trạng thái cho phép chọn |

#### 2.4. Bảng `users` (Sinh viên `.edu.vn` & Quản trị viên)
| Cột | Kiểu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PK AUTOINCREMENT` | Mã người dùng |
| `email` | `TEXT` | `UNIQUE NOT NULL CHECK(email LIKE '%.edu.vn')` | Email sinh viên/admin (ẩn trên API công khai) |
| `password_hash` | `TEXT` | `NOT NULL` | Mật khẩu băm `bcryptjs` |
| `full_name` | `TEXT` | `NOT NULL` | Họ tên hiển thị |
| `faculty_id` | `INTEGER` | `NOT NULL FK -> faculties(id)` | Khoa đang học (bắt buộc để vẽ Network Graph) |
| `role` | `TEXT` | `NOT NULL DEFAULT 'STUDENT' CHECK(role IN ('STUDENT','ADMIN'))` | Vai trò phân quyền |
| `is_verified` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK(is_verified IN (0,1))` | `1`: Đã xác thực OTP `.edu.vn` |
| `otp_code_hash` | `TEXT` | `NULL` | Mã OTP băm tạm thời |
| `otp_expires_at` | `TEXT` | `NULL` | Hạn hiệu lực OTP |
| `free_post_quota` | `INTEGER` | `NOT NULL DEFAULT 3 CHECK(free_post_quota >= 0)` | Suất đăng tin miễn phí ban đầu |
| `credit_balance` | `INTEGER` | `NOT NULL DEFAULT 5 CHECK(credit_balance >= 0)` | Khởi tạo `5 Credit` tân thủ qua `SIGNUP_BONUS` (khớp `SUM(credit_ledger)`) |
| `trust_score` | `INTEGER` | `NOT NULL DEFAULT 100 CHECK(trust_score BETWEEN 0 AND 100)` | Điểm uy tín (trừ `15` nếu `NO_SHOW`) |
| `referral_code` | `TEXT` | `UNIQUE NOT NULL` | Mã mời bạn cùng khoa (`?ref=...`) |
| `created_at` | `TEXT` | `NOT NULL` | Thời điểm tạo tài khoản |

#### 2.5. Bảng `listings` (Tin đăng Giáo trình / Thiết bị học tập)
| Cột | Kiểu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PK AUTOINCREMENT` | Mã tin đăng |
| `seller_id` | `INTEGER` | `NOT NULL FK -> users(id)` | Người bán |
| `course_id` | `INTEGER` | `NOT NULL FK -> courses(id)` | Gắn với mã học phần chuẩn |
| `preferred_spot_id` | `INTEGER` | `NOT NULL FK -> meetup_spots(id)` | Điểm hẹn ưu tiên của người bán |
| `slug` | `TEXT` | `UNIQUE NOT NULL` | Đường dẫn SEO `/tin-dang/[slug]` |
| `title` | `TEXT` | `NOT NULL` | Tiêu đề tin đăng |
| `description` | `TEXT` | `NULL` | Mô tả chi tiết (có sanitize chống XSS) |
| `category` | `TEXT` | `NOT NULL CHECK(category IN ('TEXTBOOK','EQUIPMENT','NOTES'))` | Giáo trình / Thiết bị / Tài liệu ghi chú |
| `condition_percent` | `INTEGER` | `NOT NULL CHECK(condition_percent BETWEEN 10 AND 100)` | Độ mới (%) |
| `trade_mode` | `TEXT` | `NOT NULL CHECK(trade_mode IN ('VND','CREDIT','BOTH','BARTER'))` | Hình thức giao dịch chấp nhận |
| `price_vnd` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK(price_vnd >= 0)` | Giá VND (nếu bán tiền) |
| `price_credit` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK(price_credit >= 0)` | Giá Credit (nếu đổi điểm) |
| `quantity` | `INTEGER` | `NOT NULL DEFAULT 1 CHECK(quantity = 1)` | Ép độc bản `quantity = 1` |
| `status` | `TEXT` | `NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','RESERVED','SOLD','HIDDEN'))` | Trạng thái kho tin |
| `is_boosted` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK(is_boosted IN (0,1))` | Tin có đang bật `Paid Boost` |
| `boost_expires_at` | `TEXT` | `NULL` | Hạn hết đẩy tin ưu tiên |
| `image_url` | `TEXT` | `NULL` | Đường dẫn ảnh sản phẩm |
| `created_at` | `TEXT` | `NOT NULL` | Thời điểm đăng |
| `updated_at` | `TEXT` | `NOT NULL` | Thời điểm cập nhật cuối |

---

### Tầng 2: Transactional Data (3 bảng — Dữ liệu giao dịch)

#### 2.6. Bảng `orders` (Đơn hàng O2O Meetup chuẩn OECD)
| Cột | Kiểu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PK AUTOINCREMENT` | Mã đơn nội bộ |
| `order_code` | `TEXT` | `UNIQUE NOT NULL` | Mã hiển thị (VD: `ORD-2026-0001`) |
| `listing_id` | `INTEGER` | `NOT NULL FK -> listings(id)` | Tin đăng được đặt giữ |
| `buyer_id` | `INTEGER` | `NOT NULL FK -> users(id)` | Người mua (`CHECK(buyer_id != seller_id)`) |
| `seller_id` | `INTEGER` | `NOT NULL FK -> users(id)` | Người bán (phi chuẩn hóa tăng tốc BI) |
| `meetup_spot_id` | `INTEGER` | `NOT NULL FK -> meetup_spots(id)` | Điểm hẹn đã chốt |
| `scheduled_meetup_at` | `TEXT` | `NOT NULL` | Khung giờ hẹn gặp |
| `payment_method` | `TEXT` | `NOT NULL CHECK(payment_method IN ('VND_QR','VND_CASH_MEETUP','CREDIT_SWAP','BARTER_1_1'))` | `VND_QR` (VietQR giữ hộ 15p), `VND_CASH_MEETUP` (gặp 1-1 trả tiền mặt), `CREDIT_SWAP`, `BARTER_1_1` |
| `amount_vnd` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK(amount_vnd >= 0)` | Số tiền VND (server tự tính) |
| `amount_credit` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK(amount_credit >= 0)` | Số Credit khóa ký quỹ |
| `status` | `TEXT` | `NOT NULL CHECK(status IN ('PENDING','CONFIRMED','PAID_ESCROW','MEETUP_SCHEDULED','COMPLETED','CANCELLED','DISPUTED'))` | State Machine đơn hàng |
| `cancel_reason` | `TEXT` | `NULL` | `STOCK_RACE`, `EXPIRED_PAYMENT`, `NO_SHOW`, `CONDITION_MISMATCH`, `USER_CANCEL`, `ADMIN_HIDDEN` |
| `handover_qr_token` | `TEXT` | `NULL` | Payload/chữ ký HMAC cho QR bàn giao |
| `utm_source` | `TEXT` | `NULL` | Kênh tiếp thị tạo đơn |
| `utm_medium` | `TEXT` | `NULL` | Phương tiện tiếp thị |
| `utm_campaign` | `TEXT` | `NULL` | Tên chiến dịch |
| `session_id` | `TEXT` | `NULL` | Phiên truy cập nối với `events` |
| `expires_at` | `TEXT` | `NULL` | Mốc hết hạn TTL 15 phút (khi `VND_QR` chưa trả) |
| `created_at` | `TEXT` | `NOT NULL` | Tạo đơn |
| `confirmed_at` | `TEXT` | `NULL` | Người bán xác nhận |
| `paid_at` | `TEXT` | `NULL` | Đối soát/ký quỹ xong |
| `completed_at` | `TEXT` | `NULL` | Quét QR bàn giao thành công |

#### 2.7. Bảng `payment_transactions` (Đối soát Thanh toán Sandbox)
| Cột | Kiểu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PK AUTOINCREMENT` | Mã giao dịch thanh toán |
| `order_id` | `INTEGER` | `NOT NULL FK -> orders(id)` | Thuộc đơn hàng nào (`1 - N`) |
| `gateway` | `TEXT` | `NOT NULL CHECK(gateway IN ('VIETQR_SANDBOX','CREDIT_INTERNAL'))` | Kênh thanh toán |
| `idempotency_key` | `TEXT` | `UNIQUE NOT NULL` | Chống xử lý trùng lặp khi Webhook gọi lại |
| `gateway_txn_id` | `TEXT` | `NULL` | Mã giao dịch từ cổng mô phỏng |
| `amount_vnd` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK(amount_vnd >= 0)` | Số tiền đối soát |
| `signature_valid` | `INTEGER` | `NOT NULL CHECK(signature_valid IN (0,1))` | Kết quả kiểm tra HMAC (`0`: giả mạo) |
| `status` | `TEXT` | `NOT NULL CHECK(status IN ('INITIATED','SUCCESS','FAILED','REFUNDED'))` | Trạng thái thanh toán |
| `raw_payload_json` | `TEXT` | `NULL` | Bản lưu JSON đối soát từ cổng ngoài |
| `created_at` | `TEXT` | `NOT NULL` | Thời điểm phát sinh giao dịch |

#### 2.8. Bảng `credit_ledger` (Sổ cái Điểm tín nhiệm — *Append-only*)
| Cột | Kiểu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PK AUTOINCREMENT` | Mã bút toán |
| `user_id` | `INTEGER` | `NOT NULL FK -> users(id)` | Chủ tài khoản Credit |
| `order_id` | `INTEGER` | `FK -> orders(id)` *(Nullable)* | `NULL` nếu là `SIGNUP_BONUS`, `REFERRAL_BONUS` hoặc `BOOST_SPEND` |
| `entry_type` | `TEXT` | `NOT NULL CHECK(entry_type IN ('SIGNUP_BONUS','REFERRAL_BONUS','ESCROW_LOCK','RELEASE','REFUND','BOOST_SPEND'))` | Loại bút toán (đảm bảo `credit_balance == SUM(delta_credit)`) |
| `delta_credit` | `INTEGER` | `NOT NULL CHECK(delta_credit != 0)` | Lượng tăng (`+5` khởi tạo, `+1` mời bạn, `+giá` bán) hoặc giảm (`-5` Boost, `-giá` mua) |
| `balance_after` | `INTEGER` | `NOT NULL CHECK(balance_after >= 0)` | Số dư ngay sau bút toán |
| `note` | `TEXT` | `NULL` | Diễn giải đối soát |
| `created_at` | `TEXT` | `NOT NULL` | Thời điểm ghi sổ |

---

### Tầng 3: Behavior & Security Logs (4 bảng — Hành vi, Lan tỏa & Bảo mật)

#### 2.9. Bảng `events` (Nhật ký Hành vi & Phễu Chuyển đổi)
| Cột | Kiểu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PK AUTOINCREMENT` | Mã sự kiện |
| `session_id` | `TEXT` | `NOT NULL` | ID phiên duy nhất |
| `user_id` | `INTEGER` | `FK -> users(id)` *(Nullable)* | `NULL` nếu là Guest |
| `listing_id` | `INTEGER` | `FK -> listings(id)` *(Nullable)* | Tin đang xem/mua |
| `course_id` | `INTEGER` | `FK -> courses(id)` *(Nullable)* | Môn học đang xem/lọc |
| `event_type` | `TEXT` | `NOT NULL CHECK(event_type IN ('page_view','product_view','initiate_trade','begin_checkout','purchase'))` | 5 bước phễu chuẩn |
| `utm_source` | `TEXT` | `NULL` | `organic_seo`, `viral_loop`, `fb_khoa`, `direct` |
| `utm_medium` | `TEXT` | `NULL` | `cpc`, `social`, `referral`, `organic` |
| `utm_campaign` | `TEXT` | `NULL` | `khai_giang_hk1`, `on_thi_ck`... |
| `device_type` | `TEXT` | `NOT NULL CHECK(device_type IN ('desktop','mobile','tablet'))` | Thiết bị truy cập |
| `created_at` | `TEXT` | `NOT NULL` | Thời điểm phát sinh |

#### 2.10. Bảng `referrals` (Theo dõi Viral Loop & Chống spam)
| Cột | Kiểu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PK AUTOINCREMENT` | Mã giới thiệu |
| `referrer_id` | `INTEGER` | `NOT NULL FK -> users(id)` | Người chia sẻ link `?ref=` |
| `referred_user_id` | `INTEGER` | `FK -> users(id)` *(Nullable)* | `NULL` khi mới `CLICKED` |
| `referral_code` | `TEXT` | `NOT NULL` | Mã mời sử dụng |
| `ip_address` | `TEXT` | `NOT NULL` | IP người nhận để phát hiện tự cày nick |
| `status` | `TEXT` | `NOT NULL CHECK(status IN ('CLICKED','REGISTERED','EDU_VERIFIED','REJECTED_FRAUD'))` | Tiến trình giới thiệu |
| `created_at` | `TEXT` | `NOT NULL` | Thời điểm click link |
| `verified_at` | `TEXT` | `NULL` | Thời điểm kích hoạt `.edu.vn` |

#### 2.11. Bảng `reviews` (Đánh giá Hậu mãi — CSAT & NPS)
| Cột | Kiểu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PK AUTOINCREMENT` | Mã đánh giá |
| `order_id` | `INTEGER` | `NOT NULL FK -> orders(id)` | Đơn hoàn tất (`UNIQUE(order_id, reviewer_id)`) |
| `reviewer_id` | `INTEGER` | `NOT NULL FK -> users(id)` | Người đánh giá |
| `reviewee_id` | `INTEGER` | `NOT NULL FK -> users(id)` | Người được đánh giá |
| `csat_score` | `INTEGER` | `NOT NULL CHECK(csat_score BETWEEN 1 AND 5)` | Điểm hài lòng 1–5 sao |
| `nps_score` | `INTEGER` | `NOT NULL CHECK(nps_score BETWEEN 0 AND 10)` | Điểm sẵn sàng giới thiệu 0–10 |
| `comment` | `TEXT` | `NULL` | Nhận xét sau giao dịch |
| `created_at` | `TEXT` | `NOT NULL` | Thời điểm đánh giá |

#### 2.12. Bảng `audit_logs` (Nhật ký An toàn & Vận hành)
| Cột | Kiểu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PK AUTOINCREMENT` | Mã log |
| `actor_id` | `INTEGER` | `FK -> users(id)` *(Nullable)* | `NULL` nếu khách ẩn danh |
| `action` | `TEXT` | `NOT NULL` | `LOGIN_FAILED`, `INVALID_EDU_DOMAIN`, `PRICE_TAMPER_ATTEMPT`, `PAYMENT_CALLBACK_INVALID`, `RACE_CONDITION_BLOCKED`, `REFERRAL_FRAUD`, `LISTING_HIDDEN` |
| `severity` | `TEXT` | `NOT NULL DEFAULT 'MEDIUM' CHECK(severity IN ('LOW','MEDIUM','HIGH','CRITICAL'))` | Mức độ nghiêm trọng |
| `target_type` | `TEXT` | `NULL` | `listing`, `order`, `user`, `payment` |
| `target_id` | `INTEGER` | `NULL` | ID đối tượng bị tác động |
| `ip_address` | `TEXT` | `NULL` | Địa chỉ IP nguồn |
| `details_json` | `TEXT` | `NULL` | Chi tiết payload/lý do lưu vết |
| `created_at` | `TEXT` | `NOT NULL` | Thời điểm ghi nhận |

---

## 3. Kiểm tra chéo theo *Design for Analysis (DFA)*

Bảng đối soát bảo đảm 12 bảng cung cấp đủ dữ liệu trực tiếp cho **5 biểu đồ BI** và **6 nhóm KPI** (theo [TMDT_Chuong3.pdf](file:///E:/TMDTT/docs/TMDT_Chuong3.pdf), slide 26–31):

| Biểu đồ / Nhóm KPI (Chương 6) | Bảng & Cột SQLite sử dụng | Logic Truy vấn / Công thức |
| :--- | :--- | :--- |
| **Biểu đồ 1: Heatmap 20 tuần $\times$ Mã học phần** | `events(course_id, created_at)` + `orders(listing_id, created_at)` + `courses(course_code)` | Gom nhóm theo tuần (`strftime('%Y-%W', created_at)`) $\times$ `course_code` để thấy sóng cầu từng môn. |
| **Biểu đồ 2: Network Graph Liên khoa** | `orders(seller_id, buyer_id, listing_id)` + `users(faculty_id)` + `faculties(code, name)` + `courses(scope_type)` | `JOIN` 2 đầu `seller.faculty_id` $\rightarrow$ `buyer.faculty_id`; đếm cạnh liên khoa, lọc được theo `GENERAL` vs `MAJOR`. |
| **Biểu đồ 3: Campus Map Điểm hẹn** | `orders(meetup_spot_id, status, cancel_reason)` + `meetup_spots(name, lat, lng, zone_type)` | Tỷ lệ `COMPLETED / Tổng đơn hẹn` và tỷ lệ `NO_SHOW` tại từng ghim tọa độ thật HCMUTE. |
| **Biểu đồ 4: Phễu UTM & Dual-axis VND/Credit** | `events(session_id, event_type, utm_source, device_type)` + `orders(amount_vnd)` + `credit_ledger(delta_credit)` | Đếm distinct `session_id` qua 5 bước phễu theo từng nguồn UTM; vẽ 2 trục VND vs Credit theo tuần. |
| **Biểu đồ 5: Giám sát An toàn Vận hành** | `audit_logs`, `payment_transactions(signature_valid=0)`, `referrals(status='REJECTED_FRAUD')`, `orders(cancel_reason)` | Thống kê đăng nhập sai, thử `@gmail.com`, sửa giá `PRICE_TAMPER_ATTEMPT`, callback HMAC lỗi, spam referral. |
| **Kinh doanh & Marketing KPIs** | `orders`, `events`, `referrals` | `Net Revenue` *(tách VND/Credit)*; `AOV`; `Conversion Rate`; `Repeat Purchase Rate`; `$K\text{-factor} = i \times c$`. |
| **Giao dịch, Vận hành & Khách hàng KPIs** | `payment_transactions`, `orders`, `reviews` | `Payment Success Rate`; `Order Cycle Time` (`completed_at - created_at`); `CSAT` (`csat_score >= 4`); `NPS` (`%9-10 - %0-6`). |

---

## 4. Kịch bản Sinh dữ liệu Mô phỏng 1 Học kỳ (20 Tuần)

### 4.1. Quy mô Mục tiêu (đáp ứng Yêu cầu 2: $\ge 50\text{–}100$ SP, $\ge 200\text{–}500$ giao dịch trong 3–6 tháng)
- **Khung thời gian:** `140 ngày` (đúng 20 tuần) tính **lùi từ ngày hiện tại** về trước, để *Tuần 20* luôn khớp tuần bảo vệ.
- **Số lượng bản ghi mục tiêu:**
  - `faculties`: **5 Khoa**; `courses`: **30 Học phần**; `meetup_spots`: **7 Điểm hẹn** (lấy chuẩn từ Bước 1).
  - `users`: **40 tài khoản** (`39` sinh viên trải đều 5 Khoa + `1` tài khoản Admin `@hcmute.edu.vn`).
  - `listings`: **~100 tin đăng** (`~65%` `TEXTBOOK`, `~20%` `EQUIPMENT`, `~15%` `NOTES`; giữ lại khoảng `30–35` tin `ACTIVE` để dùng khi Demo).
  - `orders`: **~400 đơn hàng** (trải đều qua 20 tuần, gồm đủ `VND_QR`, `VND_CASH_MEETUP`, `CREDIT_SWAP`, `COMPLETED`, `CANCELLED` và vài đơn mới ở Tuần 20).
  - `events`: **~6.500+ log hành vi** gắn chặt `session_id`, `utm_source` (`organic_seo`, `fb_khoa`, `viral_loop`, `direct`) và `device_type` (`mobile` ~65%, `desktop` ~32%, `tablet` ~3%).
  - `referrals`: **~50 lượt mời**, `reviews`: **~240–280 đánh giá**, `audit_logs`: **~30 sự kiện an toàn**.

### 4.2. Bốn Quy luật Thống kê Bắt buộc trong Script Seed
1. **Nhịp mùa vụ 20 tuần cho Heatmap:**
   - *Tuần 1–3 (Đầu kỳ):* Mật độ xem/đặt sách nhóm **10 môn Đại cương (`GENERAL`)** tăng gấp **3.5x**, lưu lượng `fb_khoa` & `viral_loop` đạt đỉnh.
   - *Tuần 4–6 & 10–13 (Học ổn định):* Lưu lượng nền tập trung vào môn cơ sở ngành (`INPR`, `ELCI`, `ECON`, `FUME`).
   - *Tuần 7–9 (Giữa kỳ):* Nhu cầu tài liệu `NOTES` & máy tính/thiết bị tăng **1.6x**.
   - *Tuần 14–16 (Đồ án & Thi cuối kỳ):* Môn chuyên ngành năm 3–4 (`ECOM430984`, `WEPR330479`, `MICR330363`, `RCST240617`) và linh kiện/giáo trình tăng **2.8x**.
   - *Tuần 17–20 (Cuối kỳ):* Lượng tin đăng mới bán thanh lý và giao dịch đổi Credit tăng **2.2x**.
2. **Tính nhất quán dữ liệu & Phễu (`Consistency`):**
   - Trong mỗi phiên `session_id`, tỷ lệ đi qua 5 bước luôn giảm dần chặt chẽ: `page_view` (100%) $\rightarrow$ `product_view` (~50%) $\rightarrow$ `initiate_trade` (~15%) $\rightarrow$ `begin_checkout` (~9.5%) $\rightarrow$ `purchase` (~5.5–6.5%).
   - Mốc thời gian đơn hàng thỏa mãn `created_at <= confirmed_at <= paid_at <= completed_at`.
   - Mỗi tin đăng chỉ có tối đa 1 đơn `COMPLETED` (và tin đó đổi sang `SOLD`); `users.credit_balance` luôn khớp chính xác `SUM(credit_ledger.delta_credit)` (bao gồm cả `SIGNUP_BONUS +5`, `REFERRAL_BONUS +1`, `BOOST_SPEND -5`, `ESCROW_LOCK`, `RELEASE`, `REFUND`).
3. **Tín hiệu Network Graph & Campus Map:**
   - **Liên khoa:** ~75% đơn hàng của môn `GENERAL` diễn ra giữa 2 sinh viên **khác Khoa**; ~80% đơn hàng của môn `MAJOR` diễn ra **cùng Khoa**.
   - **Điểm hẹn (`NO_SHOW` đối chứng):** Đơn hẹn tại `CAMPUS_SAFE` (*Thư viện Khu A, Trước Tòa Trung tâm, Khu A*) đạt tỷ lệ thành công **~90%** (`NO_SHOW` chỉ ~6–7%); `DORM` đạt **~84%**; còn 3 điểm `OUTER_GATE` (*Cổng chính, Cổng Khu B, Cổng Khu C*) có tỷ lệ **`NO_SHOW ~25–30%`**.
4. **Cài sẵn Mẫu Bất thường cho Audit & Fraud Detection:**
   - `referrals`: Gài sẵn **7–8 dòng `REJECTED_FRAUD`** đến từ 2 địa chỉ IP lặp lại bất thường (`14.161.22.88`, `171.244.19.45`).
   - `audit_logs` & `payment_transactions`: Gài sẵn **~8 ca `LOGIN_FAILED`**, **~6 ca `INVALID_EDU_DOMAIN`**, **~5 ca `PAYMENT_CALLBACK_INVALID`** (`signature_valid = 0`), **~4 ca `PRICE_TAMPER_ATTEMPT`**, **~3 ca `RACE_CONDITION_BLOCKED`**, và **~2 ca `LISTING_HIDDEN`**.

---

## 5. Mã SQL DDL chuẩn SQLite (`schema.sql`)

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;

-- ==========================================
-- TANG 1: MASTER DATA
-- ==========================================

CREATE TABLE IF NOT EXISTS faculties (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_code TEXT NOT NULL UNIQUE,
  course_name TEXT NOT NULL,
  credits INTEGER NOT NULL CHECK (credits BETWEEN 1 AND 10),
  slug TEXT NOT NULL UNIQUE,
  scope_type TEXT NOT NULL CHECK (scope_type IN ('GENERAL', 'MAJOR')),
  faculty_id INTEGER REFERENCES faculties(id)
);

CREATE TABLE IF NOT EXISTS meetup_spots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  zone_type TEXT NOT NULL CHECK (zone_type IN ('CAMPUS_SAFE', 'DORM', 'OUTER_GATE')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE CHECK (email LIKE '%.edu.vn'),
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  faculty_id INTEGER NOT NULL REFERENCES faculties(id),
  role TEXT NOT NULL DEFAULT 'STUDENT' CHECK (role IN ('STUDENT', 'ADMIN')),
  is_verified INTEGER NOT NULL DEFAULT 0 CHECK (is_verified IN (0, 1)),
  otp_code_hash TEXT,
  otp_expires_at TEXT,
  free_post_quota INTEGER NOT NULL DEFAULT 3 CHECK (free_post_quota >= 0),
  credit_balance INTEGER NOT NULL DEFAULT 5 CHECK (credit_balance >= 0),
  trust_score INTEGER NOT NULL DEFAULT 100 CHECK (trust_score BETWEEN 0 AND 100),
  referral_code TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS listings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  seller_id INTEGER NOT NULL REFERENCES users(id),
  course_id INTEGER NOT NULL REFERENCES courses(id),
  preferred_spot_id INTEGER NOT NULL REFERENCES meetup_spots(id),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL CHECK (category IN ('TEXTBOOK', 'EQUIPMENT', 'NOTES')),
  condition_percent INTEGER NOT NULL CHECK (condition_percent BETWEEN 10 AND 100),
  trade_mode TEXT NOT NULL CHECK (trade_mode IN ('VND', 'CREDIT', 'BOTH', 'BARTER')),
  price_vnd INTEGER NOT NULL DEFAULT 0 CHECK (price_vnd >= 0),
  price_credit INTEGER NOT NULL DEFAULT 0 CHECK (price_credit >= 0),
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity = 1),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'RESERVED', 'SOLD', 'HIDDEN')),
  is_boosted INTEGER NOT NULL DEFAULT 0 CHECK (is_boosted IN (0, 1)),
  boost_expires_at TEXT,
  image_url TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- ==========================================
-- TANG 2: TRANSACTIONAL DATA
-- ==========================================

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_code TEXT NOT NULL UNIQUE,
  listing_id INTEGER NOT NULL REFERENCES listings(id),
  buyer_id INTEGER NOT NULL REFERENCES users(id),
  seller_id INTEGER NOT NULL REFERENCES users(id),
  meetup_spot_id INTEGER NOT NULL REFERENCES meetup_spots(id),
  scheduled_meetup_at TEXT NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('VND_QR', 'VND_CASH_MEETUP', 'CREDIT_SWAP', 'BARTER_1_1')),
  amount_vnd INTEGER NOT NULL DEFAULT 0 CHECK (amount_vnd >= 0),
  amount_credit INTEGER NOT NULL DEFAULT 0 CHECK (amount_credit >= 0),
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'CONFIRMED', 'PAID_ESCROW', 'MEETUP_SCHEDULED', 'COMPLETED', 'CANCELLED', 'DISPUTED')),
  cancel_reason TEXT CHECK (cancel_reason IS NULL OR cancel_reason IN ('STOCK_RACE', 'EXPIRED_PAYMENT', 'NO_SHOW', 'CONDITION_MISMATCH', 'USER_CANCEL', 'ADMIN_HIDDEN')),
  handover_qr_token TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  session_id TEXT,
  expires_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  confirmed_at TEXT,
  paid_at TEXT,
  completed_at TEXT,
  CHECK (buyer_id != seller_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_completed_order_per_listing
  ON orders(listing_id) WHERE status = 'COMPLETED';

CREATE TABLE IF NOT EXISTS payment_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  gateway TEXT NOT NULL CHECK (gateway IN ('VIETQR_SANDBOX', 'CREDIT_INTERNAL')),
  idempotency_key TEXT NOT NULL UNIQUE,
  gateway_txn_id TEXT,
  amount_vnd INTEGER NOT NULL DEFAULT 0 CHECK (amount_vnd >= 0),
  signature_valid INTEGER NOT NULL CHECK (signature_valid IN (0, 1)),
  status TEXT NOT NULL CHECK (status IN ('INITIATED', 'SUCCESS', 'FAILED', 'REFUNDED')),
  raw_payload_json TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS credit_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  order_id INTEGER REFERENCES orders(id),
  entry_type TEXT NOT NULL CHECK (entry_type IN ('SIGNUP_BONUS', 'REFERRAL_BONUS', 'ESCROW_LOCK', 'RELEASE', 'REFUND', 'BOOST_SPEND')),
  delta_credit INTEGER NOT NULL CHECK (delta_credit != 0),
  balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- ==========================================
-- TANG 3: BEHAVIOR & SECURITY LOGS
-- ==========================================

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL,
  user_id INTEGER REFERENCES users(id),
  listing_id INTEGER REFERENCES listings(id),
  course_id INTEGER REFERENCES courses(id),
  event_type TEXT NOT NULL CHECK (event_type IN ('page_view', 'product_view', 'initiate_trade', 'begin_checkout', 'purchase')),
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  device_type TEXT NOT NULL CHECK (device_type IN ('desktop', 'mobile', 'tablet')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS referrals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  referrer_id INTEGER NOT NULL REFERENCES users(id),
  referred_user_id INTEGER REFERENCES users(id),
  referral_code TEXT NOT NULL,
  ip_address TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('CLICKED', 'REGISTERED', 'EDU_VERIFIED', 'REJECTED_FRAUD')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  verified_at TEXT
);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  reviewer_id INTEGER NOT NULL REFERENCES users(id),
  reviewee_id INTEGER NOT NULL REFERENCES users(id),
  csat_score INTEGER NOT NULL CHECK (csat_score BETWEEN 1 AND 5),
  nps_score INTEGER NOT NULL CHECK (nps_score BETWEEN 0 AND 10),
  comment TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  UNIQUE (order_id, reviewer_id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER REFERENCES users(id),
  action TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'MEDIUM' CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  target_type TEXT,
  target_id INTEGER,
  ip_address TEXT,
  details_json TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- ==========================================
-- INDEX TANG TOC SEO & DASHBOARD BI
-- ==========================================

CREATE INDEX IF NOT EXISTS idx_listings_course_status ON listings(course_id, status, is_boosted);
CREATE INDEX IF NOT EXISTS idx_orders_status_created ON orders(status, created_at);
CREATE INDEX IF NOT EXISTS idx_orders_spot_status ON orders(meetup_spot_id, status);
CREATE INDEX IF NOT EXISTS idx_credit_ledger_user ON credit_ledger(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_events_session_type ON events(session_id, event_type);
CREATE INDEX IF NOT EXISTS idx_events_course_created ON events(course_id, created_at);
CREATE INDEX IF NOT EXISTS idx_referrals_code_ip ON referrals(referral_code, ip_address, status);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action_created ON audit_logs(action, created_at);
```
