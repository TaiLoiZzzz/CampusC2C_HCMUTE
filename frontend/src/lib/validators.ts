const FORBIDDEN_FILE_EXT = [".pdf", ".zip", ".rar", ".docx", ".doc", ".exe", ".svg"];
const ALLOWED_IMAGE_EXT = [".jpg", ".jpeg", ".png", ".webp"];
const EDU_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.edu\.vn$/i;

export function isEduVnEmail(email: string): boolean {
  return EDU_EMAIL_REGEX.test(email.trim());
}

export function validateListingImageUrl(url: string): string | null {
  const clean = url.trim();
  if (!clean) return null;
  if (clean.startsWith("//")) {
    return "Đường dẫn ảnh không hợp lệ.";
  }

  let pathname = "";
  if (clean.startsWith("/")) {
    pathname = clean.split("?")[0].split("#")[0].toLowerCase();
  } else {
    try {
      const parsed = new URL(clean);
      if (!["http:", "https:"].includes(parsed.protocol)) {
        return "Chỉ hỗ trợ liên kết HTTP/HTTPS hoặc đường dẫn nội bộ /images/.";
      }
      pathname = parsed.pathname.toLowerCase();
    } catch {
      return "URL ảnh không đúng định dạng.";
    }
  }

  if (FORBIDDEN_FILE_EXT.some((ext) => pathname.endsWith(ext))) {
    return "Hệ thống cấm đính kèm tệp .pdf/.zip/.rar/.docx/.svg để phòng chống phát tán tài liệu lậu.";
  }
  if (!ALLOWED_IMAGE_EXT.some((ext) => pathname.endsWith(ext))) {
    return "Ảnh sản phẩm chỉ chấp nhận định dạng .jpg, .jpeg, .png hoặc .webp.";
  }
  return null;
}
