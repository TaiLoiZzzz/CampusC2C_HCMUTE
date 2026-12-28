import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import nodemailer from "nodemailer";
import { TTL_RULES } from "../config/constants.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOGO_CANDIDATES = [
  path.resolve(__dirname, "../../assets/images/logo_nen_dam.png"),
  path.resolve(__dirname, "../../../hinh_anh_thiet_ke/logo/logo_nen_dam.png"),
];

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildOtpEmailHtml({ toEmail, otpCode, hasLogo }) {
  const safeEmail = escapeHtml(toEmail);
  const safeOtp = escapeHtml(otpCode);
  const logoBlock = hasLogo
    ? `<img src="cid:campusc2c_logo" alt="CampusC2C_UTE" width="270" style="display:block; margin:0 auto; max-width:100%; height:auto; border:0;" />`
    : `<div style="font-size:24px; font-weight:800; color:#FFFFFF; letter-spacing:0.5px;">CampusC2C_<span style="color:#FFD84D;">UTE</span></div>`;

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Mã xác thực OTP - CampusC2C_UTE</title>
</head>
<body style="margin:0; padding:0; background-color:#EFF3F8; font-family:'Segoe UI', Roboto, Arial, Helvetica, sans-serif; color:#0F172A;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#EFF3F8; padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="560" cellspacing="0" cellpadding="0" border="0" style="max-width:560px; width:100%; background-color:#FFFFFF; border-radius:14px; overflow:hidden; border:1px solid #CBD5E1; box-shadow:0 8px 24px rgba(15,23,42,0.08);">
          <!-- Header thuong hieu CampusC2C_UTE -->
          <tr>
            <td align="center" style="background-color:#17457A; padding:26px 24px;">
              ${logoBlock}
              <p style="margin:10px 0 0; font-size:12px; color:#DBEAFE; letter-spacing:0.4px;">
                SÀN TRAO ĐỔI GIÁO TRÌNH &amp; THIẾT BỊ HỌC TẬP SINH VIÊN HCMUTE
              </p>
            </td>
          </tr>
          <!-- Thanh nhan mau vang sach -->
          <tr>
            <td style="background-color:#FFD84D; height:4px; line-height:4px; font-size:0;">&nbsp;</td>
          </tr>
          <!-- Noi dung chinh -->
          <tr>
            <td style="padding:30px 28px 24px;">
              <div style="display:inline-block; background-color:#EFF6FF; color:#17457A; border:1px solid #BFDBFE; border-radius:999px; padding:4px 12px; font-size:11px; font-weight:700; letter-spacing:0.6px; text-transform:uppercase;">
                Xác thực tài khoản .edu.vn
              </div>

              <h1 style="margin:14px 0 8px; font-size:20px; line-height:1.35; color:#0F172A;">
                Mã xác thực OTP của bạn
              </h1>
              <p style="margin:0 0 18px; font-size:14px; line-height:1.6; color:#334155;">
                Xin chào sinh viên <strong style="color:#17457A;">${safeEmail}</strong>,<br />
                Vui lòng nhập mã OTP 6 chữ số bên dưới để hoàn tất kích hoạt tài khoản trên <strong>CampusC2C_UTE</strong>:
              </p>

              <!-- Hop ma OTP -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:18px 0;">
                <tr>
                  <td align="center" style="background-color:#F8FAFC; border:2px dashed #17457A; border-radius:12px; padding:20px 16px;">
                    <div style="font-family:'Courier New', Courier, monospace; font-size:36px; font-weight:800; letter-spacing:10px; color:#17457A; line-height:1.2;">
                      ${safeOtp}
                    </div>
                    <div style="margin-top:10px; font-size:12px; font-weight:600; color:#B45309; background-color:#FEF3C7; display:inline-block; padding:4px 12px; border-radius:999px;">
                      Hiệu lực ${TTL_RULES.OTP_MINUTES} phút &bull; Tối đa 5 lần nhập sai
                    </div>
                  </td>
                </tr>
              </table>

              <!-- Quyen loi tan thu -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F8FAFC; border-left:4px solid #FFD84D; border-radius:6px; margin:18px 0;">
                <tr>
                  <td style="padding:12px 14px; font-size:13px; line-height:1.6; color:#334155;">
                    <strong style="color:#17457A;">Quyền lợi sau khi xác thực thành công:</strong><br />
                    &bull; Nhận ngay <strong>+5 Credit tân thủ</strong> để đẩy tin ưu tiên (Paid Boost) hoặc đổi tài liệu.<br />
                    &bull; Có sẵn <strong>3 lượt đăng tin miễn phí</strong> theo đúng mã học phần HCMUTE.<br />
                    &bull; Mời bạn cùng trường (<code>?ref=</code>) nhận thêm <strong>+1 Credit</strong>/bạn (tối đa 10 lượt).
                  </td>
                </tr>
              </table>

              <!-- Canh bao bao mat -->
              <p style="margin:18px 0 0; padding:10px 12px; background-color:#FFF7ED; border:1px solid #FED7AA; border-radius:8px; font-size:12px; line-height:1.5; color:#9A3412;">
                <strong>Lưu ý bảo mật:</strong> Tuyệt đối không chia sẻ mã OTP này cho bất kỳ ai. Nếu bạn không yêu cầu đăng ký tài khoản, vui lòng bỏ qua email này.
              </p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td align="center" style="background-color:#F8FAFC; border-top:1px solid #E2E8F0; padding:16px 24px;">
              <p style="margin:0; font-size:12px; font-weight:600; color:#17457A;">
                CampusC2C_UTE &mdash; Closed-Campus Recommerce Marketplace
              </p>
              <p style="margin:4px 0 0; font-size:11px; color:#64748B;">
                Email được gửi tự động từ hệ thống xác thực .edu.vn &bull; Vui lòng không trả lời thư này.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// gui ma otp qua smtp that neu bat SMTP_MODE=smtp, con demo localhost thi in console + tra preview
export async function sendOtpEmail(toEmail, otpCode) {
  if (process.env.SMTP_MODE === "smtp" && process.env.SMTP_USER && process.env.SMTP_PASS) {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: Number(process.env.SMTP_PORT || 587),
      secure: false,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });

    const logoPath = LOGO_CANDIDATES.find((p) => fs.existsSync(p));
    const hasLogo = Boolean(logoPath);

    await transporter.sendMail({
      from: `"CampusC2C_UTE (HCMUTE)" <${process.env.SMTP_USER}>`,
      to: toEmail,
      subject: "[CampusC2C_UTE] Mã xác thực OTP tài khoản .edu.vn",
      text: `Mã OTP xác thực CampusC2C_UTE của bạn là: ${otpCode} (hiệu lực ${TTL_RULES.OTP_MINUTES} phút). Tuyệt đối không chia sẻ mã này cho người khác.`,
      html: buildOtpEmailHtml({ toEmail, otpCode, hasLogo }),
      ...(hasLogo ? { attachments: [{ filename: "logo_nen_dam.png", path: logoPath, cid: "campusc2c_logo" }] } : {}),
    });
    return { delivered: "smtp" };
  }

  console.log(`[OTP SANDBOX] ${toEmail} => OTP: ${otpCode}`);
  return { delivered: "sandbox_preview", dev_otp_preview: otpCode };
}
