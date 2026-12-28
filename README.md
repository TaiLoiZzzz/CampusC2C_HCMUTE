# CampusC2C_UTE -- Sàn Giao dịch Giáo trình và Dụng cụ Học tập O2O (HCMUTE)

Nền tảng thương mại điện tử C2C kết hợp giao nhận trực tiếp O2O (Online-to-Offline) dành riêng cho cộng đồng sinh viên Trường Đại học Sư phạm Kỹ thuật TP.HCM (HCMUTE). Hệ thống giải quyết bài toán trao đổi giáo trình, tài liệu ôn tập và dụng cụ thực hành theo mã học phần chuẩn hóa, tích hợp ký quỹ đa phương thức (VietQR Sandbox, Tiền mặt tại điểm hẹn, Ví Credit nội bộ), xác thực bàn giao bằng mã QR ký chữ ký số đối xứng HMAC-SHA256 và phân tích dữ liệu kinh doanh (BI Dashboard).

---

## 1. Tổng quan Hệ thống và Mô hình Nghiệp vụ

- **Phạm vi dữ liệu chuẩn hóa HCMUTE**:
  - **5 Khoa trọng điểm**: Công nghệ Thông tin (`FIT`), Cơ khí (`FME`), Điện - Điện tử (`FEEE`), Kinh tế (`FE`), Xây dựng (`FCE`).
  - **30 Học phần chuẩn**: Gồm `10` học phần Đại cương liên khoa (`GENERAL`) và `20` học phần Chuyên ngành (`MAJOR`), phục vụ cấu trúc URL SEO và thống kê cung cầu theo môn học.
  - **7 Điểm hẹn O2O an toàn quanh khuôn viên trường**: Phân tách 3 vùng rủi ro (`CAMPUS_SAFE`, `DORM`, `OUTER_GATE`) xoay quanh tọa độ trung tâm HCMUTE `(10.8518, 106.7718)`.
- **Mô hình doanh thu và điều phối tăng trưởng**:
  - **Freemium**: Mỗi tài khoản mới được cấp `3` lượt đăng tin miễn phí (`DEFAULT_FREE_QUOTA`).
  - **Cơ chế Credit & Viral Loop**: Tặng `5` Credit khi xác thực thành công email `.edu.vn` (`SIGNUP_BONUS`); tặng `1` Credit cho người giới thiệu khi người được mời qua liên kết `?ref=` hoàn tất xác thực OTP (tối đa `10` lượt/người để chống lạm dụng tài khoản ảo).
  - **Paid Boost**: Chi tiêu `5` Credit để đẩy tin đăng lên vị trí ưu tiên trong `168` giờ (7 ngày).
  - **Phương thức thanh toán hỗ trợ**:
    - `VND_QR`: Ký quỹ qua cổng mô phỏng VietQR Sandbox (giữ chỗ `15` phút, xác nhận qua webhook có chữ ký HMAC-SHA256).
    - `VND_CASH_MEETUP`: Giao dịch tiền mặt trực tiếp khi kiểm tra tài liệu tại điểm hẹn campus.
    - `CREDIT_SWAP`: Khấu trừ và khóa Credit trong sổ cái (`credit_ledger`), tự động giải ngân cho người bán sau khi hoàn tất xác nhận QR bàn giao.
- **Chuẩn hóa độ tin cậy và vòng đời đơn hàng**:
  - Điểm uy tín khởi tạo `100` (`INITIAL_SCORE`), bị trừ `15` điểm (`NO_SHOW_PENALTY`) nếu người dùng vi phạm bỏ hẹn (`NO_SHOW`).
  - Thời hạn hiệu lực mặc định (TTL): OTP `10` phút, giữ chỗ VietQR `15` phút, token QR bàn giao `14` ngày, phiên đăng nhập JWT `7` ngày.

---

## 2. Kiến trúc Công nghệ

| Thành phần | Công nghệ / Thư viện chính | Vai trò trong hệ thống |
| :--- | :--- | :--- |
| Frontend | Next.js `15.5` (App Router), React `19`, TypeScript `5.8`, Tailwind CSS `3.4` | Giao diện SSR chuẩn Technical SEO (`metadata`, Canonical, Open Graph, JSON-LD, `robots.txt`, `sitemap.xml`), luồng mua bán C2C và trang quản trị BI |
| Trực quan hóa & Bản đồ | Apache ECharts `5.6`, Leaflet `1.9.4`, QRCode | Biểu đồ Heatmap cung cầu, biểu đồ mạng lưới liên khoa, bản đồ 7 điểm hẹn campus và render mã QR trực tiếp trên trình duyệt |
| Backend API | Node.js (ESM), Express `4.21` | REST API 31 endpoints theo kiến trúc phân lớp: `routes -> middleware -> validators -> controllers -> services -> repositories -> db` |
| Cơ sở dữ liệu | SQLite (`better-sqlite3`), chế độ `WAL`, khóa ngoại `FOREIGN KEY`, transaction `BEGIN IMMEDIATE` | Lưu trữ 12 bảng chuẩn hóa, đảm bảo toàn vẹn tồn kho độc bản (`quantity = 1`) và sổ cái tài chính bất biến |
| Bảo mật & Tích hợp | `jsonwebtoken`, `bcryptjs`, `zod`, `helmet`, `express-rate-limit`, `sanitize-html`, `pdfkit`, `nodemailer` | Xác thực JWT qua `HttpOnly` Cookie, chống XSS/CSRF/Brute-force, tạo biên nhận PDF, gửi OTP qua SMTP hoặc Sandbox Preview |

---

## 3. Cấu trúc Thư mục Dự án

```text
TMDTT/
|-- backend/
|   |-- assets/fonts/           # Font Roboto phuc vu xuat bien nhan PDF tieng Viet
|   |-- data/                   # Tep CSDL SQLite (campus_c2c.db)
|   |-- scripts/
|   |   |-- initDb.js           # Khoi tao schema 12 bang SQLite
|   |   |-- masterData.js       # Du lieu chuan hoa 5 Khoa, 30 Mon hoc, 7 Diem hen
|   |   |-- seed.js             # Nap du lieu mau (tai khoan, tin dang, don hang, BI)
|   |   |-- seed/               # Cac module tao du lieu ngau nhien va doi soat so cai
|   |   |-- verifyDb.js         # Kiem tra tinh toan ven va 0 vi pham toan cuc CSDL
|   |   |-- testSecurity.js     # Kiem thu bao mat (Auth, HMAC, Race Condition, RBAC)
|   |   |-- testFullE2E.js      # Kiem thu luong nghiep vu E2E 28 ca
|   |   |-- testDeepStress.js   # Kiem thu tai va do sau nghiep vu
|   |   |-- testJourneyAndApis.js # Kiem thu hanh trinh nguoi dung va 30 endpoint
|   |   `-- testOrderCancel.js  # Kiem thu huy don, tin thay the va gioi han truy cap
|   |-- src/
|   |   |-- config/constants.js # Tham so nghiep vu (Credit, Trust, TTL, VietQR)
|   |   |-- controllers/        # Dieu phoi HTTP request/response
|   |   |-- db/                 # Ket noi SQLite, schema.sql, wrapper transaction
|   |   |-- jobs/               # Tac vu nen tu dong huy don VietQR qua han 15 phut
|   |   |-- middleware/         # JWT Cookie, Rate Limit, Sanitize, Zod, Audit, Latency
|   |   |-- repositories/       # Tang truy van SQL tach biet khoi business logic
|   |   |-- routes/             # Dinh nghia 31 endpoint API (/api/*)
|   |   |-- services/           # Xu ly nghiep vu, HMAC-SHA256, PDFKit, Mailer, BI
|   |   |-- utils/              # AppError va response formatter chuan hoa
|   |   |-- validators/         # Schema kiem tra du lieu dau vao bang Zod
|   |   |-- app.js              # Cau hinh Express middleware va routing
|   |   `-- server.js           # Khoi dong HTTP server va cron het han VietQR
|   |-- .env.example
|   `-- package.json
|-- frontend/
|   |-- public/images/          # Bo nhan dien thuong hieu SVG va anh mau WebP
|   |-- src/
|   |   |-- app/                # Next.js App Router pages, layout, robots.ts, sitemap.ts
|   |   |-- components/
|   |   |   |-- analytics/      # Dashboard BI Admin, ECharts, Ban do ty le thanh cong, Drilldown
|   |   |   |-- auth/           # Form dang ky OTP, dang nhap, ho so & lich su Credit
|   |   |   |-- layout/         # Header, Footer, AuthGuard, EmptyState
|   |   |   |-- maps/           # Ban do Leaflet 7 diem hen va ho tro GPS theo yeu cau
|   |   |   |-- marketplace/    # BuyBox, ListingCard, Bo loc, Dang tin, Modal xung dot 409
|   |   |   |-- orders/         # OrderStepper, VietQrSandboxBox, QR Ban giao, Danh gia CSAT/NPS
|   |   |   `-- ui/             # CreditChip, Pagination, StatusBadge
|   |   |-- lib/                # API client, Server API SSR, JSON-LD, UTM Tracker, Validators
|   |   |-- providers/          # AuthProvider quan ly phien dang nhap toan ung dung
|   |   `-- types/              # Dinh nghia kieu TypeScript cho toan du an
|   |-- .env.local.example
|   |-- next.config.ts
|   |-- tailwind.config.ts
|   `-- package.json
|-- design/                     # Tai lieu dac ta he thong, CSDL, State Machine, API, SEO
|-- docs/                       # Tai lieu tham khao mon hoc Thuong mai Dien tu
|-- hinh_anh_thiet_ke/          # So do UML, Wireframe va bo Logo goc
`-- README.md
```

---

## 4. Thiết kế Cơ sở dữ liệu (12 Bảng SQLite)

Lược đồ cơ sở dữ liệu trong `backend/src/db/schema.sql` được tổ chức thành 3 tầng nghiệp vụ với `PRAGMA journal_mode = WAL` và `PRAGMA foreign_keys = ON`:

1. **Tầng 1 -- Dữ liệu Danh mục & Nghiệp vụ cốt lõi (5 bảng)**:
   - `faculties`: Lưu 5 Khoa của HCMUTE.
   - `courses`: Lưu 30 Học phần (`GENERAL` và `MAJOR`), gắn khóa ngoại tới `faculties`.
   - `meetup_spots`: Lưu 7 Điểm hẹn O2O kèm tọa độ GPS (`lat`, `lng`) và phân vùng (`CAMPUS_SAFE`, `DORM`, `OUTER_GATE`).
   - `users`: Lưu thông tin người dùng, áp dụng ràng buộc kiểm tra email sinh viên (`CHECK (email LIKE '%.edu.vn' OR role = 'ADMIN')`), mật khẩu băm `bcryptjs`, mã OTP băm kèm thời hạn, số dư Credit, điểm uy tín và mã giới thiệu.
   - `listings`: Lưu tin đăng bán/trao đổi tài liệu; cưỡng chế `quantity = 1` cho hàng hóa C2C độc bản và trạng thái `ACTIVE | RESERVED | SOLD | HIDDEN`.

2. **Tầng 2 -- Dữ liệu Giao dịch & Đối soát (3 bảng)**:
   - `orders`: Quản lý trạng thái đơn hàng (`PENDING`, `CONFIRMED`, `PAID_ESCROW`, `MEETUP_SCHEDULED`, `COMPLETED`, `CANCELLED`, `DISPUTED`), chống tự mua tin của chính mình (`CHECK (buyer_id != seller_id)`), kèm chỉ mục duy nhất `idx_unique_completed_order_per_listing` ngăn 1 tin đăng hoàn tất nhiều lần.
   - `payment_transactions`: Lưu lịch sử thanh toán cổng `VIETQR_SANDBOX` và `CREDIT_INTERNAL`, sử dụng `idempotency_key UNIQUE` để chống xử lý trùng webhook.
   - `credit_ledger`: Sổ cái chỉ ghi thêm (`SIGNUP_BONUS`, `REFERRAL_BONUS`, `ESCROW_LOCK`, `RELEASE`, `REFUND`, `BOOST_SPEND`), đảm bảo mọi biến động số dư trong `users.credit_balance` đều có thể đối soát.

3. **Tầng 3 -- Hành vi, Tiếp thị & Giám sát An toàn (4 bảng)**:
   - `events`: Lưu phễu 5 bước hành vi (`page_view`, `product_view`, `initiate_trade`, `begin_checkout`, `purchase`) kèm thuộc tính UTM (`utm_source`, `utm_medium`, `utm_campaign`) và thiết bị.
   - `referrals`: Theo dõi lượt nhấp `?ref=`, trạng thái xác thực OTP và đánh dấu gian lận cùng địa chỉ IP (`REJECTED_FRAUD`).
   - `reviews`: Lưu điểm đánh giá `CSAT` (1-5) và `NPS` (0-10) gắn ràng buộc `UNIQUE (order_id, reviewer_id)`.
   - `audit_logs`: Nhật ký kiểm toán hệ thống phân cấp mức độ nghiêm trọng (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`).

---

## 5. Hướng dẫn Cài đặt và Khởi chạy

### Yêu cầu môi trường

- Node.js phiên bản `18.18+` hoặc `20+`
- Trình quản lý gói `npm`

### Bước 1: Cấu hình biến môi trường

Sao chép tệp cấu hình mẫu cho Backend và Frontend:

- Backend: sao chép `backend/.env.example` thành `backend/.env`
- Frontend: sao chép `frontend/.env.local.example` thành `frontend/.env.local`

Chi tiết biến môi trường **Backend (`backend/.env`)**:

| Biến | Giá trị mặc định / Mẫu | Mô tả |
| :--- | :--- | :--- |
| `PORT` | `4000` | Cổng chạy Express API server |
| `NODE_ENV` | `development` | Môi trường thực thi (`development` hoặc `production`) |
| `FRONTEND_URL` | `http://localhost:3000` | Origin được phép gửi request CORS kèm Cookie |
| `DB_PATH` | `./data/campus_c2c.db` | Đường dẫn tới tệp CSDL SQLite |
| `JWT_SECRET` | `...` | Khóa bí mật ký JSON Web Token (bắt buộc có khi khởi động) |
| `WEBHOOK_HMAC_SECRET` | `...` | Khóa bí mật ký xác thực webhook VietQR Sandbox (bắt buộc) |
| `QR_HMAC_SECRET` | `...` | Khóa bí mật ký payload QR bàn giao O2O (bắt buộc) |
| `AUTH_RATE_LIMIT_MAX` | `30` | Số request tối đa trong cửa sổ giới hạn cho nhóm endpoint xác thực |
| `API_READ_RATE_LIMIT_MAX` | `600` | Số request đọc (`GET`) tối đa mỗi phút của một IP |
| `API_WRITE_RATE_LIMIT_MAX` | `120` | Số request ghi tối đa mỗi phút của một IP |
| `UPLOAD_RATE_LIMIT_MAX` | `20` | Số lần tải ảnh tối đa trong 15 phút của một tài khoản |
| `SMTP_MODE` | `sandbox_preview` | `sandbox_preview` để xem trước OTP ở log/sandbox hoặc `smtp` để gửi Gmail thực |
| `SMTP_HOST`, `SMTP_PORT` | `smtp.gmail.com`, `587` | Máy chủ và cổng SMTP gửi email OTP |
| `SMTP_USER`, `SMTP_PASS` | - | Tài khoản và App Password khi bật gửi mail thực |

Chi tiết biến môi trường **Frontend (`frontend/.env.local`)**:

| Biến | Giá trị mặc định / Mẫu | Mô tả |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000/api` | URL API dành cho các yêu cầu từ trình duyệt client |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | Origin chuẩn phục vụ Canonical URL, Open Graph và `sitemap.xml` |
| `INTERNAL_API_URL` | `http://127.0.0.1:4000/api` | URL API nội bộ phục vụ Server-Side Rendering (SSR) của Next.js |

### Bước 2: Cài đặt thư viện và Khởi tạo Cơ sở dữ liệu

```bash
cd backend
npm install
npm run reset-db
```

Lệnh `npm run reset-db` thực hiện tuần tự 3 tác vụ: khởi tạo cấu trúc 12 bảng (`initDb.js`), nạp dữ liệu chuẩn hóa và giao dịch mẫu (`seed.js`), và kiểm tra toàn vẹn ràng buộc/sổ cái (`verifyDb.js`).

### Bước 3: Khởi chạy hệ thống

Mở hai cửa sổ terminal riêng biệt cho Backend và Frontend:

**Terminal 1 -- Khởi chạy Backend API (`http://localhost:4000`)**:

```bash
cd backend
npm run dev
# Hoac chay che do production: npm start
```

**Terminal 2 -- Khởi chạy Frontend Next.js (`http://localhost:3000`)**:

```bash
cd frontend
npm install
npm run dev
# Hoac build va chay production:
# npm run build && npm start
```

---

## 6. Tài khoản Kiểm thử Mặc định (Seed Data)

Sau khi chạy `npm run reset-db`, cơ sở dữ liệu cung cấp sẵn các tài khoản kiểm thử đã xác thực:

| Vai trò | Email | Mật khẩu | Ghi chú |
| :--- | :--- | :--- | :--- |
| Quản trị viên (`ADMIN`) | `quachtailoi999@gmail.com` | `Admin@2026` | Truy cập `/admin/dashboard`, kiểm duyệt tin đăng và xử lý tranh chấp |
| Sinh viên 1 (`STUDENT`) | `24110260@student.hcmute.edu.vn` | `Student@2026` | Tài khoản Khoa CNTT (`FIT`), giữ nguyên 3 lượt đăng miễn phí |
| Sinh viên 2 (`STUDENT`) | `24110276@student.hcmute.edu.vn` | `Student@2026` | Tài khoản sinh viên mẫu dùng để kiểm thử luồng mua/đổi giữa 2 bên |
| Sinh viên 3 (`STUDENT`) | `23110004@student.hcmute.edu.vn` | `Student@2026` | Tài khoản sinh viên mẫu bổ sung |

---

## 7. Cấu trúc Định tuyến Frontend và API Endpoints

### Định tuyến Frontend (Next.js App Router)

| Đường dẫn | Loại hiển thị | Mô tả chức năng & SEO |
| :--- | :--- | :--- |
| `/` | SSR | Trang chủ sàn C2C, tìm kiếm lọc theo Khoa/Môn học/Điểm hẹn/Phương thức, ưu tiên tin Paid Boost, schema `WebSite` |
| `/mon-hoc/[slug]` | SSR | Trang SEO học phần chuẩn hóa theo mã môn (hỗ trợ lọc danh sách tài liệu, breadcrumb và `BreadcrumbList` JSON-LD) |
| `/tin-dang/[slug]` | SSR | Chi tiết tài liệu, BuyBox đặt mua (`VND_QR`, `VND_CASH_MEETUP`, `CREDIT_SWAP`), bản đồ 7 điểm hẹn, `Product` JSON-LD |
| `/chien-dich/khai-giang` | SSR | Trang đích chiến dịch đầu học kỳ kết hợp theo dõi `UTM` và `Viral Loop` |
| `/dang-ky` | CSR | Đăng ký bắt buộc email `.edu.vn`, xác thực OTP 6 chữ số và nhận thưởng từ mã giới thiệu `?ref=` |
| `/dang-nhap` | CSR | Đăng nhập cấp `HttpOnly` Cookie JWT |
| `/dang-tin` | CSR (Protected) | Đăng bán/cho tặng tài liệu, tự động tính hạn mức miễn phí hoặc sử dụng Credit |
| `/tai-khoan` | CSR (Protected) | Quản lý hồ sơ sinh viên, điểm uy tín, lịch sử sổ cái `credit_ledger` và liên kết giới thiệu |
| `/don-hang` | CSR (Protected) | Danh sách đơn mua và đơn bán theo trạng thái giao dịch |
| `/don-hang/[id]` | CSR (Protected) | Tiến trình đơn hàng `OrderStepper`, cổng `VietQrSandboxBox`, biên nhận PDF, QR bàn giao và đánh giá CSAT/NPS |
| `/admin/dashboard` | CSR (Admin) | Bảng điều khiển quản trị BI (6 nhóm KPI, 5 biểu đồ ECharts & Leaflet, Drill-down dữ liệu, kiểm duyệt & phân xử) |
| `/robots.txt`, `/sitemap.xml` | SSR | Điều hướng trình thu thập dữ liệu tìm kiếm, chặn index trang riêng tư/quản trị |

### Tổng hợp 31 Endpoint REST API Backend (`/api`)

- **Phân hệ Xác thực & Tiếp thị giới thiệu (`authRoutes.js`, `referralRoutes.js`)**:
  - `POST /api/auth/register` -- Đăng ký tài khoản `.edu.vn` và sinh mã OTP
  - `POST /api/auth/verify-otp` -- Xác thực OTP, kích hoạt tài khoản và cộng `SIGNUP_BONUS` / `REFERRAL_BONUS`
  - `POST /api/auth/login` -- Xác thực mật khẩu và thiết lập `HttpOnly` Cookie JWT
  - `POST /api/auth/logout` -- Hủy phiên đăng nhập
  - `GET /api/auth/me` -- Truy vấn thông tin người dùng hiện tại và lịch sử sổ cái Credit
  - `POST /api/referrals/track` -- Ghi nhận lượt nhấp liên kết giới thiệu `?ref=`

- **Phân hệ Danh mục & Tin đăng (`catalogRoutes.js`, `listingRoutes.js`)**:
  - `GET /api/catalog/filters` -- Trả về bộ lọc chuẩn hóa gồm 5 Khoa, 30 Môn học, 7 Điểm hẹn
  - `GET /api/courses/:slug` -- Chi tiết học phần và danh sách tin đăng phục vụ trang SEO `/mon-hoc/[slug]`
  - `GET /api/listings` -- Tìm kiếm, lọc đa tiêu chí, phân trang và ưu tiên sắp xếp theo `is_boosted`
  - `GET /api/listings/:slug` -- Chi tiết tin đăng theo slug kèm thông tin người bán và điểm hẹn gợi ý
  - `POST /api/listings` -- Tạo tin đăng mới (trừ `free_post_quota` hoặc xử lý điều kiện đăng tin)
  - `POST /api/listings/:id/boost` -- Kích hoạt Paid Boost (`5` Credit / `168` giờ) cho tin đăng

- **Phân hệ Đơn hàng O2O & Thanh toán VietQR (`orderRoutes.js`, `paymentRoutes.js`)**:
  - `GET /api/orders` -- Danh sách đơn hàng theo vai trò người mua hoặc người bán
  - `GET /api/orders/:id` -- Chi tiết đơn hàng, lịch sử giao dịch VietQR và trạng thái bàn giao
  - `POST /api/orders` -- Đặt mua giữ chỗ nguyên tử (`BEGIN IMMEDIATE`), khóa tin đăng tránh tranh chấp tồn kho `409`
  - `PATCH /api/orders/:id/confirm` -- Người bán xác nhận lịch hẹn và phát hành token QR bàn giao
  - `POST /api/orders/:id/cancel` -- Người mua hoặc người bán hủy đơn, hoàn tiền/Credit và mở lại tin; đơn đã chốt lịch chỉ hủy được trước giờ hẹn 30 phút
  - `GET /api/orders/:id/receipt.pdf` -- Xuất biên nhận đơn hàng định dạng PDF có nhúng mã QR và tiếng Việt Unicode
  - `POST /api/orders/:id/handover-verify` -- Xác minh chữ ký `HMAC-SHA256` của token QR lúc nhận hàng và giải ngân
  - `POST /api/orders/:id/cancel-noshow` -- Báo cáo hủy hẹn do đối tác không tới, trừ điểm uy tín và hoàn trả ký quỹ
  - `POST /api/orders/:id/dispute` -- Mở khiếu nại đơn hàng chuyển trạng thái sang `DISPUTED`
  - `POST /api/payments/webhook` -- Tiếp nhận webhook thanh toán VietQR có kiểm tra `signature` HMAC và `idempotency_key`
  - `POST /api/payments/sandbox/simulate` -- Giả lập chuyển khoản thành công hoặc thất bại trong môi trường Sandbox

- **Phân hệ Tương tác & Hành vi (`reviewRoutes.js`, `eventRoutes.js`)**:
  - `POST /api/reviews` -- Gửi đánh giá CSAT/NPS sau khi đơn hàng đạt trạng thái `COMPLETED`
  - `POST /api/events` -- Ghi nhận các bước phễu hành vi (`page_view` đến `purchase`) và thông số UTM

- **Phân hệ Quản trị & BI Analytics (`adminRoutes.js`, `analyticsRoutes.js`)**:
  - `GET /api/admin/moderation` -- Hàng đợi kiểm duyệt tin đăng, đơn hàng tranh chấp và log bảo mật
  - `PATCH /api/admin/listings/:id/hide` -- Admin ẩn tin vi phạm và tự động hoàn tiền/hoàn Credit cho đơn liên quan
  - `PATCH /api/admin/orders/:id/resolve` -- Admin phân xử dứt điểm đơn `DISPUTED` (hoàn tiền người mua hoặc giải ngân người bán)
  - `GET /api/analytics/overview` -- 6 nhóm KPI điều hành và chỉ số hiệu năng p95 / tỷ lệ lỗi API
  - `GET /api/analytics/charts` -- Dữ liệu cho 5 biểu đồ BI (Heatmap học phần, Network Graph liên khoa, Bản đồ 7 điểm hẹn, Phễu UTM, Xu hướng doanh thu VND/Credit)
  - `GET /api/analytics/drilldown` -- Truy vấn bảng dữ liệu chi tiết khi người quản trị nhấp sâu vào từng phần tử biểu đồ

---

## 8. Cơ chế Bảo mật và Toàn vẹn Dữ liệu

- **Xác thực và Chống lạm dụng**:
  - JWT ký bằng `JWT_SECRET`, lưu trữ trong Cookie `HttpOnly` (`campus_c2c_token`) giúp ngăn kịch bản JavaScript đọc trộm phiên từ XSS.
  - Bắt buộc xác thực email `.edu.vn` bằng OTP 6 chữ số (`otp_code_hash` bằng bcrypt, hết hạn sau `10` phút) trước khi mở khóa tính năng đăng tin và giao dịch O2O.
  - Áp dụng `helmet`, `cors` (whitelist `FRONTEND_URL` với `credentials: true`), `sanitize-html` làm sạch nội dung nhập, `Zod` validate nghiêm ngặt đầu vào và `express-rate-limit` riêng biệt cho luồng Auth (`authLimiter`) cho lượt đọc và lượt ghi (`apiReadLimiter`, `apiWriteLimiter`) và tải ảnh (`uploadLimiter`). Trang SSR chuyển tiếp `X-Forwarded-For` để giới hạn tính theo từng người xem.
- **Chống Race Condition và Sai lệch tài chính**:
  - Toàn bộ thao tác giữ chỗ tin đăng (`POST /api/orders`), chi tiêu Credit (`boostListing`), giải ngân (`verifyHandover`) và hoàn tiền (`resolveDispute`, `hideListing`, `expireVietQr`) đều bọc trong transaction độc quyền `BEGIN IMMEDIATE` của SQLite nhằm triệt tiêu lỗi bán trùng (`STOCK_RACE`) và kẹt số dư âm.
- **Xác thực chữ ký HMAC-SHA256 và Idempotency**:
  - Giao tiếp giữa Webhook thanh toán và Backend được kiểm tra bằng hàm so sánh hằng thời gian `crypto.timingSafeEqual` trên chuỗi canonical `order_code|gateway_txn_id|amount_vnd|idempotency_key`, kết hợp khóa duy nhất `idempotency_key` để đảm bảo webhook gọi lặp không cộng tiền hai lần.
  - Mã QR bàn giao O2O chứa payload mã hóa Base64URL (`order_code`, `buyer_id`, `seller_id`, `meetup_spot_id`, `exp`) kèm chữ ký HMAC từ `QR_HMAC_SECRET`, đảm bảo người bán/người mua không thể tự giả mạo trạng thái giao nhận.

---

## 9. Kiểm thử và Xác minh Chất lượng

### Bộ kiểm thử tự động Backend

```bash
cd backend

# 1. Kiem tra tinh toan ven CSDL, doi soat 100% credit_ledger va trang thai don hang
npm run verify-db

# 2. Kiem thu bao mat (Auth JWT, RBAC, HMAC, Race Condition 409, Brute-force OTP)
npm run test:security

# 3. Kiem thu toan bo luong nghiep vu E2E (28 kich ban)
npm run test:full

# 4. Kiem thu chuyen sau tai va cac truong hop bien
npm run test:deep

# 5. Kiem thu hanh trinh nguoi dung va du 30 API endpoints
npm run test:journey

# 6. Kiem thu huy don, tin thay the va gioi han truy cap
npm run test:cancel

# Chay tong hop verify-db, test:full, test:deep, test:journey va test:cancel
npm run test:all
```

### Kiểm tra tĩnh và Build Frontend

```bash
cd frontend

# Kiem tra kieu du lieu TypeScript
npm run typecheck

# Dong goi production Next.js (App Router SSR + Static pages)
npm run build
```
