// ten cookie luu jwt login
export const COOKIE_NAME = "campus_c2c_token";

// may cai moc credit theo rule du an, gom ve 1 cho cho de chinh
export const CREDIT_RULES = {
  SIGNUP_BONUS: 5, // verify edu xong dc tang 5 credit
  REFERRAL_BONUS: 1,
  REFERRAL_CAP: 10, // moi toi da 10 nguoi thoi tranh cay nick ao
  PAID_BOOST_COST: 5,
  BOOST_DURATION_HOURS: 168, // 7 ngay = 168h
  DEFAULT_FREE_QUOTA: 3, // moi nick moi co 3 luot dang free
};

export const TRUST_RULES = {
  INITIAL_SCORE: 100,
  NO_SHOW_PENALTY: 15, // bom keo la tru thang 15d uy tin
};

export const TTL_RULES = {
  OTP_MINUTES: 10,
  VIETQR_MINUTES: 15, // giu cho chuyen khoan vietqr 15p thoi
  HANDOVER_QR_DAYS: 14,
  HANDOVER_EARLY_MINUTES: 30, // chi cho xac nhan / khieu nai tu 30p truoc gio hen
  JWT_DAYS: 7,
};

// map kenh tt hop le theo loai tin rao, tranh client gui bay
export const ALLOWED_PAYMENT_BY_TRADE_MODE = {
  VND: ["VND_QR", "VND_CASH_MEETUP"],
  CREDIT: ["CREDIT_SWAP"],
  BOTH: ["VND_QR", "VND_CASH_MEETUP", "CREDIT_SWAP"],
  BARTER: ["BARTER_1_1"],
};

// tk sandbox gia lap vietqr de demo
export const VIETQR_SANDBOX_ACCOUNT = {
  bank_bin: "970436",
  account_no: "1029384756",
};
