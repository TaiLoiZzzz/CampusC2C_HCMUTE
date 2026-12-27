import nodemailer from "nodemailer";

// gui ma otp qua smtp that neu bat SMTP_MODE=smtp, con demo localhost thi in console + tra preview
export async function sendOtpEmail(toEmail, otpCode) {
  if (process.env.SMTP_MODE === "smtp" && process.env.SMTP_USER && process.env.SMTP_PASS) {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: Number(process.env.SMTP_PORT || 587),
      secure: false,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    await transporter.sendMail({
      from: `"Campus C2C HCMUTE" <${process.env.SMTP_USER}>`,
      to: toEmail,
      subject: "[Campus C2C HCMUTE] Mã xác thực OTP tài khoản .edu.vn",
      text: `Mã OTP của bạn là: ${otpCode} (hiệu lực 10 phút).`,
    });
    return { delivered: "smtp" };
  }
  console.log(`[OTP SANDBOX] ${toEmail} => OTP: ${otpCode}`);
  return { delivered: "sandbox_preview", dev_otp_preview: otpCode };
}
