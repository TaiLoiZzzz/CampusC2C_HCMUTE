# Bước 1: Thiết kế Dữ liệu Chủ (Master Data HCMUTE) & Quy tắc Kinh tế Nội sàn

Tài liệu thiết kế này khóa chuẩn bộ **Dữ liệu Chủ (Master Data)** của Trường Đại học Công nghệ Kỹ thuật TP. Hồ Chí Minh (`HCMUTE`) để dùng đồng bộ cho **Database SQLite**, **URL SEO (`/mon-hoc/[code]`)**, **Bản đồ `Leaflet + OSM`**, **Script Seed Data 20 tuần** và **Dashboard BI (Heatmap & Network Graph)**.

---

## 1. Danh mục 5 Khoa Chính (`faculties`)

*Ghi chú thiết kế:* Chọn **5 Khoa** có số lượng sinh viên và nhu cầu trao đổi giáo trình, máy tính, linh kiện thực hành cao nhất. Nhóm **10 môn Đại cương (`GENERAL`)** được gắn cờ dùng chung cho cả 5 Khoa để khi sinh viên các khoa khác nhau mua bán chéo cho nhau, biểu đồ **Network Graph** thể hiện rõ liên kết liên khoa.

| ID | Mã Khoa (`code`) | Tên Khoa (`name`) | Slug SEO (`slug`) | Đặc trưng giao dịch trên sàn |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `FIT` | Khoa Công nghệ Thông tin | `cong-nghe-thong-tin` | Giáo trình lập trình, CSDL, Web, TMĐT, tài liệu ôn thi |
| 2 | `FME` | Khoa Cơ khí | `co-khi` | Giáo trình vẽ kỹ thuật, cơ học, sức bền vật liệu, dụng cụ vẽ |
| 3 | `FEEE` | Khoa Điện - Điện tử | `dien-dien-tu` | Giáo trình mạch điện, điện tử, máy tính Casio, breadboard, kit vi xử lý |
| 4 | `FE` | Khoa Kinh tế | `kinh-te` | Giáo trình kinh tế học, quản trị, nguyên lý kế toán, sách bài tập |
| 5 | `FCE` | Khoa Xây dựng | `xay-dung` | Giáo trình kết cấu, bê tông cốt thép, sức bền vật liệu, thước/bộ vẽ |

---

## 2. Danh mục 30 Mã học phần thật tại HCMUTE (`courses`)

### A. 10 Học phần Đại cương (`scope_type = 'GENERAL'` — Trao đổi liên khoa giữa 5 Khoa)

| ID | Mã học phần (`course_code`) | Tên học phần (`course_name`) | Tín chỉ | Slug SEO (`/mon-hoc/[slug]`) | `scope_type` | `faculty_id` *(gợi ý nhóm chính)* |
| :-: | :--- | :--- | :-: | :--- | :---: | :---: |
| 1 | `MATH132401` | Toán 1 (Toán cao cấp A1 / Giải tích) | 3 | `math132401-toan-1` | `GENERAL` | `NULL` *(Toàn trường)* |
| 2 | `MATH132501` | Toán 2 (Giải tích nhiều biến) | 3 | `math132501-toan-2` | `GENERAL` | `NULL` *(Toàn trường)* |
| 3 | `MATH132601` | Toán 3 | 3 | `math132601-toan-3` | `GENERAL` | `NULL` *(Toàn trường)* |
| 4 | `MATH132901` | Xác suất thống kê ứng dụng | 3 | `math132901-xac-suat-thong-ke-ung-dung` | `GENERAL` | `NULL` *(Toàn trường)* |
| 5 | `PHYS130902` | Vật lý 1 | 3 | `phys130902-vat-ly-1` | `GENERAL` | `NULL` *(Toàn trường)* |
| 6 | `PHYS131002` | Vật lý 2 | 3 | `phys131002-vat-ly-2` | `GENERAL` | `NULL` *(Toàn trường)* |
| 7 | `LLCT130105` | Triết học Mác - Lênin | 3 | `llct130105-triet-hoc-mac-lenin` | `GENERAL` | `NULL` *(Toàn trường)* |
| 8 | `LLCT120205` | Kinh tế chính trị Mác - Lênin | 2 | `llct120205-kinh-te-chinh-tri-mac-lenin` | `GENERAL` | `NULL` *(Toàn trường)* |
| 9 | `GELA220405` | Pháp luật đại cương | 2 | `gela220405-phap-luat-dai-cuong` | `GENERAL` | `NULL` *(Toàn trường)* |
| 10 | `ENGL130137` | Tiếng Anh 1 (English 1) | 3 | `engl130137-tieng-anh-1` | `GENERAL` | `NULL` *(Toàn trường)* |

### B. 20 Học phần Chuyên ngành / Cơ sở ngành (`scope_type = 'MAJOR'`)

| ID | Mã học phần (`course_code`) | Tên học phần (`course_name`) | Tín chỉ | Slug SEO (`/mon-hoc/[slug]`) | `scope_type` | Khoa chủ quản (`faculty_id`) |
| :-: | :--- | :--- | :-: | :--- | :---: | :---: |
| 11 | `INPR140285` | Nhập môn lập trình | 4 | `inpr140285-nhap-mon-lap-trinh` | `MAJOR` | `1` (`FIT`) |
| 12 | `OOPR230279` | Lập trình hướng đối tượng | 3 | `oopr230279-lap-trinh-huong-doi-tuong` | `MAJOR` | `1` (`FIT`) |
| 13 | `DASA230179` | Cấu trúc dữ liệu và giải thuật | 3 | `dasa230179-cau-truc-du-lieu-giai-thuat` | `MAJOR` | `1` (`FIT`) |
| 14 | `DBSY240184` | Cơ sở dữ liệu | 4 | `dbsy240184-co-so-du-lieu` | `MAJOR` | `1` (`FIT`) |
| 15 | `WEPR330479` | Lập trình Web | 3 | `wepr330479-lap-trinh-web` | `MAJOR` | `1` (`FIT`) |
| 16 | `ECOM430984` | Thương mại điện tử | 3 | `ecom430984-thuong-mai-dien-tu` | `MAJOR` | `1` (`FIT`) |
| 17 | `DGED125716` | Hình họa - Vẽ kỹ thuật | 2 | `dged125716-hinh-hoa-ve-ky-thuat` | `MAJOR` | `2` (`FME`) |
| 18 | `FUME130221` | Cơ học cơ sở | 3 | `fume130221-co-hoc-co-so` | `MAJOR` | `2` (`FME`) |
| 19 | `MEMA230720` | Sức bền vật liệu (Cơ khí) | 3 | `mema230720-suc-ben-vat-lieu-co-khi` | `MAJOR` | `2` (`FME`) |
| 20 | `MMCD230323` | Nguyên lý - Chi tiết máy | 3 | `mmcd230323-nguyen-ly-chi-tiet-may` | `MAJOR` | `2` (`FME`) |
| 21 | `ELCI140144` | Mạch điện | 4 | `elci140144-mach-dien` | `MAJOR` | `3` (`FEEE`) |
| 22 | `BAEL340662` | Điện tử cơ bản | 4 | `bael340662-dien-tu-co-ban` | `MAJOR` | `3` (`FEEE`) |
| 23 | `MICR330363` | Vi xử lý | 3 | `micr330363-vi-xu-ly` | `MAJOR` | `3` (`FEEE`) |
| 24 | `ACSY330346` | Hệ thống điều khiển tự động | 3 | `acsy330346-he-thong-dieu-khien-tu-dong` | `MAJOR` | `3` (`FEEE`) |
| 25 | `MATH132701` | Toán kinh tế 1 | 3 | `math132701-toan-kinh-te-1` | `MAJOR` | `4` (`FE`) |
| 26 | `ECON240206` | Kinh tế học | 4 | `econ240206-kinh-te-hoc` | `MAJOR` | `4` (`FE`) |
| 27 | `FUMA230806` | Quản trị học căn bản | 3 | `fuma230806-quan-tri-hoc-can-ban` | `MAJOR` | `4` (`FE`) |
| 28 | `PRAC230407` | Nguyên lý kế toán | 3 | `prac230407-nguyen-ly-ke-toan` | `MAJOR` | `4` (`FE`) |
| 29 | `STMA240121` | Sức bền vật liệu (Xây dựng) | 4 | `stma240121-suc-ben-vat-lieu-xay-dung` | `MAJOR` | `5` (`FCE`) |
| 30 | `RCST240617` | Kết cấu bê tông cốt thép | 4 | `rcst240617-ket-cau-be-tong-cot-thep` | `MAJOR` | `5` (`FCE`) |

---

## 3. Danh mục 7 Điểm hẹn thực tế tại HCMUTE (`meetup_spots`)

Toàn bộ tọa độ `(lat, lng)` dưới đây được đo trực tiếp từ Google Maps vệ tinh khuôn viên **HCMUTE (`01 Võ Văn Ngân` – `Lê Văn Chí`)**, chia thành **3 nhóm `zone_type`** để phục vụ cả **Bản đồ `Leaflet + OSM` (zoom `17`, tâm `10.8518, 106.7718`)** lẫn **Biểu đồ phân tích tỷ lệ thành công theo điểm hẹn** trên Dashboard BI:

| ID | Mã điểm (`code`) | Tên điểm hẹn (`name`) | Tọa độ `lat` | Tọa độ `lng` | Phân nhóm (`zone_type`) | Vai trò trên sàn & Dashboard |
| :-: | :--- | :--- | :---: | :---: | :---: | :--- |
| 1 | `MAIN_GATE` | Cổng chính HCMUTE (Đ. Võ Văn Ngân) | `10.849970` | `106.771598` | `OUTER_GATE` | Điểm cổng ngoài mặt tiền Võ Văn Ngân (tỷ lệ `NO_SHOW` đối chứng cao hơn) |
| 2 | `CENTRAL_HALL` | Trước Tòa nhà Khu Trung tâm | `10.850760` | `106.771891` | `CAMPUS_SAFE` | Điểm hẹn trung tâm dễ nhận diện nhất ngay trục chính |
| 3 | `ZONE_A` | Khu A (gần Trung tâm Đào tạo Ngắn hạn) | `10.851994` | `106.772060` | `CAMPUS_SAFE` | Điểm giao nhận giữa các giờ học khu giảng đường A |
| 4 | `LIB_ZONE_A` | Thư viện Khu A | `10.852629` | `106.772162` | `CAMPUS_SAFE` | Điểm kiểm tra sách yên tĩnh, an toàn nhất (~90% thành công) |
| 5 | `DORM_CS1` | Ký túc xá HCMUTE (Cơ sở 1) | `10.853762` | `106.772366` | `DORM` | Điểm giao dịch buổi tối/cuối tuần cho sinh viên nội trú |
| 6 | `GATE_B` | Cổng Khu B (Đ. Lê Văn Chí) | `10.853393` | `106.773181` | `OUTER_GATE` | Cổng phía đường Lê Văn Chí, gần khu Xưởng Ô tô / Cơ khí |
| 7 | `GATE_C` | Cổng Khu C (gần Last Minute - Võ Văn Ngân) | `10.849820` | `106.770007` | `OUTER_GATE` | Cổng phụ phía tây đường Võ Văn Ngân |

---

## 4. Bộ Hằng số Quy tắc Kinh tế Nội sàn & Giao dịch *(Đã tinh gọn đồng bộ)*

1. **Khởi tạo tài khoản xác thực `.edu.vn` (`STUDENT_VERIFIED`):**
   - `free_post_quota = 3` *(suất đăng tin miễn phí ban đầu)*.
   - `credit_balance = 5` *(cấp `5 Credit` khuyến mãi tân thủ qua bút toán `SIGNUP_BONUS`, đủ trải nghiệm ngay 1 lần Đẩy tin `Paid Boost` hoặc đổi tài liệu nhỏ)*.
   - `trust_score = 100` *(thang `0–100`, trừ điểm khi bom kèo `NO_SHOW`)*.
2. **Quy tắc Credit, Viral Loop & Chống cày nick ảo (`credit_ledger` append-only):**
   - **Viral Loop (`?ref=...`):** Khi người được mời xác thực OTP `.edu.vn` thành công và **khác IP** với người mời (`EDU_VERIFIED`), người mời nhận **`+1 Credit`** (`REFERRAL_BONUS`), **giới hạn trần tối đa `10 lượt/tài khoản`** để chống spam cày nick ảo lấy đồ thật. Trùng IP đáng ngờ bị đánh dấu `REJECTED_FRAUD` & ghi `audit_logs`.
   - **Đẩy tin (`Paid Boost`):** Tốn **`5 Credit`** (`BOOST_SPEND`) để đưa tin lên top đầu trang mã học phần.
   - **Giao dịch đổi chéo (`CREDIT_SWAP`):** Người mua bị khóa tạm (`ESCROW_LOCK -credit`) và chỉ cộng vào ví người bán (`RELEASE +credit`) khi cả hai gặp mặt **quét QR bàn giao** thành công.
3. **Phương thức Giao dịch & Ngưỡng An toàn (`orders`):**
   - Hỗ trợ: **`VND_QR`** (VietQR Sandbox giữ tiền hộ Escrow, **`TTL = 15 phút`**), **`VND_CASH_MEETUP`** (gặp 1–1 đưa tiền mặt trực tiếp rồi quét QR), **`CREDIT_SWAP`** (khóa/nhả Credit), và **`BARTER_1_1`** (đổi ngang). Mọi hình thức đều phải **đặt đơn trên Web trước** rồi mới gặp mặt quét QR (đạt chuẩn OECD 2025).
   - **Đăng tin:** Trừ `1` vào `free_post_quota`, sản phẩm vật lý `quantity = 1`, `status = 'ACTIVE'` *(đã bỏ Chat nội bộ để tinh gọn; không cho upload PDF)*.
   - **Khóa nguyên tử đơn hàng:** `BEGIN IMMEDIATE` + `UPDATE listings SET status = 'RESERVED' WHERE id = ? AND status = 'ACTIVE'` *(nếu `changes === 0` trả `409 Conflict`)*.
   - **Chế tài bom kèo (`NO_SHOW`):** Hủy đơn, ghi bút toán `REFUND` nếu đã khóa Credit/tiền, trừ **`-15 trust_score`** vào bên vi phạm.
   - **Kiểm duyệt Admin tối giản:** 1 nút **`Ẩn / Gỡ tin`** chuyển `listings.status = 'HIDDEN'` và ghi 1 dòng vào `audit_logs`.
