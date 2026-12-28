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
  const logoHtml = hasLogo
    ? `<img src="cid:campusc2c_logo" alt="CampusC2C_UTE" width="210" style="display:block; height:auto; border:0;" />`
    : `<span style="font-size:18px; font-weight:700; color:#FFFFFF;">CampusC2C_<span style="color:#FFD84D;">UTE</span></span>`;

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0; padding:0; background-color:#F4F6F8; font-family:Arial, Helvetica, sans-serif; color:#1E293B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="480" cellspacing="0" cellpadding="0" border="0" style="max-width:480px; width:100%; background-color:#FFFFFF; border:1px solid #E2E8F0; border-radius:8px; overflow:hidden;">
          <tr>
            <td style="background-color:#17457A; padding:16px 24px; border-bottom:3px solid #FFD84D;">
              ${logoHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:24px;">
              <p style="margin:0 0 12px; font-size:14px; line-height:1.5; color:#334155;">
                Mã xác thực tài khoản <strong>CampusC2C_UTE</strong> cho email <strong>${safeEmail}</strong> là:
              </p>
              <div style="margin:16px 0; padding:14px 16px; background-color:#F1F5F9; border-radius:6px; text-align:center;">
                <span style="font-family:'Courier New', Courier, monospace; font-size:30px; font-weight:700; letter-spacing:6px; color:#17457A;">${safeOtp}</span>
              </div>
              <p style="margin:0; font-size:13px; line-height:1.5; color:#64748B;">
                Mã có hiệu lực trong ${TTL_RULES.OTP_MINUTES} phút. Không chia sẻ mã này cho người khác.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:12px 24px; background-color:#F8FAFC; border-top:1px solid #E2E8F0; font-size:12px; color:#94A3B8;">
              CampusC2C_UTE &bull; HCMUTE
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
      from: `"CampusC2C_UTE" <${process.env.SMTP_USER}>`,
      to: toEmail,
      subject: "[CampusC2C_UTE] Mã xác thực OTP",
      text: `Mã OTP xác thực CampusC2C_UTE của bạn là: ${otpCode} (hiệu lực ${TTL_RULES.OTP_MINUTES} phút).`,
      html: buildOtpEmailHtml({ toEmail, otpCode, hasLogo }),
      ...(hasLogo ? { attachments: [{ filename: "logo_nen_dam.png", path: logoPath, cid: "campusc2c_logo" }] } : {}),
    });
    return { delivered: "smtp" };
  }

  console.log(`[OTP SANDBOX] ${toEmail} => OTP: ${otpCode}`);
  return { delivered: "sandbox_preview", dev_otp_preview: otpCode };
}
