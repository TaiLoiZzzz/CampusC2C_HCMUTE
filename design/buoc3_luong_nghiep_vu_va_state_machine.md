# Bước 3: Thiết kế Luồng Nghiệp vụ, State Machine Đơn hàng & 4 Ngoại lệ

Tài liệu thiết kế Bước 3 chi tiết hóa quy trình xử lý nghiệp vụ trên Express Backend theo [TMDT_Chuong3.pdf](file:///E:/TMDTT/docs/TMDT_Chuong3.pdf) (slide 36–43) và Chaffey (Ch. 11, *Workflow & Process Modelling*), đồng bộ hoàn toàn với 12 bảng SQLite tại [buoc2_thiet_ke_csdl_va_seed.md](file:///E:/TMDTT/design/buoc2_thiet_ke_csdl_va_seed.md) và quy tắc đã tinh gọn tại [buoc1_master_data_hcmute.md](file:///E:/TMDTT/design/buoc1_master_data_hcmute.md).

> **Cách vẽ ngay 6 sơ đồ vào thư mục [`hinh_anh_thiet_ke`](file:///E:/TMDTT/hinh_anh_thiet_ke):**
> Copy từng khối mã `mermaid` bên dưới dán vào **[mermaid.live](https://mermaid.live)** (chọn `Theme: default` nền trắng để in A4 sắc nét) rồi bấm **Actions $\rightarrow$ PNG / SVG** lưu đúng tên file gợi ý.

---

## 1. Phân quyền 3 Actor & Sơ đồ Ca sử dụng (`Hình 3.1`)

| Actor | Quyền hạn cốt lõi trên hệ thống | Giới hạn kiểm soát |
| :--- | :--- | :--- |
| **`Guest`** *(Khách chưa đăng nhập)* | Xem trang chủ, tìm kiếm/lọc theo 5 Khoa & 30 Mã học phần, xem bản đồ điểm hẹn, đọc trang chi tiết SEO. | Không xem được email sinh viên; không được đăng tin hay đặt đơn. |
| **`Student (.edu.vn)`** *(Đã xác thực OTP)* | Đăng tin (`-1 free_post_quota`), Đẩy tin `Paid Boost` (`-5 Credit`), mời bạn nhận `+1 Credit`, đặt đơn (`VND_QR`, `VND_CASH_MEETUP`, `CREDIT_SWAP`, `BARTER_1_1`), duyệt đơn bán, quét QR bàn giao, đánh giá CSAT/NPS. | Bị chặn nếu email không phải `.edu.vn`; không tự mua tin của chính mình; tối đa 10 lượt thưởng mời bạn. |
| **`Admin`** *(Quản trị viên)* | Xem **Admin/BI Analytics Dashboard** (5 biểu đồ + Audit Log), phân xử đơn tranh chấp `DISPUTED`, bấm nút **`Ẩn / Gỡ tin`** (`HIDDEN`). | Mọi thao tác quản trị đều ghi dấu `actor_id` vào bảng `audit_logs`. |

### Mã Mermaid cho `Hình 3.1` *(Lưu file: `hinh_3.1_use_case.png`)*
`Caption dưới hình: Hình 3.1. Sơ đồ Ca sử dụng (Use Case Diagram) tổng quát của hệ thống.`

```mermaid
flowchart LR
  G(["Guest"])
  S(["Student (.edu.vn)"])
  A(["Admin"])

  G -.->|Ke thua| S

  subgraph SYS["He thong Campus C2C - HCMUTE"]
    direction TB
    UC1(["Xem va Loc Theo Ma Mon / Ban Do"])
    UC2(["Dang Ky va Xac Thuc OTP .edu.vn"])
    UC3(["Dang Tin va Day Tin Paid Boost"])
    UC4(["Moi Ban Viral Loop (+1 Credit)"])
    UC5(["Dat Don Giu Cho (QR / Credit / Tien Mat 1-1)"])
    UC6(["Quet QR Ban Giao va Danh Gia CSAT/NPS"])
    UC7(["Phan Xu Don Tranh Chap (DISPUTED)"])
    UC8(["An / Go Tin Vi Pham (HIDDEN)"])
    UC9(["Xem Dashboard BI va Giam Sat Audit Logs"])
  end

  G --- UC1
  S --- UC2
  S --- UC3
  S --- UC4
  S --- UC5
  S --- UC6
  A --- UC7
  A --- UC8
  A --- UC9
```

---

## 2. Luồng Hoạt động Tổng thể (`Hình 3.2` — Activity Diagram)

Hệ thống bỏ qua khung chat rời rạc để tập trung vào **3 làn xử lý khép kín**: Người bán đăng bài chuẩn hóa $\rightarrow$ Người mua chọn điểm hẹn & phương thức thanh toán $\rightarrow$ Server khóa sách & sinh QR bàn giao tại trường.

### Mã Mermaid cho `Hình 3.2` *(Lưu file: `hinh_3.2_activity.png`)*
`Caption dưới hình: Hình 3.2. Sơ đồ Hoạt động (Activity Diagram) luồng đăng tin và đặt mua/đổi giáo trình.`

```mermaid
flowchart TD
  subgraph Seller["Nguoi ban (.edu.vn)"]
    S1["Chon Ma hoc phan, Tinh trang va 1 trong 7 Diem hen"]
    S2["Gui form dang tin (khong upload PDF)"]
    S3["Xac nhan lich hen (CONFIRMED)"]
  end

  subgraph Server["He thong Server (Express + SQLite)"]
    B1{"Con free_post_quota > 0?"}
    B2["Tru 1 quota va tao tin ACTIVE (quantity = 1)"]
    B3["Khoa nguyen tu BEGIN IMMEDIATE: RESERVED"]
    B4{"Phuong thuc thanh toan?"}
    B5["Tao VietQR Sandbox (TTL 15 phut) va Verify HMAC"]
    B6["Ghi credit_ledger ESCROW_LOCK"]
    B7["Sinh Bien nhan PDF va QR Ban giao dong HMAC"]
    B8["Cap nhat COMPLETED, SOLD va RELEASE Credit"]
  end

  subgraph Buyer["Nguoi mua (.edu.vn)"]
    M1["Tim kiem theo Ma mon / Xem Ban do Leaflet"]
    M2["Bam Dat giu va Chon Diem hen + Gio gap"]
    M3["Thanh toan QR (hoac Hen tra tien mat 1-1)"]
    M4["Gap 1-1 tai diem hen, kiem sach va Quet QR ban giao"]
    M5["Gui danh gia CSAT va NPS"]
  end

  S1 --> S2 --> B1
  B1 -- "Co" --> B2 --> M1
  B1 -- "Het luot" --> S2
  M1 --> M2 --> B3 --> B4
  B4 -- "VND_QR" --> B5 --> M3 --> S3
  B4 -- "CREDIT_SWAP" --> B6 --> S3
  B4 -- "VND_CASH_MEETUP" --> S3
  S3 --> B7 --> M4 --> B8 --> M5
```

---

## 3. Bảng Chuyển Trạng thái Đơn hàng & 4 Ngoại lệ Bắt buộc

### 3.1. 5 Bước Kiểm tra Bắt buộc trước khi Tạo đơn trên Server *(Slide Ch. 3, trang 39)*
1. Kiểm tra tin đăng tồn tại, `status = 'ACTIVE'`, `quantity = 1`, `buyer_id != seller_id`, cả 2 đã `is_verified = 1`.
2. Kiểm tra `meetup_spot_id` đang hoạt động (`is_active = 1`) và `scheduled_meetup_at` hợp lệ (không nằm ở quá khứ).
3. **Server tự lấy giá** từ `listings` (`price_vnd`, `price_credit`), tuyệt đối bỏ qua mọi trường giá gửi từ Client; nếu `CREDIT_SWAP` thì kiểm tra `users.credit_balance >= price_credit`.
4. Kiểm tra phương thức thanh toán chọn hợp với `listings.trade_mode`.
5. Thực thi `BEGIN IMMEDIATE`, sinh `order_code`, khóa `listings.status = 'RESERVED'`, đặt `expires_at = +15 phút` (nếu là `VND_QR`).

### 3.2. Bảng Chuyển Trạng thái (`State Transition Table`)

| Từ trạng thái | Sự kiện / Hành động | Sang trạng thái | Actor thực hiện | Điều kiện & Tác động vào CSDL SQLite |
| :--- | :--- | :--- | :--- | :--- |
| *(Khởi tạo)* | Đặt giữ hàng | **`PENDING`** | `Student` (Mua) | `UPDATE listings SET status='RESERVED' WHERE id=? AND status='ACTIVE'`. Nếu `CREDIT_SWAP`: ghi `ESCROW_LOCK` vào `credit_ledger` & trừ `credit_balance`. |
| `PENDING` | Hết 15 phút chưa trả `VND_QR` | **`CANCELLED`** | `System` (Auto) | Đặt `cancel_reason = 'EXPIRED_PAYMENT'`; mở lại `listings.status = 'ACTIVE'`. |
| `PENDING` | Người bán duyệt lịch gặp | **`CONFIRMED`** *(hoặc **`MEETUP_SCHEDULED`** nếu `VND_CASH_MEETUP`)* | `Student` (Bán) | Ghi `confirmed_at`; với tiền mặt 1–1 (`VND_CASH_MEETUP`) hay đổi ngang (`BARTER_1_1`), sinh luôn `handover_qr_token` chuyển thẳng sang `MEETUP_SCHEDULED`. |
| `CONFIRMED` | Webhook VietQR hợp lệ / Đã khóa Credit | **`PAID_ESCROW`** $\rightarrow$ **`MEETUP_SCHEDULED`** | `Gateway / Server` | Verify HMAC + `idempotency_key` (`payment_transactions = 'SUCCESS'`); ghi `paid_at`; sinh `handover_qr_token` ký HMAC để sẵn sàng bàn giao. |
| `MEETUP_SCHEDULED` | Gặp 1–1 quét QR bàn giao thành công | **`COMPLETED`** | `Student` (Mua quét) | Verify `handover_qr_token`; ghi `completed_at`; cập nhật `listings.status = 'SOLD'`; ghi `RELEASE (+credit)` nếu là `CREDIT_SWAP`; mở form `reviews`. |
| `CONFIRMED` / `PAID_ESCROW` / `MEETUP_SCHEDULED` | Bom kèo không tới điểm hẹn (`NO_SHOW`) | **`CANCELLED`** | `Student / Admin` | Đặt `cancel_reason = 'NO_SHOW'`; ghi `REFUND` vào `credit_ledger` / đánh dấu `REFUNDED` cho VietQR; mở lại `listings.status = 'ACTIVE'`; **trừ `-15 trust_score`** bên vi phạm. |
| `MEETUP_SCHEDULED` | Sách sai mô tả tại điểm hẹn | **`DISPUTED`** | `Student` (Mua) | Đặt `cancel_reason = 'CONDITION_MISMATCH'`; đóng băng tiền/Credit giữ nguyên chờ Admin phân xử (`COMPLETED` hoặc `CANCELLED` + hoàn tiền `REFUNDED` / `REFUND`). |
| `PENDING` / `CONFIRMED` / `PAID_ESCROW` / `MEETUP_SCHEDULED` | Admin ẩn tin vi phạm | **`CANCELLED`** | `Admin` | `listings.status = 'HIDDEN'`; hủy đơn dở dang (`cancel_reason = 'ADMIN_HIDDEN'`), đánh dấu `REFUNDED` / hoàn `REFUND` nếu đã ký quỹ và ghi `audit_logs` (`LISTING_HIDDEN`). |

### Mã Mermaid cho `Hình 3.3` *(Lưu file: `hinh_3.3_sequence.png`)*
`Caption dưới hình: Hình 3.3. Sơ đồ Tuần tự (Sequence Diagram) đặt đơn giữ hàng độc bản (quantity = 1) và thanh toán/ký quỹ.`

```mermaid
sequenceDiagram
  autonumber
  actor Buyer as Nguoi mua (.edu.vn)
  participant Web as Next.js Frontend
  participant API as Express API
  participant DB as SQLite (WAL)
  participant QR as VietQR Sandbox

  Buyer->>Web: Chon Diem hen, Hinh thuc va Bam Dat giu
  Web->>API: POST /api/orders (listing_id, spot_id, payment_method, session_id)
  API->>DB: BEGIN IMMEDIATE
  API->>DB: UPDATE listings SET status='RESERVED' WHERE id=? AND status='ACTIVE'
  alt changes == 0 (Da co nguoi mua truoc)
    DB-->>API: changes = 0
    API->>DB: INSERT audit_logs (RACE_CONDITION_BLOCKED) va ROLLBACK
    API-->>Web: HTTP 409 Conflict va Goi y sach cung ma mon
  else changes == 1 (Khoa sach thanh cong)
    API->>API: Tinh gia tu DB va kiem tra dieu kien
    alt payment_method == CREDIT_SWAP
      API->>DB: INSERT credit_ledger (ESCROW_LOCK) va Tru balance
      API->>DB: INSERT orders (PAID_ESCROW) va COMMIT
      API-->>Web: HTTP 201 va QR Ban giao HMAC
    else payment_method == VND_QR
      API->>DB: INSERT orders (PENDING, expires_at=+15p) va COMMIT
      API-->>Web: HTTP 201 va Ma VietQR Sandbox (dem nguoc 15p)
      QR->>API: Webhook Callback (signature, idempotency_key)
      API->>API: Verify HMAC-SHA256 va Check idempotency_key
      API->>DB: Cap nhat don MEETUP_SCHEDULED va giao dich SUCCESS
    else payment_method == VND_CASH_MEETUP
      API->>DB: INSERT orders (PENDING sang MEETUP_SCHEDULED) va COMMIT
      API-->>Web: HTTP 201 va QR Ban giao HMAC (tra tien mat 1-1 luc gap)
    end
  end
```

### Mã Mermaid cho `Hình 3.4` *(Lưu file: `hinh_3.4_state_machine.png`)*
`Caption dưới hình: Hình 3.4. Sơ đồ chuyển trạng thái (State Machine) đơn hàng và các nhánh ngoại lệ.`

```mermaid
stateDiagram-v2
  [*] --> PENDING : Dat giu hang (quantity = 1)

  PENDING --> CONFIRMED : Nguoi ban duyet lich
  PENDING --> CANCELLED : Het han 15p VND_QR (EXPIRED_PAYMENT) hoac Admin an tin

  CONFIRMED --> PAID_ESCROW : VietQR hop le hoac Khoa Credit
  CONFIRMED --> MEETUP_SCHEDULED : Tra tien mat 1-1 (VND_CASH_MEETUP)
  PAID_ESCROW --> MEETUP_SCHEDULED : Sinh PDF va QR Ban giao HMAC

  MEETUP_SCHEDULED --> COMPLETED : Quet QR ban giao tai diem hen
  MEETUP_SCHEDULED --> CANCELLED : Bom keo (NO_SHOW -> REFUNDED, -15 trust_score) / Admin an tin
  MEETUP_SCHEDULED --> DISPUTED : Sai mo ta sach (CONDITION_MISMATCH)

  PAID_ESCROW --> CANCELLED : Admin an tin hoac Bom keo (REFUNDED / REFUND)
  DISPUTED --> COMPLETED : Admin duyet giao dich hop le
  DISPUTED --> CANCELLED : Admin hoan tien (REFUNDED / REFUND) va mo lai tin

  COMPLETED --> [*]
  CANCELLED --> [*]
```

---

## 4. Lưu đồ 2 Thuật toán Cốt lõi cho Chương 4 (`Hình 4.1` & `Hình 4.2`)

### 4.1. Lưu đồ Khóa nguyên tử `quantity = 1` & Sổ cái `credit_ledger` *(Lưu file: `hinh_4.1_atomic_ledger.png`)*
`Caption dưới hình: Hình 4.1. Lưu đồ thuật toán khóa nguyên tử tin đăng (quantity = 1) và hạch toán sổ cái Credit.`

```mermaid
flowchart TD
  Start(["Nhan request POST /api/orders"]) --> Auth["Kiem tra JWT va Da xac thuc .edu.vn?"]
  Auth -- "Chua xac thuc" --> E403["Tra HTTP 403 va Ghi audit_logs"]
  Auth -- "Hop le" --> ServerCheck["Doc listing tu DB va Kiem tra buyer != seller"]
  ServerCheck --> BeginTx["Mo Transaction BEGIN IMMEDIATE"]
  BeginTx --> AtomicUpd["UPDATE listings SET status='RESERVED'\nWHERE id=? AND status='ACTIVE'"]
  AtomicUpd --> CheckRow{"changes == 1?"}
  CheckRow -- "Khong (= 0)" --> Rollback["ROLLBACK va Ghi RACE_CONDITION_BLOCKED"] --> E409(["Tra HTTP 409 va Goi y sach cung mon"])
  CheckRow -- "Co (= 1)" --> CheckPay{"Chon CREDIT_SWAP?"}
  CheckPay -- "Co" --> CheckBal{"credit_balance >= price_credit?"}
  CheckBal -- "Thieu diem" --> RollbackBal["ROLLBACK"] --> E400(["Tra HTTP 400 Khong du Credit"])
  CheckBal -- "Du diem" --> Ledger["INSERT credit_ledger (ESCROW_LOCK)\nva Cap nhat users.credit_balance"]
  CheckPay -- "VND_QR / CASH" --> InsertOrd["INSERT orders va Tao handover_qr_token"]
  Ledger --> InsertOrd --> CommitTx["COMMIT Transaction"] --> Ok201(["Tra HTTP 201 Thanh cong"])
```

### 4.2. Lưu đồ Xác thực Chữ ký `HMAC-SHA256` & Chống trùng `idempotency_key` *(Lưu file: `hinh_4.2_hmac_idempotency.png`)*
`Caption dưới hình: Hình 4.2. Quy trình xác thực chữ ký HMAC-SHA256 và chống trùng lặp bằng idempotency_key.`

```mermaid
flowchart TD
  In(["Webhook Callback / Quet QR Ban giao"]) --> Calc["Server tinh expected_sig = HMAC-SHA256(SECRET, payload)"]
  Calc --> Match{"expected_sig == signature?"}
  Match -- "Sai chu ky" --> LogBad["INSERT audit_logs (PAYMENT_CALLBACK_INVALID)"] --> Reject(["Tra HTTP 403 Forbidden"])
  Match -- "Dung chu ky" --> CheckIdem{"idempotency_key da ton tai\ntrong payment_transactions?"}
  CheckIdem -- "Da co (Goi trung)" --> IdemOk(["Tra HTTP 200 OK (Bo qua, khong xu ly lai)"])
  CheckIdem -- "Chua co (Moi)" --> CheckAmt{"amount_vnd == order.amount_vnd?"}
  CheckAmt -- "Lech so tien" --> LogAmt["INSERT audit_logs (PRICE_TAMPER_ATTEMPT)"] --> Reject
  CheckAmt -- "Khop 100%" --> UpdateDB["Transaction: Cap nhat SUCCESS\nva Chuyen don sang PAID_ESCROW / MEETUP_SCHEDULED"] --> Done(["Tra HTTP 200 Hoan tat"])
```
