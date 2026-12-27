// data cung cho 5 khoa, 30 mon vs 7 cho hen quanh truong spkt

// 5 khoa chinh trong pham vi do an
export const FACULTIES = [
  { id: 1, code: "FIT", name: "Khoa Công nghệ Thông tin", slug: "cong-nghe-thong-tin" },
  { id: 2, code: "FME", name: "Khoa Cơ khí", slug: "co-khi" },
  { id: 3, code: "FEEE", name: "Khoa Điện - Điện tử", slug: "dien-dien-tu" },
  { id: 4, code: "FE", name: "Khoa Kinh tế", slug: "kinh-te" },
  { id: 5, code: "FCE", name: "Khoa Xây dựng", slug: "xay-dung" },
];

// 10 mon dai cuong de faculty_id=null cho sv cac khoa mua ban cheo nhau dc (nuoi network graph)
// 20 mon sau la chuyen nganh chia cho 5 khoa
export const COURSES = [
  { id: 1, course_code: "MATH132401", course_name: "Toán 1 (Toán cao cấp A1 / Giải tích)", credits: 3, slug: "math132401-toan-1", scope_type: "GENERAL", faculty_id: null },
  { id: 2, course_code: "MATH132501", course_name: "Toán 2 (Giải tích nhiều biến)", credits: 3, slug: "math132501-toan-2", scope_type: "GENERAL", faculty_id: null },
  { id: 3, course_code: "MATH132601", course_name: "Toán 3", credits: 3, slug: "math132601-toan-3", scope_type: "GENERAL", faculty_id: null },
  { id: 4, course_code: "MATH132901", course_name: "Xác suất thống kê ứng dụng", credits: 3, slug: "math132901-xac-suat-thong-ke-ung-dung", scope_type: "GENERAL", faculty_id: null },
  { id: 5, course_code: "PHYS130902", course_name: "Vật lý 1", credits: 3, slug: "phys130902-vat-ly-1", scope_type: "GENERAL", faculty_id: null },
  { id: 6, course_code: "PHYS131002", course_name: "Vật lý 2", credits: 3, slug: "phys131002-vat-ly-2", scope_type: "GENERAL", faculty_id: null },
  { id: 7, course_code: "LLCT130105", course_name: "Triết học Mác - Lênin", credits: 3, slug: "llct130105-triet-hoc-mac-lenin", scope_type: "GENERAL", faculty_id: null },
  { id: 8, course_code: "LLCT120205", course_name: "Kinh tế chính trị Mác - Lênin", credits: 2, slug: "llct120205-kinh-te-chinh-tri-mac-lenin", scope_type: "GENERAL", faculty_id: null },
  { id: 9, course_code: "GELA220405", course_name: "Pháp luật đại cương", credits: 2, slug: "gela220405-phap-luat-dai-cuong", scope_type: "GENERAL", faculty_id: null },
  { id: 10, course_code: "ENGL130137", course_name: "Tiếng Anh 1 (English 1)", credits: 3, slug: "engl130137-tieng-anh-1", scope_type: "GENERAL", faculty_id: null },
  { id: 11, course_code: "INPR140285", course_name: "Nhập môn lập trình", credits: 4, slug: "inpr140285-nhap-mon-lap-trinh", scope_type: "MAJOR", faculty_id: 1 },
  { id: 12, course_code: "OOPR230279", course_name: "Lập trình hướng đối tượng", credits: 3, slug: "oopr230279-lap-trinh-huong-doi-tuong", scope_type: "MAJOR", faculty_id: 1 },
  { id: 13, course_code: "DASA230179", course_name: "Cấu trúc dữ liệu và giải thuật", credits: 3, slug: "dasa230179-cau-truc-du-lieu-giai-thuat", scope_type: "MAJOR", faculty_id: 1 },
  { id: 14, course_code: "DBSY240184", course_name: "Cơ sở dữ liệu", credits: 4, slug: "dbsy240184-co-so-du-lieu", scope_type: "MAJOR", faculty_id: 1 },
  { id: 15, course_code: "WEPR330479", course_name: "Lập trình Web", credits: 3, slug: "wepr330479-lap-trinh-web", scope_type: "MAJOR", faculty_id: 1 },
  { id: 16, course_code: "ECOM430984", course_name: "Thương mại điện tử", credits: 3, slug: "ecom430984-thuong-mai-dien-tu", scope_type: "MAJOR", faculty_id: 1 },
  { id: 17, course_code: "DGED125716", course_name: "Hình họa - Vẽ kỹ thuật", credits: 2, slug: "dged125716-hinh-hoa-ve-ky-thuat", scope_type: "MAJOR", faculty_id: 2 },
  { id: 18, course_code: "FUME130221", course_name: "Cơ học cơ sở", credits: 3, slug: "fume130221-co-hoc-co-so", scope_type: "MAJOR", faculty_id: 2 },
  { id: 19, course_code: "MEMA230720", course_name: "Sức bền vật liệu (Cơ khí)", credits: 3, slug: "mema230720-suc-ben-vat-lieu-co-khi", scope_type: "MAJOR", faculty_id: 2 },
  { id: 20, course_code: "MMCD230323", course_name: "Nguyên lý - Chi tiết máy", credits: 3, slug: "mmcd230323-nguyen-ly-chi-tiet-may", scope_type: "MAJOR", faculty_id: 2 },
  { id: 21, course_code: "ELCI140144", course_name: "Mạch điện", credits: 4, slug: "elci140144-mach-dien", scope_type: "MAJOR", faculty_id: 3 },
  { id: 22, course_code: "BAEL340662", course_name: "Điện tử cơ bản", credits: 4, slug: "bael340662-dien-tu-co-ban", scope_type: "MAJOR", faculty_id: 3 },
  { id: 23, course_code: "MICR330363", course_name: "Vi xử lý", credits: 3, slug: "micr330363-vi-xu-ly", scope_type: "MAJOR", faculty_id: 3 },
  { id: 24, course_code: "ACSY330346", course_name: "Hệ thống điều khiển tự động", credits: 3, slug: "acsy330346-he-thong-dieu-khien-tu-dong", scope_type: "MAJOR", faculty_id: 3 },
  { id: 25, course_code: "MATH132701", course_name: "Toán kinh tế 1", credits: 3, slug: "math132701-toan-kinh-te-1", scope_type: "MAJOR", faculty_id: 4 },
  { id: 26, course_code: "ECON240206", course_name: "Kinh tế học", credits: 4, slug: "econ240206-kinh-te-hoc", scope_type: "MAJOR", faculty_id: 4 },
  { id: 27, course_code: "FUMA230806", course_name: "Quản trị học căn bản", credits: 3, slug: "fuma230806-quan-tri-hoc-can-ban", scope_type: "MAJOR", faculty_id: 4 },
  { id: 28, course_code: "PRAC230407", course_name: "Nguyên lý kế toán", credits: 3, slug: "prac230407-nguyen-ly-ke-toan", scope_type: "MAJOR", faculty_id: 4 },
  { id: 29, course_code: "STMA240121", course_name: "Sức bền vật liệu (Xây dựng)", credits: 4, slug: "stma240121-suc-ben-vat-lieu-xay-dung", scope_type: "MAJOR", faculty_id: 5 },
  { id: 30, course_code: "RCST240617", course_name: "Kết cấu bê tông cốt thép", credits: 4, slug: "rcst240617-ket-cau-be-tong-cot-thep", scope_type: "MAJOR", faculty_id: 5 },
];

// 7 diem hen lay toa do that tren gg map quanh hcmute
// chia 3 zone de dashboard bi soi dc ty le bom keo giua trong truong vs cong ngoai
export const MEETUP_SPOTS = [
  { id: 1, code: "MAIN_GATE", name: "Cổng chính HCMUTE (Đ. Võ Văn Ngân)", lat: 10.849970, lng: 106.771598, zone_type: "OUTER_GATE", is_active: 1 },
  { id: 2, code: "CENTRAL_HALL", name: "Trước Tòa nhà Khu Trung tâm", lat: 10.850760, lng: 106.771891, zone_type: "CAMPUS_SAFE", is_active: 1 },
  { id: 3, code: "ZONE_A", name: "Khu A (gần Trung tâm Đào tạo Ngắn hạn)", lat: 10.851994, lng: 106.772060, zone_type: "CAMPUS_SAFE", is_active: 1 },
  { id: 4, code: "LIB_ZONE_A", name: "Thư viện Khu A", lat: 10.852629, lng: 106.772162, zone_type: "CAMPUS_SAFE", is_active: 1 },
  { id: 5, code: "DORM_CS1", name: "Ký túc xá HCMUTE (Cơ sở 1)", lat: 10.853762, lng: 106.772366, zone_type: "DORM", is_active: 1 },
  { id: 6, code: "GATE_B", name: "Cổng Khu B (Đ. Lê Văn Chí)", lat: 10.853393, lng: 106.773181, zone_type: "OUTER_GATE", is_active: 1 },
  { id: 7, code: "GATE_C", name: "Cổng Khu C (gần Last Minute - Võ Văn Ngân)", lat: 10.849820, lng: 106.770007, zone_type: "OUTER_GATE", is_active: 1 },
];
