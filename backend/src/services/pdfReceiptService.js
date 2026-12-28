import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { AppError } from "../utils/AppError.js";
import { formatVnDateTime } from "../utils/dateTime.js";
import { maskEmail } from "../utils/response.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fontsDir = path.resolve(__dirname, "../../assets/fonts");

// ve bien nhan pdf kho a5 tieng viet: chi in ma qr ban giao cho nguoi ban (nguoi mua chi giu bien nhan doi chieu)
export async function streamOrderReceiptPdf(res, o, { isSeller = false } = {}) {
  if (!o?.handover_qr_token) {
    throw new AppError(400, "RECEIPT_NOT_READY", "Đơn chưa phát hành QR bàn giao.");
  }
  const regularFont = path.join(fontsDir, "Roboto-Regular.ttf");
  const boldFont = path.join(fontsDir, "Roboto-Bold.ttf");
  if (!fs.existsSync(regularFont) || !fs.existsSync(boldFont)) {
    throw new AppError(500, "MISSING_PDF_FONTS", "Thiếu font Roboto-Regular.ttf / Roboto-Bold.ttf trong backend/assets/fonts/.");
  }

  // chi nguoi ban duoc render anh QR chua token bi mat, nguoi mua khong bao gio nhan duoc token trong PDF
  const qrBuffer = isSeller ? await QRCode.toBuffer(o.handover_qr_token, { width: 140, margin: 1 }) : null;
  const sigShort = isSeller ? (o.handover_qr_token.split(".")[1] || "").slice(0, 24) : "";

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="bien-nhan-${o.order_code}.pdf"`);

  const doc = new PDFDocument({ size: "A5", margin: 24 });
  doc.on("error", (err) => {
    console.error("[PDFReceipt Error]", err.message);
    if (!res.headersSent) res.status(500).end();
  });
  doc.pipe(res);

  doc
    .font(boldFont)
    .fontSize(13.5)
    .fillColor("#0f172a")
    .text(isSeller ? "PHIẾU BÀN GIAO O2O & BIÊN NHẬN ĐƠN HÀNG" : "BIÊN NHẬN GIAO DỊCH ĐIỆN TỬ", { align: "center" });
  doc
    .font(regularFont)
    .fontSize(9)
    .fillColor("#475569")
    .text(
      isSeller
        ? "Bản dành cho Người bán — Mang theo mã QR bên dưới khi gặp mặt"
        : "Bản dành cho Người mua — Sàn Campus C2C HCMUTE",
      { align: "center" }
    );
  doc.moveDown(0.5);
  doc.font(boldFont).fontSize(10).fillColor("#1e293b").text(`Mã đơn: ${o.order_code}   |   Trạng thái: ${o.status}`);
  doc.moveTo(24, doc.y + 4).lineTo(395, doc.y + 4).stroke("#cbd5e1");
  doc.moveDown(0.8);

  // che email pii bang maskEmail truoc khi in len phieu pdf
  doc.font(boldFont).fontSize(10).text("1. THÔNG TIN SẢN PHẨM & HẸN GẶP O2O");
  doc.font(regularFont).fontSize(9.5);
  doc.text(`• Sản phẩm: ${o.listing_title}`);
  doc.text(`• Học phần: ${o.course_code} - ${o.course_name} | Độ mới: ${o.condition_percent}% | SL: 1`);
  doc.text(`• Người bán: ${o.seller_name} (${o.seller_faculty} | Uy tín ${o.seller_trust}/100 | ${maskEmail(o.seller_email)})`);
  doc.text(`• Người mua: ${o.buyer_name} (${o.buyer_faculty} | Uy tín ${o.buyer_trust}/100 | ${maskEmail(o.buyer_email)})`);
  doc.text(`• Điểm hẹn: ${o.spot_name} (${o.zone_type} | ${o.lat}, ${o.lng})`);
  doc.text(`• Giờ hẹn: ${formatVnDateTime(o.scheduled_meetup_at)}`);
  doc.moveDown(0.6);

  const vndFormatted = Number(o.amount_vnd || 0).toLocaleString("vi-VN");
  const payText = o.payment_method === "VND_QR"
    ? `${vndFormatted} VND — Chuyển khoản VietQR (Giữ tiền an toàn)`
    : o.payment_method === "VND_CASH_MEETUP"
      ? `${vndFormatted} VND — Trả tiền mặt 1-1 khi gặp`
      : o.payment_method === "CREDIT_SWAP"
        ? `${o.amount_credit} Credit — Khóa ký quỹ ví Credit`
        : "0 VND — Đổi ngang tài liệu 1-1";

  doc.font(boldFont).fontSize(10).text("2. THANH TOÁN & BẢO VỆ GIAO DỊCH");
  doc.font(regularFont).fontSize(9.5).text(`• Hình thức: ${payText}`);
  doc.moveDown(0.8);

  if (isSeller && qrBuffer) {
    doc.font(boldFont).fontSize(10).text("3. MÃ QR BÀN GIAO (NGƯỜI BÁN GIỮ)");
    const qrTop = doc.y + 4;
    doc.image(qrBuffer, 24, qrTop, { width: 105 });
    doc.font(regularFont).fontSize(8.8).text(`Ngày lập chứng từ: ${o.created_at}`, 141, qrTop + 4);
    doc.text(`Mã kiểm chứng HMAC: ${sigShort}...`, 141, qrTop + 20, { width: 250 });
    doc.fillColor("#334155").text(
      "Xuất trình mã QR bên trái cho Người mua quét trực tiếp sau khi đã giao và kiểm tra đúng sách tại điểm hẹn (hiệu lực từ 30 phút trước giờ hẹn).",
      141,
      qrTop + 38,
      { width: 250 }
    );
  } else {
    doc.font(boldFont).fontSize(10).text("3. HƯỚNG DẪN XÁC NHẬN TẠI ĐIỂM HẸN");
    doc.font(regularFont).fontSize(9.2).fillColor("#334155");
    doc.text(`• Ngày lập chứng từ: ${o.created_at}`);
    doc.text("• Mã QR xác nhận bàn giao do Người bán nắm giữ riêng tư trên hệ thống.");
    doc.text(
      "• Khi gặp đúng Người bán tại điểm hẹn và kiểm tra xong tình trạng sách, hãy quét trực tiếp mã QR từ màn hình hoặc phiếu bàn giao của Người bán (cửa sổ xác nhận mở từ 30 phút trước giờ hẹn)."
    );
  }

  doc.end();
}