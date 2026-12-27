# Cấu trúc Mục lục Báo cáo Chuẩn nhất cho Đồ án Campus C2C (Đề tài B5)

Tài liệu này chuẩn hóa khung mục lục báo cáo dành riêng cho học phần **Thương mại điện tử (`ECOM430984`)** tại **Khoa CNTT – HCMUTE**, được xây dựng bằng cách đối chiếu giữa:
1. Quy chuẩn bắt buộc trong [ĐỒ ÁN CUỐI KỲ môn TMĐT.pdf](file:///E:/TMDTT/docs/%C4%90O%CC%82%CC%80%20A%CC%81N%20CUO%CC%82%CC%81I%20KY%CC%80%20mo%CC%82n%20TM%C4%90T.pdf) và [DANH SÁCH ĐỀ TÀI CUỐI MÔN TMĐT (1).pdf](file:///E:/TMDTT/docs/DANH%20SA%CC%81CH%20%C4%90E%CC%82%CC%80%20TA%CC%80I%20CUO%CC%82%CC%81I%20MO%CC%82N%20TM%C4%90T%20%281%29.pdf);
2. Bài giảng [TMDT_CHUONG1.pdf](file:///E:/TMDTT/docs/TMDT_CHUONG1.pdf), [TMDT_Chuong2.pdf](file:///E:/TMDTT/docs/TMDT_Chuong2.pdf), [TMDT_Chuong3.pdf](file:///E:/TMDTT/docs/TMDT_Chuong3.pdf) cùng 2 giáo trình [E-Business-and-E-Commerce-Management-Strategy.pdf](file:///E:/TMDTT/docs/E-Business-and-E-Commerce-Management-Strategy.pdf) (Chaffey) và [ecom-schneider.pdf](file:///E:/TMDTT/docs/ecom-schneider.pdf) (Schneider);
3. Quy chuẩn hình thức văn bản của **Khoa CNTT HCMUTE**, quy định liêm chính học thuật theo **Quyết định `1047/QĐ-ĐHCNKT`**, và toàn bộ thiết kế đã khóa tại [buoc1_master_data_hcmute.md](file:///E:/TMDTT/design/buoc1_master_data_hcmute.md), [buoc2_thiet_ke_csdl_va_seed.md](file:///E:/TMDTT/design/buoc2_thiet_ke_csdl_va_seed.md) & [buoc3_luong_nghiep_vu_va_state_machine.md](file:///E:/TMDTT/design/buoc3_luong_nghiep_vu_va_state_machine.md).

---

## 1. Tại sao KHÔNG nên chép nguyên mẫu Mục lục 5–6 chương trên mạng?

Qua khảo sát các mẫu báo cáo đồ án CNTT/TMĐT các khóa trước trên Studocu và Scribd, đa phần đi theo khung đồ án Lập trình Web 5–6 chương (*Tổng quan $\rightarrow$ Lý thuyết $\rightarrow$ Phân tích thiết kế $\rightarrow$ Cài đặt $\rightarrow$ Kiểm thử $\rightarrow$ Kết luận*). Nếu áp dụng nguyên khung này cho môn `ECOM430984`, nhóm sẽ **trực tiếp mất điểm ở 3 yêu cầu bắt buộc**:
- Thiếu hẳn **Chương 5 (Tiếp thị số & Phát triển Traffic)** — nơi chấm Technical SEO, Schema Markup, Lighthouse, 2+ cơ chế Digital Marketing và Event Tracking UTM.
- Thiếu hẳn **Chương 6 (Dashboard Tương tác Dữ liệu Trực quan)** — nơi chấm 4–5+ biểu đồ tương tác (Cross-filtering/Drill-down), dữ liệu mô phỏng 3–6 tháng và giám sát an toàn vận hành.
- Thiếu **Bảng tóm tắt 5 thành phần**, **Kiểm thử bảo mật thực chiến**, **Scorecard 5 bước** và đặt **Tài liệu tham khảo đúng chuẩn IEEE** thành Chương 8 theo cấu trúc đề ra.

Do đó, cấu trúc chuẩn nhất phải tuân thủ **khung 8 chương chính thức** của đề môn, lồng ghép chuẩn mục lục học thuật của Khoa CNTT HCMUTE và tách rõ nội dung **Kết luận – Hướng phát triển** vào cuối Chương 7.

---

## 2. Quy chuẩn Hình thức & Liêm chính Học thuật (HCMUTE + QĐ 1047/QĐ-ĐHCNKT)

Trước khi soạn thảo trên Word (nên dùng *Multilevel List* và *Captions* tự động), cần khóa các thông số sau:

| Thành phần | Quy chuẩn áp dụng |
| :--- | :--- |
| **Độ dài tối thiểu** | **$\ge 40$ trang nội dung chính** (từ Chương 1 đến hết Chương 8; **KHÔNG tính** các trang Mở đầu, Mục lục, Phụ lục code). |
| **Khổ giấy & Canh lề** | Khổ A4 in 1 mặt; Lề trái `3.0–3.5 cm` (chừa đóng gáy), Lề phải `2.0 cm`, Lề trên `2.5 cm`, Lề dưới `2.5 cm`. |
| **Font & Dãn dòng** | Unicode **Times New Roman**; nội dung chính cỡ **`13 pt`**, dãn dòng **`1.5 lines`**, đoạn cách nhau `6 pt`, căn đều 2 bên (`Justified`). |
| **Phân cấp Tiêu đề** | **Tên Chương:** `14 pt` IN HOA, Đậm, căn giữa; **Mục `X.Y`:** `13 pt` IN HOA, Đậm, căn trái; **Tiểu mục `X.Y.Z`:** `13 pt` Thường, Đậm, căn trái. |
| **Đánh số trang** | Phần mở đầu (Lời cảm ơn $\rightarrow$ Danh mục hình vẽ): số La Mã thường (`i, ii, iii...`); Từ **Chương 1** trở đi: số Ả Rập (`1, 2, 3...`). |
| **Hình vẽ & Bảng biểu** | **Tên Bảng** đặt **phía trên bảng** (`Bảng 3.1. ...`, cỡ `11–12 pt`, đậm); **Tên Hình** đặt **phía dưới hình** (`Hình 3.1. ...`, cỡ `11–12 pt`, nghiêng/đậm, căn giữa). |
| **Chống đạo văn (`1047/QĐ-ĐHCNKT`)** | Quy định ngày 14/03/2022 về liêm chính học thuật: sinh viên tự viết bằng văn phong nhóm, có cam kết nguyên tác (kiểm tra trùng lặp Turnitin nếu được yêu cầu), mọi hình ảnh/số liệu/khái niệm tham khảo đều phải trích nguồn. |
| **Trích dẫn IEEE** | Đặt số trong ngoặc vuông `[1]`, `[2]` hoặc `[1]–[3]` theo **đúng thứ tự xuất hiện lần đầu** trong văn bản (KHÔNG viết kiểu `(Chaffey, 2009)` của APA và KHÔNG xếp danh mục cuối theo bảng chữ cái). |

---

## 3. Mục lục Chi tiết Chuẩn Nhất cho Đề tài B5 (Dự kiến ~50 trang nội dung chính)

*Công nghệ tham chiếu trong mục lục: Monorepo **Next.js (App Router, SSR) + Node.js/Express.js + SQLite (WAL) + Apache ECharts + Leaflet/OpenStreetMap**.*

### PHẦN MỞ ĐẦU *(Đánh số trang `i, ii, iii...` — Không tính vào mốc 40 trang)*
- Trang bìa chính & Trang phụ bìa *(theo mẫu Khoa CNTT – HCMUTE)*
- Phiếu nhận xét của Giảng viên hướng dẫn *(nếu có theo biểu mẫu nộp)*
- Bản cam kết Liêm chính học thuật & Tuân thủ Quy định `1047/QĐ-ĐHCNKT`
- Lời cảm ơn
- Tóm tắt đồ án (*Abstract* tiếng Việt / tiếng Anh ngắn gọn)
- Bảng phân công nhiệm vụ & Đóng góp thành viên (`SV1 – SV2 – SV3`)
- Mục lục *(tạo tự động từ Word Heading)*
- Danh mục các từ viết tắt *(C2C, O2O, OECD, SOSTAC, OVP, SEO, SSR, ACID, TTL, JWT, HMAC, KPI, BI, AOV, CAC, ROAS, CSAT, NPS, WCAG, OWASP...)*
- Danh mục các bảng biểu *(16 bảng)*
- Danh mục các hình vẽ & sơ đồ *(26 hình)*

---

### CHƯƠNG 1: GIỚI THIỆU ĐỀ TÀI *(Dự kiến: 4–5 trang | Phụ trách: Cả nhóm)*
- **1.1. Bối cảnh thực tế và Lý do chọn đề tài**
  - Thực trạng lãng phí giáo trình/thiết bị học tập theo học kỳ và rủi ro lừa đảo, bom kèo khi sinh viên tự mua bán trên nhóm mạng xã hội.
  - Xu hướng *Recommerce* (tái thương mại) trong sinh viên năm 2025–2026 và nhu cầu khép kín tin cậy trong khuôn viên trường (`.edu.vn`).
- **1.2. Xác định chính xác Mô hình TMĐT & Chuỗi giá trị** *(Yêu cầu 1)*
  - Định vị mô hình giao dịch: **Closed-Campus C2C Recommerce kết hợp O2O Meetup** (lập luận tuân thủ định nghĩa **OECD 2025** cho cả hai kịch bản thanh toán trước hay trả tiền mặt 1–1 tại trường vì mọi giao dịch đều đi qua đơn hàng chính thức trên Web).
  - Định vị mô hình doanh thu & động lực tăng trưởng: **Freemium / "Free for Many, Fee for a Few"** (cấp sẵn `3` lượt đăng miễn phí & `5 Credit` tân thủ để mồi vòng quay, thưởng `+1 Credit` khi mời bạn `.edu.vn`, thu phí `5 Credit` với tính năng đẩy tin `Paid Boost`).
- **1.3. Quy trình Giao dịch Cốt lõi của Hệ thống**
  - Mô tả luồng khép kín *(tinh gọn không cần chat nội bộ rời rạc)*: *Thu hút (SEO/Viral/UTM) $\rightarrow$ Tìm theo 30 Mã học phần & 7 Điểm hẹn bản đồ $\rightarrow$ Đặt giữ chỗ (`TTL 15 phút` cho VietQR, khóa `ESCROW_LOCK` cho Credit, hoặc hẹn tiền mặt 1–1) $\rightarrow$ Gặp mặt quét QR bàn giao tại điểm hẹn $\rightarrow$ Hậu mãi & Phân tích BI*.
- **1.4. Bảng tóm tắt Định nghĩa Hệ thống (5 Thành phần)** *(Bắt buộc)*
- **1.5. Mục tiêu, Đối tượng, Phạm vi nghiên cứu và Tổ chức thực hiện**
  - Mục tiêu nghiệp vụ, kỹ thuật, tiếp thị số và phân tích BI.
  - Đối tượng (`Guest`, `Student .edu.vn`, `Admin`) và Phạm vi dữ liệu 1 học kỳ (**20 tuần, 5 Khoa, 30 Mã học phần, 7 Điểm hẹn** tại HCMUTE).
  - Kế hoạch thực hiện & Phân công vai trò `SV1 – SV2 – SV3`.
- **1.6. Cấu trúc báo cáo**
- *Hình/Bảng cần có:* `Hình 1.1` Chuỗi giá trị & vòng đời 6 bước giao dịch Campus C2C; `Bảng 1.1` Tóm tắt 5 thành phần Đề tài B5; `Bảng 1.2` Kế hoạch & Phân công công việc nhóm.

---

### CHƯƠNG 2: TỔNG QUAN LÝ THUYẾT & CƠ SỞ CÔNG NGHỆ *(Dự kiến: 6–7 trang | Phụ trách: SV1 + SV2)*
- **2.1. Cơ sở lý thuyết về Thương mại điện tử C2C & Kinh tế học Nền tảng**
  - *E-Commerce vs E-Business* (*buy-side* / *sell-side*) và phân biệt **Mô hình giao dịch** với **Mô hình doanh thu** (Schneider Ch. 1, 3; Chaffey Ch. 1, 2).
  - **Chi phí giao dịch (*Transaction Costs*)**, **Hiệu ứng mạng lưới (*Network Effects*)**, và kinh tế học **"Free for Many, Fee for a Few"** (Schneider Ch. 1, 3).
  - Bài toán **Niềm tin & Ký quỹ (*Trust & Escrow*)** trên sàn C2C và nguyên tắc kiểm soát cung tiền Credit: tách bạch `free_post_quota` (mặc định `3`) khỏi sổ cái `credit_ledger` (`SIGNUP_BONUS +5`, `REFERRAL_BONUS +1` trần tối đa `10` lượt khác IP, `BOOST_SPEND -5`, `ESCROW_LOCK`) để chống cày nick ảo lấy sách thật (Schneider Ch. 6).
- **2.2. Lý thuyết Quản trị Hệ thống, Tiếp thị số & Thiết kế để Phân tích**
  - **Online Marketplace Map** & **Khung hoạch định SOSTAC™ – 5Ss** trong tiếp thị số (Chaffey Ch. 2, 8).
  - **Phễu chuyển đổi (*Funnel Model*)** & **Viral Marketing** (Schneider Ch. 4).
  - **Design for Analysis (DFA)**, **TIMITI** và Chu trình đo lường hiệu suất 4 bước phục vụ quản trị BI (Chaffey Ch. 12).
- **2.3. Tiêu chuẩn Chất lượng, An toàn Bảo mật & Pháp lý Việt Nam 2023–2026**
  - Chuẩn chất lượng **ISO/IEC 25010:2023**, **Core Web Vitals** (`LCP`, `INP`, `CLS`), khả năng tiếp cận **WCAG 2.2** và **OWASP Top 10:2025 / ASVS 5.0.0**.
  - Khung pháp lý VN áp dụng cho sàn C2C nội bộ: *Luật Giao dịch điện tử `20/2023/QH15`* (chứng từ & chữ ký số), *Luật Bảo vệ dữ liệu cá nhân `91/2025/QH15`* (ẩn PII người bán/mua), *Luật TMĐT `122/2025/QH15` & Nghị định `248/2026/NĐ-CP`*, và quy định **Sở hữu trí tuệ** (cơ sở để hệ thống chặn upload tệp `.pdf`/`.zip` ngay ở API đăng tin và trang bị nút `Ẩn / Gỡ tin` cho Admin).
- **2.4. Khảo sát các Hệ thống Hiện hữu & Nghiên cứu Liên quan**
  - Phân tích ưu/nhược điểm của Chợ Tốt, Hội nhóm Facebook sinh viên và tham khảo mô hình học thuật sàn Campus (như *KIET MART* — IEEE ICIPTM 2026) để chỉ ra khoảng trống thiết kế (thiếu lọc mã học phần, thiếu bản đồ điểm hẹn an toàn, thiếu sổ cái Credit & BI).
- **2.5. Cơ sở lựa chọn Kiến trúc & Công nghệ cho Dự án**
  - Lý giải lựa chọn Monorepo **Next.js (App Router SSR) + Node.js/Express.js + SQLite (WAL) + Apache ECharts + Leaflet/OSM** bám theo nguyên lý **3-tier Thin Client** (Chaffey Ch. 11) và tối ưu trọng tâm cho môn TMĐT.
- *Hình/Bảng cần có:* `Hình 2.1` Online Marketplace Map cho Campus C2C; `Hình 2.2` Kiến trúc 3 tầng Thin-Client ánh xạ sang Next.js/Express/SQLite; `Bảng 2.1` Đối chiếu chuẩn kỹ thuật & pháp lý áp dụng; `Bảng 2.2` So sánh các nền tảng C2C hiện có với hệ thống đề xuất.

---

### CHƯƠNG 3: PHÂN TÍCH & THIẾT KẾ HỆ THỐNG *(Dự kiến: 10–12 trang | Phụ trách: SV1 + SV3)*
- **3.1. Xác định Yêu cầu Hệ thống**
  - *3.1.1. Yêu cầu chức năng theo từng Actor* (`Guest`, `Student .edu.vn` ở vai trò Người mua & Người bán, `Admin`).
  - *3.1.2. Yêu cầu phi chức năng định lượng* (theo ISO/IEC 25010:2023: Hiệu năng `LCP`, `p95 latency`; Độ tin cậy; Bảo mật; Khả dụng WCAG 2.2).
- **3.2. Mô hình hóa Quy trình Nghiệp vụ & State Machine Đơn hàng**
  - *3.2.1. Sơ đồ Ca sử dụng (Use Case Diagram)* tổng quát cho 3 Actor (`Guest`, `Student .edu.vn`, `Admin`) và đặc tả các ca sử dụng trọng tâm (Đặt đơn giữ chỗ `VND_QR`/`VND_CASH_MEETUP`/`CREDIT_SWAP`, Đẩy tin `5 Credit`, Mời bạn `+1 Credit`, Quét QR bàn giao, `Ẩn / Gỡ tin`).
  - *3.2.2. Sơ đồ Hoạt động (Activity Diagram 3 làn) & Tuần tự (Sequence Diagram)* cho luồng đăng tin chuẩn hóa và đặt đơn giữ hàng (`quantity = 1`) thanh toán/ký quỹ.
  - *3.2.3. 5 Bước kiểm tra Checkout trên Server, State Machine Đơn hàng & 4 Kịch bản Ngoại lệ thiết kế trước:* hết hàng đồng thời (`409 Conflict`), hết hạn giữ chỗ thanh toán `VND_QR` (`TTL = 15 phút` $\rightarrow$ mở lại tin), bom kèo (`NO_SHOW -15 trust_score`), và sai tình trạng sách tại điểm hẹn (`CONDITION_MISMATCH` $\rightarrow$ `DISPUTED`) / Admin ẩn tin (`ADMIN_HIDDEN`).
- **3.3. Thiết kế Kiến trúc Hệ thống 5 tầng**
  - Phân lớp: *Client (Next.js SSR/UI) $\rightarrow$ Gateway/Middleware (Auth, Rate Limit, CORS/Helmet) $\rightarrow$ Business Logic (Express Services) $\rightarrow$ Data Layer (SQLite WAL) $\rightarrow$ External Ecosystem (SMTP OTP, VietQR Sandbox, OSM Tiles)*.
- **3.4. Thiết kế Cơ sở Dữ liệu (`SQLite` 12 bảng) & Mô tả Bộ dữ liệu 20 tuần** *(Yêu cầu 2 — trọng tâm)*
  - *3.4.1. Phân tách 3 tầng dữ liệu (tinh gọn 12 bảng, không có bảng Chat `messages`):* Master Data (`faculties`, `courses`, `meetup_spots`, `users`, `listings`), Transactional Data (`orders`, `payment_transactions`, `credit_ledger`), Behavior & Security Logs (`events`, `referrals`, `reviews`, `audit_logs`).
  - *3.4.2. Sơ đồ Thực thể Kết hợp (ERD 12 bảng) & Đặc tả từ điển dữ liệu:* nhấn mạnh `users.credit_balance DEFAULT 5`, `orders.payment_method` gồm `VND_QR`, `VND_CASH_MEETUP`, `CREDIT_SWAP`, `BARTER_1_1`, và `credit_ledger` với `SIGNUP_BONUS`, `REFERRAL_BONUS`, `BOOST_SPEND`, `ESCROW_LOCK`, `RELEASE`, `REFUND`.
  - *3.4.3. Phương pháp Sinh dữ liệu Mô phỏng 1 Học kỳ (20 tuần):* Nguồn tham khảo kịch bản, quy luật mùa vụ học kỳ (Tuần 1–3, Tuần 7–9, Tuần 14–16, Tuần 17–20), ràng buộc nhất quán dữ liệu và dữ liệu bất thường có chủ đích cho Audit Log.
  - *3.4.4. Thống kê mô tả bộ dữ liệu:* Số bản ghi thực tế (`~100` tin đăng, `~400` đơn hàng, `6.500+` event logs), phân bố theo **5 Khoa**, **30 Học phần**, **7 Điểm hẹn**, phương thức thanh toán (`VND_QR`, `VND_CASH_MEETUP`, `CREDIT_SWAP`, `BARTER_1_1`), trạng thái đơn và nguồn UTM.
- **3.5. Thiết kế Giao diện Người dùng (UI/UX), Site Map & Permission Design**
  - Site Map tổng thể, Wireframe các màn hình cốt lõi (Trang chủ, Trang Mã học phần, Chi tiết sản phẩm + 7 điểm hẹn Map, Checkout 15 phút, Dashboard BI) và thiết kế phân quyền vị trí khi user từ chối GPS.
- *Hình/Bảng cần có:* `Hình 3.1` Use Case tổng quát; `Hình 3.2` Activity Diagram 3 làn; `Hình 3.3` Sequence Diagram khóa nguyên tử `quantity = 1` & thanh toán/ký quỹ; `Hình 3.4` State Machine đơn hàng & nhánh ngoại lệ; `Hình 3.5` Kiến trúc hệ thống 5 tầng; `Hình 3.6` Sơ đồ ERD 12 bảng; `Hình 3.7` Site Map chuẩn SEO & Wireframe màn hình chi tiết tin đăng; `Bảng 3.1` Chỉ tiêu phi chức năng định lượng; `Bảng 3.2` Từ điển dữ liệu 12 bảng; `Bảng 3.3` Thống kê mô tả bộ dữ liệu 20 tuần.

---

### CHƯƠNG 4: XÂY DỰNG HỆ THỐNG & TÍCH HỢP DỊCH VỤ *(Dự kiến: 9–10 trang | Phụ trách: SV1 + SV2)*
- **4.1. Tổ chức Dự án Monorepo & Hiện thực hóa Nghiệp vụ Cốt lõi**
  - Cấu trúc thư mục `frontend/` (Next.js) và `backend/` (Express + `better-sqlite3` WAL).
  - Mô tả **thuật toán/luồng xử lý cốt lõi** *(bắt buộc)*:
    1. Cơ chế khóa nguyên tử `BEGIN IMMEDIATE` chống 2 người mua cùng 1 cuốn sách (`quantity = 1`).
    2. Cơ chế **Sổ cái `credit_ledger`** (append-only: `SIGNUP_BONUS +5`, `REFERRAL_BONUS +1`, `BOOST_SPEND -5`, `ESCROW_LOCK` $\rightarrow$ `RELEASE`/`REFUND`, không sửa trực tiếp số dư) & 5 bước kiểm tra Checkout trên Server (gồm cơ chế đếm ngược giữ chỗ `15 phút`).
- **4.2. Tích hợp 4 Dịch vụ Hỗ trợ TMĐT Đặc thù** *(Yêu cầu 3)*
  - *4.2.1. Dịch vụ Xác thực `.edu.vn` qua OTP & Kiểm soát nội dung Đăng tin/Đánh giá:* Validate domain ở server, gửi OTP qua `nodemailer` (kèm cấp `5 Credit` `SIGNUP_BONUS`), chặn tệp `.pdf`/`.zip` ngay ở API đăng tin, làm sạch nội dung `description`/`comment` chống XSS và tinh gọn luồng hẹn gặp trực tiếp qua đơn hàng (không dùng chat rời rạc).
  - *4.2.2. Dịch vụ Thanh toán Đa phương thức (`VietQR Sandbox` TTL 15 phút, `VND_CASH_MEETUP` 1–1 & `Credit Swap`):* Sinh payload VietQR, cơ chế Webhook/Callback kiểm tra chữ ký **HMAC-SHA256**, đối chiếu số tiền và chống xử lý trùng bằng **`idempotency_key`**.
  - *4.2.3. Dịch vụ Chứng từ điện tử PDF & QR Bàn giao ký số:* Xuất biên nhận PDF (`pdfkit`) và sinh mã QR bàn giao (`qrcode`) chứa payload ký HMAC cho cả 3 hình thức (`VND_QR`, `VND_CASH_MEETUP`, `CREDIT_SWAP`) để đối chiếu xác thực khi gặp 1–1 tại điểm hẹn.
  - *4.2.4. Dịch vụ Bản đồ Campus/KTX (`Leaflet + OpenStreetMap`):* Hiển thị chính xác **7 điểm hẹn an toàn** quanh HCMUTE kèm tọa độ thật (`CAMPUS_SAFE`, `DORM`, `OUTER_GATE`), tính khoảng cách Haversine và fallback mượt khi không cấp quyền GPS.
- **4.3. Cài đặt Thực tế các Cơ chế An toàn & Bảo mật Hệ thống**
  - Băm mật khẩu (`bcryptjs`), JWT lưu trong `HttpOnly` cookie, middleware kiểm tra quyền sở hữu chống **IDOR** trên API đơn hàng/biên nhận.
  - Prepared Statements chống **SQL Injection**, `sanitize-html`/escaping/CSP chống **Stored XSS**, `helmet`, `express-rate-limit` cho OTP/Login/Referral, ẩn PII công khai theo Luật `91/2025/QH15`, nút **`Ẩn / Gỡ tin`** của Admin (`listings.status = 'HIDDEN'`) và ghi **`audit_logs`** (`LISTING_HIDDEN`).
- **4.4. Kết quả Hiện thực Giao diện Web & Quản trị**
  - Minh họa ảnh chụp sắc nét trên Desktop & Mobile (Responsive): Trang danh mục 30 mã học phần, Chi tiết sản phẩm kèm bản đồ 7 điểm hẹn & uy tín `.edu.vn`, Màn hình Checkout đa phương thức (VietQR 15p / Tiền mặt 1–1 / Credit Swap), Biên nhận PDF + QR bàn giao và Giao diện Admin xử lý tranh chấp/`Ẩn tin`.
- *Hình/Bảng cần có:* `Hình 4.1` Lưu đồ khóa nguyên tử `quantity = 1` & sổ cái `credit_ledger`; `Hình 4.2` Lưu đồ xác thực `HMAC-SHA256` & `idempotency_key`; `Hình 4.3–4.6` Ảnh chụp giao diện thật (Trang chủ/Mobile, Chi tiết + Map 7 điểm hẹn, Checkout VietQR/Tiền mặt 1–1/Credit, Biên nhận PDF + QR & Admin); `Bảng 4.1` Ma trận phân quyền RBAC & ánh xạ các biện pháp OWASP Top 10:2025.

---

### CHƯƠNG 5: TRIỂN KHAI TIẾP THỊ SỐ & PHÁT TRIỂN TRAFFIC *(Dự kiến: 5–6 trang | Phụ trách: SV2)*
- **5.1. Hoạch định Chiến dịch Tiếp thị số theo Khung SOSTAC™**
  - Phân tích **OVP** (mua đúng giáo trình theo mã học phần tại HCMUTE, phí ship $0$đ, tặng `5 Credit` khởi đầu), mục tiêu 5Ss và lịch triển khai theo nhịp học kỳ (đầu kỳ tuần 1–3, cuối kỳ tuần 14–16).
- **5.2. Triển khai Technical SEO & On-page SEO trên Next.js SSR**
  - Tại sao dùng Next.js SSR để Googlebot và Open Graph Facebook/Zalo đọc ngay HTML hoàn chỉnh.
  - Cấu trúc URL chuẩn (`/mon-hoc/[ma-hoc-phan]`, `/tin-dang/[slug]`), thẻ `Meta Title/Description`, `Open Graph`, `canonical`, file động `robots.txt` và `sitemap.xml`.
  - Cài đặt **JSON-LD Schema Markup** (`Product` với `itemCondition`, `price`, `availability`; `AggregateRating`; `BreadcrumbList`).
- **5.3. Xây dựng Thực tế 2+ Cơ chế Tiếp thị số Đặc thù** *(Yêu cầu 4)*
  - *Cơ chế 1 — Viral Loop Nội sàn:* Link mời bạn cùng khoa `?ref=...&utm_source=viral_loop`, thưởng **`+1 Credit`** (`REFERRAL_BONUS`) sau khi người được mời xác thực OTP `.edu.vn` và **khác IP**; kiểm tra chống tự mời, giới hạn trần **`10 lượt/tài khoản`** (`REJECTED_FRAUD` nếu trùng IP) và tính **Hệ số lan tỏa ($K$-factor)**.
  - *Cơ chế 2 — Landing Page Chiến dịch Đầu học kỳ + Đẩy tin trả phí (`Paid Boost` = `5 Credit`):* Trang đích theo Khoa gắn tham số UTM, kết hợp tính năng Paid Boost dùng `5 Credit` (từ gói tân thủ `SIGNUP_BONUS` hoặc điểm thưởng mời bạn) để đưa tin lên đầu danh sách.
  - *(Tùy chọn bổ sung)* Email tự động nhắc đơn/hết hạn giữ chỗ 15 phút.
- **5.4. Hệ thống Event Tracking & Đo lường Hiệu quả Kênh Traffic**
  - Cơ chế lưu giữ `session_id` + `utm_source` + `utm_medium` + `utm_campaign` + `device_type` từ lúc truy cập đến lúc hoàn tất đơn hàng (tránh rớt attribution).
  - So sánh hiệu quả từng nguồn traffic (`Organic SEO`, `Viral Loop`, `Social Group Khoa`, `Direct`) ra lượt đăng ký và đơn hàng thực tế.
- *Hình/Bảng cần có:* `Bảng 5.1` Kế hoạch SOSTAC™ & Bộ từ khóa SEO theo 5 Khoa; `Hình 5.1` Bằng chứng thẻ Meta, Open Graph, JSON-LD Schema & `sitemap.xml`; `Hình 5.2` Giao diện Landing Page đầu kỳ & Cơ chế chia sẻ Viral Loop (`+1 Credit`, max 10); `Hình 5.3` Chuỗi log `events` gắn Session ID & UTM; `Bảng 5.2` Thống kê chuyển đổi Traffic $\rightarrow$ Đơn hàng theo kênh UTM.

---

### CHƯƠNG 6: XÂY DỰNG DASHBOARD TƯƠNG TÁC DỮ LIỆU TRỰC QUAN *(Dự kiến: 7–8 trang | Phụ trách: SV3)*
- **6.1. Thiết kế Pipeline Tổng hợp Dữ liệu & Hệ thống KPI Chuẩn Môn học**
  - Luồng truy vấn trực tiếp từ **SQLite** qua các API `/api/analytics/*` lên **Apache ECharts** (không hardcode dữ liệu tĩnh).
  - Định nghĩa và công thức tính bộ **6 nhóm KPI** chuẩn theo [TMDT_Chuong3.pdf](file:///E:/TMDTT/docs/TMDT_Chuong3.pdf): Kinh doanh (`Net Revenue` tách VND/Credit, `AOV`, `Conversion Rate`), Marketing (`CAC`, `ROAS`, `Repeat Purchase Rate`, `$K$-factor`), Giao dịch (`Cart/Deal Abandonment Rate`, `Payment Success Rate`), Vận hành O2O (`Order Cycle Time`, `Meetup Success Rate`), Kỹ thuật (`Uptime`, `p95 Latency`, `Error Rate`), và Khách hàng (`CSAT`, `NPS`, `Dispute Rate`).
- **6.2. Thiết kế Chi tiết Hệ thống 5 Biểu đồ Trực quan Đa dạng** *(Yêu cầu 5)*
  1. **Heatmap (ECharts):** Nhu cầu tìm kiếm/giao dịch Giáo trình theo **20 Tuần học kỳ $\times$ 30 Mã học phần / 5 Khoa**.
  2. **Network Graph (ECharts):** Mạng lưới trao đổi sách/thiết bị giữa **5 Khoa (`FIT, FME, FEEE, FE, FCE`)** (trực quan hóa hiệu ứng mạng lưới của môn đại cương vs chuyên ngành).
  3. **Bản đồ 7 Điểm hẹn Campus HCMUTE (Leaflet/ECharts Geo):** Tỷ lệ bàn giao thành công vs `NO_SHOW` tại từng điểm hẹn (`CAMPUS_SAFE`, `DORM`, `OUTER_GATE`).
  4. **Funnel & Time-series Dual-axis (ECharts):** Phễu chuyển đổi 5 bước theo kênh UTM và xu hướng **Doanh thu VND vs Vòng quay Credit** theo tuần.
  5. **Khu vực Giám sát An toàn Vận hành:** Thống kê theo thời gian thực các sự kiện từ `audit_logs` & `referrals` (lỗi callback thanh toán, đăng nhập sai/domain không hợp lệ, `LISTING_HIDDEN`, `RACE_CONDITION_BLOCKED`, gian lận referral `REJECTED_FRAUD`).
- **6.3. Hiện thực hóa Tính năng Tương tác (Interactive BI)**
  - Bộ lọc động toàn cục (*Khoảng tuần 1–20, 5 Khoa, Danh mục sản phẩm, Hình thức `VND_QR`/`VND_CASH_MEETUP`/`CREDIT_SWAP`, Kênh UTM*).
  - **Cross-filtering** (bấm vào một Khoa trên Network Graph hoặc 1 tuần trên Heatmap để lọc đồng bộ các biểu đồ còn lại), **Drill-down** (từ tổng quan xuống danh sách mã môn/đơn hàng chi tiết) và **Tooltip đa chiều**.
- **6.4. Chẩn đoán Hiệu suất & Kiến nghị Hành động Kinh doanh (*TIMITI & DFA*)**
  - Trình bày 3–4 phát hiện rút ra từ bộ dữ liệu 20 tuần (VD: thiếu cung sách đại cương tuần 1–3, điểm hẹn cổng ngoài `NO_SHOW` cao hơn Thư viện Khu A, kênh Viral có cụm IP spam vượt ngưỡng `10` lượt) kèm **hành động điều chỉnh cụ thể** trên sàn.
- *Hình/Bảng cần có:* `Bảng 6.1` Bộ 6 nhóm KPI và công thức tính toán áp dụng; `Hình 6.1` Toàn cảnh Admin/BI Dashboard; `Hình 6.2` Heatmap 20 tuần & Network Graph 5 Khoa kèm Tooltip đa chiều; `Hình 6.3` Bản đồ tỷ lệ thành công 7 điểm hẹn & Funnel/Time-series VND vs Credit; `Hình 6.4` Trạng thái Cross-filtering/Drill-down & Khu vực Giám sát An toàn Vận hành; `Bảng 6.2` Tổng hợp Chẩn đoán số liệu 20 tuần & Kiến nghị hành động.

---

### CHƯƠNG 7: KIỂM THỬ, ĐÁNH GIÁ & DEMO HỆ THỐNG *(Dự kiến: 6–7 trang | Phụ trách: Cả nhóm)*
- **7.1. Kiểm thử Chức năng & 4 Kịch bản Ngoại lệ Nghiệp vụ**
  - Phương pháp kiểm thử hộp đen trên luồng C2C (đăng ký `.edu.vn` nhận `5 Credit`, đăng tin, mời bạn `+1 Credit`, đẩy tin `5 Credit`, đặt đơn `VND_QR` giữ chỗ 15p / `VND_CASH_MEETUP` 1–1 / `CREDIT_SWAP`, quét QR bàn giao) và kết quả pass/fail của 4 ngoại lệ thiết kế từ Chương 3.
- **7.2. Kiểm thử An toàn & Bảo mật Thực chiến**
  - Thực nghiệm và chụp ảnh bằng chứng 6 ca tấn công giả lập: *(1) Bypass email `@gmail.com` bằng API, (2) Sửa `price = 0` trong request checkout, (3) Truy cập trái phép đơn/biên nhận người khác (IDOR), (4) Chèn mã `<script>` Stored XSS vào mô tả tin đăng (`listings.description`) / bình luận đánh giá (`reviews.comment`), (5) Gửi đồng thời 2 request mua cùng 1 sản phẩm `quantity = 1`, (6) Gửi lại callback thanh toán cũ (Replay attack)* — kèm bằng chứng log ghi nhận lên khu vực An toàn Dashboard.
- **7.3. Đo kiểm Hiệu năng Web (`Google Lighthouse`) & Độ trễ API (`p95 Latency`)**
  - Ảnh chụp kết quả **Google Lighthouse** (điểm `Performance`, `Accessibility`, `Best Practices`, `SEO` và các chỉ số `LCP`, `INP/TBT`, `CLS`).
  - Kết quả đo tải API (ApacheBench / k6 / Artillery) xác định `p95 latency` và `Error rate` đối chiếu với ngưỡng Chương 3.
- **7.4. Đánh giá Tổng hợp bằng Scorecard 5 bước & Ma trận Rủi ro** *(Theo `TMDT_Chuong3.pdf` slide 33–35)*
  - Lập bảng **Scorecard 5 bước** (*Tiêu chí $\rightarrow$ Trọng số tổng 100% $\rightarrow$ Bằng chứng đo thực tế $\rightarrow$ Điểm thang 1–5 $\rightarrow$ Backlog cải tiến*) và **Ma trận Rủi ro** (*Xác suất $\times$ Tác động* + phương án kiểm soát).
- **7.5. Kịch bản Demo End-to-End, Kết luận & Hướng Phát triển**
  - Đặc tả kịch bản Demo trực tiếp 5 phút từ link UTM/Viral $\rightarrow$ tìm mã môn + bản đồ 7 điểm hẹn $\rightarrow$ đặt đơn (`VND_QR` giữ chỗ 15p / `VND_CASH_MEETUP` 1–1 / `CREDIT_SWAP`) $\rightarrow$ xuất PDF & quét QR bàn giao $\rightarrow$ Dashboard BI nhảy số & Audit Log (kèm thông tin **Video demo HD dự phòng**).
  - Kết luận những kết quả đạt được của đồ án, hạn chế còn tồn tại (thanh toán mới ở mức Sandbox, dữ liệu lịch sử mô phỏng) và hướng phát triển tiếp theo (*AI gợi ý sách theo lộ trình tín chỉ, ví ký quỹ liên kết cổng thanh toán thật, app di động*).
- *Hình/Bảng cần có:* `Bảng 7.1` Kết quả Test Case chức năng & ngoại lệ; `Bảng 7.2` Kết quả kiểm thử bảo mật thực chiến (6 ca); `Hình 7.1` Thực nghiệm chặn tấn công & Audit log Dashboard; `Hình 7.2` Kết quả Google Lighthouse & đo tải độ trễ `p95`; `Bảng 7.3` Đối chiếu hiệu năng Chương 3 & Chương 7; `Bảng 7.4` Thẻ điểm Scorecard 5 bước & Ma trận Rủi ro; `Hình 7.3` Lưu đồ kịch bản Demo End-to-End 5 phút.

---

### CHƯƠNG 8: TÀI LIỆU THAM KHẢO *(Chuẩn IEEE | Dự kiến: 1–2 trang)*
Đánh số `[1], [2], ...` đúng theo thứ tự trích dẫn đầu tiên trong báo cáo. Nhóm tài liệu cốt lõi cần có:
- **Sách & Giáo trình:** Dave Chaffey (*E-Business and E-Commerce Management*, 4th ed., Prentice Hall, 2009); Gary P. Schneider (*Electronic Commerce*, 9th ed., Course Technology, 2010).
- **Bài giảng môn học:** ThS. Đoàn Minh Trí, *Bài giảng môn Thương mại điện tử (ECOM430984) – Chương 1, 2, 3*, Khoa CNTT, Trường ĐH Sư phạm Kỹ thuật TP.HCM, 2026.
- **Bài báo khoa học về Campus C2C:** P. Mishra, P. Vashisth, O. Pathak, M. Wali, and A. Tyagi, *"A Next-Generation Digital Marketplace Framework for Seamless Campus Commerce, Student Collaboration, and Resource Exchange,"* *2026 5th Int. Conf. on Innovative Practices in Technology and Management (ICIPTM)*, IEEE, 2026.
- **Chuẩn quốc tế & Khung pháp lý VN:** `OECD` (2025) định nghĩa giao dịch TMĐT; `ISO/IEC 25010:2023`; `W3C WCAG 2.2`; `OWASP Top 10:2025` & `ASVS 5.0.0`; *Luật Giao dịch điện tử `20/2023/QH15`*, *Luật Bảo vệ dữ liệu cá nhân `91/2025/QH15`*, *Luật TMĐT `122/2025/QH15`*, *Nghị định `248/2026/NĐ-CP`*.

---

### PHỤ LỤC *(Không tính vào mốc 40 trang)*
- **Phụ lục A:** Trích đoạn mã nguồn cốt lõi (*Transaction khóa nguyên tử SQLite `quantity = 1`, hạch toán sổ cái `credit_ledger`, hàm verify HMAC callback & QR bàn giao, Schema JSON-LD Next.js, cấu hình Cross-filter ECharts — chọn lọc đoạn trọng tâm, không in toàn bộ repo*).
- **Phụ lục B:** Hướng dẫn cài đặt môi trường, nạp dữ liệu mẫu 20 tuần và kịch bản vận hành Demo Localhost.

---

## 4. Bảng Phân bổ Số trang Mục tiêu & Lỗi cần tránh

| Chương | Tên chương | Phụ trách chính | Số trang mục tiêu | Tỷ trọng | Số Hình / Bảng |
| :---: | :--- | :--- | :---: | :---: | :---: |
| 1 | Giới thiệu đề tài | Cả nhóm / SV3 | 4 – 5 trang | ~9% | 1 Hình / 2 Bảng |
| 2 | Tổng quan lý thuyết | SV1 + SV2 | 6 – 7 trang | ~13% | 2 Hình / 2 Bảng |
| 3 | Phân tích & Thiết kế hệ thống | SV1 + SV3 | 10 – 12 trang | ~22% | 7 Hình / 3 Bảng |
| 4 | Xây dựng hệ thống & Tích hợp dịch vụ | SV1 + SV2 | 9 – 10 trang | ~19% | 6 Hình / 1 Bảng |
| 5 | Triển khai Tiếp thị số & Phát triển Traffic | SV2 | 5 – 6 trang | ~11% | 3 Hình / 2 Bảng |
| 6 | Xây dựng Dashboard Tương tác Dữ liệu Trực quan | SV3 | 7 – 8 trang | ~15% | 4 Hình / 2 Bảng |
| 7 | Kiểm thử, Đánh giá & Demo hệ thống | Cả nhóm | 6 – 7 trang | ~13% | 3 Hình / 4 Bảng |
| 8 | Tài liệu tham khảo (chuẩn IEEE) | Cả nhóm | 1 – 2 trang | ~3% | 0 Hình / 0 Bảng |
| **Tổng** | **Toàn bộ nội dung chính** | **3 thành viên** | **~48 – 57 trang** | **Vượt chuẩn $\ge 40$ trang an toàn** | **26 Hình / 16 Bảng** |

### 6 Bẫy rớt điểm khi làm Báo cáo cần tránh tuyệt đối
1. **Độn độ dài bằng Mục lục, Phụ lục code hoặc ảnh phóng to quá khổ:** Đề ghi rõ *"tối thiểu 40 trang (không tính mục lục và phụ lục code)"*.
2. **Dùng trích dẫn kiểu APA `(Chaffey, 2009)` thay cho chuẩn IEEE `[1]`:** Dễ bị trừ điểm trình bày Khoa CNTT.
3. **Đặt sai vị trí chú thích Hình/Bảng:** Quy định Khoa CNTT đặt tên **Bảng ở trên**, tên **Hình ở dưới** và đánh số liên tục theo chương (`Bảng 3.1`, `Hình 3.6` ERD, `Hình 4.2`).
4. **Chỉ dán ảnh Code mà không vẽ Lưu đồ / Mô tả thuật toán:** Đề bắt buộc có sơ đồ kiến trúc, luồng dữ liệu và mô tả thuật toán cốt lõi (`Hình 4.1`, `Hình 4.2`).
5. **Viết Chương 6 thành "chú thích trang web Admin":** Không giải thích được công thức KPI, tương tác cross-filter/drill-down và chẩn đoán kinh doanh từ số liệu 20 tuần.
6. **Không đối chiếu kết quả thực nghiệm ở Chương 7 với chỉ tiêu Chương 3:** Đã đặt `LCP ≤ 2.5s`, `SEO ≥ 90`, `p95 < 300ms` ở Chương 3 thì Chương 7 bắt buộc phải có bảng đo thật + ảnh Lighthouse để nghiệm thu.
