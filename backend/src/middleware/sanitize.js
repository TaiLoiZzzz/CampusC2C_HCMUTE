import sanitizeHtml from "sanitize-html";

const ALLOWED_IMG_EXT = [".jpg", ".jpeg", ".png", ".webp"];
const FORBIDDEN_EXT = [".pdf", ".zip", ".rar", ".docx", ".doc", ".exe", ".svg"];

// boc sach the html/script chong xss truoc khi luu db
export function cleanText(value) {
  return sanitizeHtml(String(value || ""), { allowedTags: [], allowedAttributes: {} }).trim();
}

// chi nhan link anh hop le, chan file pdf/nen de ne ban sach lau qua link
export function isValidImageUrl(input) {
  if (!input) return true;
  try {
    const clean = String(input).trim();
    if (clean.startsWith("//")) return false;
    let pathname = "";
    if (clean.startsWith("/")) {
      pathname = clean.split("?")[0].split("#")[0].toLowerCase();
    } else {
      const url = new URL(clean);
      if (!["http:", "https:"].includes(url.protocol)) return false;
      pathname = url.pathname.toLowerCase();
    }
    if (FORBIDDEN_EXT.some((ext) => pathname.endsWith(ext))) return false;
    return ALLOWED_IMG_EXT.some((ext) => pathname.endsWith(ext));
  } catch {
    return false;
  }
}
