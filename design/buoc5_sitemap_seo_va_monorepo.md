# Bước 5: Site Map SEO, Thiết kế UI/UX (WCAG 2.2) & Kiến trúc Monorepo

Tài liệu Bước 5 khóa toàn bộ thiết kế **Kiến trúc Tổng thể 5 tầng (`Hình 3.5`)**, **Site Map & Technical SEO Next.js SSR (`Hình 3.7` & Chương 5)**, **Quy tắc Trải nghiệm UI/UX – Permission Design (`TMDT_Chuong3.pdf` trang 20–21)** và **Cấu trúc Thư mục Monorepo (`backend/` + `frontend/`)** cho nhóm 3 thành viên (`SV1 – SV2 – SV3`).

Đồng bộ tuyệt đối với phạm vi đã đóng băng tại [buoc1_master_data_hcmute.md](file:///E:/TMDTT/design/buoc1_master_data_hcmute.md), [buoc2_thiet_ke_csdl_va_seed.md](file:///E:/TMDTT/design/buoc2_thiet_ke_csdl_va_seed.md), [buoc3_luong_nghiep_vu_va_state_machine.md](file:///E:/TMDTT/design/buoc3_luong_nghiep_vu_va_state_machine.md) và [buoc4_api_contract_va_bao_mat.md](file:///E:/TMDTT/design/buoc4_api_contract_va_bao_mat.md).

---

## 1. Phân tách Render Next.js App Router (`SSR` vs `Client Components`)

Để đạt **Google Lighthouse SEO ≥ 90**, **Core Web Vitals** (`LCP ≤ 2.5s`, `INP < 200ms`, `CLS < 0.1`) và đọc được **Open Graph** khi chia sẻ link Zalo/Facebook, các route được chia rạch ròi theo bảng sau:

| Route / File Next.js | Chế độ Render | Dữ liệu & Thư viện chính | Nhiệm vụ SEO / Nghiệp vụ |
| :--- | :--- | :--- | :--- |
| `/` | **Server Component (SSR)** | `GET /api/catalog/filters`, `GET /api/listings` | Trang chủ Catalog: tìm kiếm & lọc **5 Khoa**, **30 Mã học phần**, **7 Điểm hẹn**; đẩy tin `Paid Boost` (`5 Credit`) lên đầu. |
| `/mon-hoc/[slug]` | **Server Component (SSR)** | `GET /api/courses/:slug` | **30 trang đích SEO** theo mã học phần thật (VD: `/mon-hoc/ecom430984-thuong-mai-dien-tu`). |
| `/tin-dang/[slug]` | **Server Component (SSR)** + Client sub-widgets | `GET /api/listings/:slug`, Leaflet (`ssr: false`) | Trang chi tiết sản phẩm gắn **`generateMetadata`**, `canonical`, Open Graph, **JSON-LD (`Product`, `AggregateRating`, `BreadcrumbList`)**, mini-map 7 điểm hẹn & form đặt giữ nhanh. |
| `/chien-dich/khai-giang` | **Server Component (SSR)** | `GET /api/catalog/filters`, `GET /api/listings?category=TEXTBOOK` | Landing Page chiến dịch đầu kỳ bắt tham số `utm_*`, `?ref=` và giới thiệu gói **`5 Credit` tân thủ**. |
| `/sitemap.ts` & `/robots.ts` | **Dynamic SEO Route** | `courses`, `listings` (`status = 'ACTIVE'`) | Tự sinh `/sitemap.xml` & `/robots.txt` (chỉ index trang Public SSR, `Disallow: /admin`, `/don-hang`, `/tai-khoan`). |
| `/dang-ky`, `/dang-nhap` | **Client Component** | `/api/auth/*` | Đăng ký `.edu.vn`, xác thực OTP (nhận `3 quota` + `5 Credit` `SIGNUP_BONUS`), bắt `?ref=` Viral Loop (`+1 Credit`, tối đa `10` lượt khác IP). |
| `/dang-tin` | **Client Component** | `/api/listings`, `/api/catalog/filters` | Đăng bán tài liệu/thiết bị (`quantity = 1`, trừ `1` `free_post_quota`), **chặn chọn tệp `.pdf`/`.zip`/`.rar`**. |
| `/don-hang`, `/don-hang/[id]` | **Client Component** | `/api/orders/*`, `/api/payments/*`, `/api/reviews` | State Stepper, đồng hồ giữ chỗ **15 phút** `VND_QR`, nút Sandbox Webhook, hướng dẫn tiền mặt `VND_CASH_MEETUP`, tải **Biên nhận PDF**, quét/nhập QR HMAC, báo `NO_SHOW` / `DISPUTED`, đánh giá CSAT/NPS. |
| `/tai-khoan` | **Client Component** | `GET /api/auth/me`, `POST /api/listings/:id/boost` | Xem số dư `credit_balance`, `free_post_quota`, `trust_score`, lịch sử `credit_ledger`, copy link `?ref=` (`x/10`), bấm đẩy tin **`Paid Boost` (`5 Credit`)**. |
| `/admin/dashboard` | **Client Component** | `/api/analytics/*`, `/api/admin/*` | **Apache ECharts + Leaflet**: Thanh bộ lọc động, **6 nhóm KPI**, **5 biểu đồ** (Cross-filtering, Drill-down, Tooltip đa chiều) và tab Moderation (`DISPUTED` & nút **`Ẩn / Gỡ tin`** `HIDDEN`). |

---

## 2. Đặc tả Technical SEO & Event Tracking trên Frontend

### 2.1. JSON-LD Schema trên `/tin-dang/[slug]`
- **`BreadcrumbList`:** `Trang chủ` $\rightarrow$ `Khoa / Đại cương` $\rightarrow$ `Tên học phần` $\rightarrow$ `Tiêu đề tin đăng`.
- **`Product`:**
  - `name`, `image`, `description` (sạch HTML), `sku` (`course_code`), `category`.
  - `offers`: `priceCurrency: "VND"`, `price: listing.price_vnd`, `itemCondition: "https://schema.org/UsedCondition"`, `availability: "https://schema.org/InStock"` (vì chỉ render SSR tin `ACTIVE`, hết/giữ chuyển sang `OutOfStock`).
- **`AggregateRating`** *(nếu người bán đã có đánh giá trong `reviews`)*: `ratingValue: avg_csat`, `reviewCount`.

### 2.2. Client Event Tracker & Attribution UTM
- Khi `Guest` hoặc `Student` truy cập bất kỳ trang nào:
  1. Nếu chưa có `campus_session_id` trong `localStorage`/cookie $\rightarrow$ sinh `sess_<uuid>` cố định cho phiên.
  2. Nếu URL có `utm_source`, `utm_medium`, `utm_campaign` hoặc `ref` $\rightarrow$ lưu bền vào `sessionStorage` + gửi `POST /api/referrals/track` (nếu có `?ref=`).
  3. Phát tự động `POST /api/events` tại đủ 5 bước: `page_view`, `product_view`, `initiate_trade` (chọn điểm hẹn/phương thức), `begin_checkout` (bấm đặt giữ), và `purchase` (quét QR `COMPLETED`), kèm `device_type` (`mobile` / `desktop` / `tablet`).

---

## 3. Chuẩn UI/UX (`TMDT_Chuong3.pdf` trang 20), `WCAG 2.2` & Permission Design GPS

1. **Responsive Mobile-First (`390px` $\rightarrow$ Desktop `1280px+`):** Nút thao tác chính cao $\ge 44\text{px}$, lưới thẻ 1 cột trên Mobile / 3 cột trên Desktop, độ tương phản màu chữ đạt chuẩn **WCAG 2.2 AA ($\ge 4.5:1$)**.
2. **Đủ 5 Nguyên tắc Trải nghiệm:**
   - Có nút **"Xóa bộ lọc"** và **Empty State có hướng dẫn** (gợi ý xóa lọc hoặc chuyển sang danh mục cùng Khoa).
   - Mọi ô nhập form có `<label htmlFor="...">` rõ ràng; mọi ảnh sản phẩm có `alt="${listing.title} - ${course.course_code}"`.
   - Khi gặp lỗi `409 Conflict` lúc đặt đơn trùng, UI hiển thị ngay **`alternative_listings`** (3 sách khác cùng mã môn) để sinh viên đặt tiếp trong 1 click.
3. **Permission Design cho Bản đồ `Leaflet + OSM`:**
   - Hỏi quyền GPS trình duyệt chỉ khi người dùng bấm nút *"Tìm điểm hẹn gần tôi"*.
   - **Nếu người dùng từ chối GPS (hoặc trình duyệt chặn định vị):** Bản đồ tuyệt đối không treo hay báo lỗi; tự động khóa tâm mặc định tại khuôn viên **HCMUTE (`10.8518, 106.7718`, zoom `17`)**, hiển thị đủ **7 điểm hẹn** (`MAIN_GATE`, `CENTRAL_HALL`, `ZONE_A`, `LIB_ZONE_A`, `DORM_CS1`, `GATE_B`, `GATE_C`), ẩn dòng khoảng cách Haversine và cho phép chọn điểm hẹn thủ công bình thường.

---

## 4. Cấu trúc Thư mục Monorepo `E:\TMDTT` & Phân công `SV1 – SV2 – SV3`

```text
E:\TMDTT\
├── docs\                         # Tài liệu môn học (giữ nguyên)
├── design\                       # Tài liệu thiết kế Bước 1 -> Bước 5 (giữ nguyên)
├── hinh_anh_thiet_ke\            # Kho ảnh sơ đồ báo cáo (26 hình)
├── backend\                      # Express.js + better-sqlite3 (WAL) [SV1 + SV3]
│   ├── package.json
│   ├── .env.example
│   ├── assets\fonts\             # Font Roboto Unicode cho pdfkit
│   ├── data\campus_c2c.db        # File SQLite sinh từ schema + seed 20 tuần
│   ├── scripts\
│   │   ├── initDb.js             # Chạy schema.sql 12 bảng + WAL
│   │   ├── masterData.js         # 5 Khoa, 30 Học phần, 7 Điểm hẹn
│   │   ├── seed.js               # Điều phối seed 20 tuần [SV3]
│   │   ├── seed\                 # rng.js, seedUsersReferrals.js, seedListings.js, seedOrdersEvents.js, seedAuditSamples.js
│   │   ├── verifyDb.js           # Kiểm tra 4 bất biến dữ liệu & Bảng 3.3
│   │   └── testSecurity.js       # Bộ kiểm thử 13 ca E2E & Bảo mật Chương 7
│   └── src\
│       ├── app.js                # Express app + pipeline bảo mật + errorHandler
│       ├── server.js             # Khởi động HTTP :4000 + kiểm tra env/fonts + Cron 60s
│       ├── config\               # constants.js (quy tắc Credit/Trust/TTL/TradeMode)
│       ├── db\                   # connection.js (3 PRAGMA), transaction.js, schema.sql (12 bảng)
│       ├── middleware\           # auth.js, rateLimit.js, sanitize.js, validate.js, auditLogger.js, latencyTracker.js, errorHandler.js
│       ├── validators\           # Zod schemas tách biệt theo 5 miền
│       ├── repositories\         # Tầng DAO 100% Prepared Statements (user, ledger, listing, order, payment, analytics...)
│       ├── services\             # Tầng Use-Case & Nghiệp vụ (auth, listing, order, payment, admin, analytics, hmac, pdfReceipt)
│       ├── controllers\          # Adapter HTTP siêu mỏng (nhận req.validated, trả sendOk)
│       ├── jobs\                 # expireVietQr.js (Cron TTL 15 phút)
│       ├── utils\                # AppError.js, response.js
│       └── routes\               # 10 router tách 1-1 tài nguyên + index.js gom 30 API
└── frontend\                     # Next.js App Router + Tailwind + ECharts + Leaflet [SV2 + SV3]
    ├── package.json
    ├── .env.local.example
    └── src\
        ├── app\
        │   ├── layout.tsx        # Header, Footer, EventTracker global
        │   ├── (public)\         # page.tsx (/), mon-hoc/[slug]/page.tsx, tin-dang/[slug]/page.tsx, chien-dich/khai-giang/page.tsx
        │   ├── sitemap.ts & robots.ts
        │   ├── dang-ky\ & dang-nhap\
        │   ├── dang-tin\
        │   ├── don-hang\ & don-hang\[id]\
        │   ├── tai-khoan\
        │   └── admin\dashboard\  # Trang BI 5 biểu đồ + Moderation [SV3]
        ├── components\           # Navbar, ListingCard, MeetupMap, OrderActions, BiDashboard
        └── lib\                  # api.ts, seo.ts, tracker.ts
```

- **`SV1` (Backend Core & Security):** `config/`, `db/`, `middleware/`, `validators/`, `repositories/`, `services/` (`hmacService.js`, `pdfReceiptService.js`, `orderService.js`, `paymentService.js`, `authService.js`, `listingService.js`, `adminService.js`), `jobs/expireVietQr.js`, `controllers/`, `routes/` (Nhóm A, B, C, E1–E3).
- **`SV2` (Frontend Web, SEO SSR & Marketing):** `app/(public)/`, `sitemap.ts`, `robots.ts`, `(student)` (`dang-ky`, `dang-nhap`, `dang-tin`, `don-hang`, `tai-khoan`), `components/MeetupMap`, `lib/seo.ts`, `lib/tracker.ts`.
- **`SV3` (Data Simulation & BI Dashboard):** `backend/scripts/seed.js` & `scripts/seed/*` (20 tuần), `backend/src/repositories/analyticsRepository.js`, `backend/src/services/analyticsService.js`, `analyticsRoutes.js`, `frontend/src/app/admin/dashboard/`, `components/BiDashboard`.
