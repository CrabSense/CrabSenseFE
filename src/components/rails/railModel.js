// 2026-11-30 00:21 (+07): chữ hiển thị, kiểm tra giá trị và dựng lưới ô cho khung ray camera.
export const SOFT_MARGIN_MM = 10;
export const MAX_RETRIES = 2;
export const MAX_JOG_MM = 2000;
export const MAX_TIERS = 6;
export const MAX_COLUMNS = 8;
export const DAY_LABELS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

const CODE_MESSAGES = {
  "BR-73": "Tài khoản của bạn không có quyền làm thao tác này.",
  "BR-74": "Khung ray chưa về gốc hoặc đang lỗi. Hãy về gốc trước.",
  "BR-75": "Giá trị không hợp lệ hoặc vượt giới hạn mềm (cách mép ít nhất 10 mm).",
  "BR-77": "Khung chưa dừng đúng hộp.",
  "BR-78": "Khung ray đang bận. Chờ xong hoặc hủy việc đang chạy.",
  "BR-82": "Yêu cầu chụp không còn ở trạng thái chờ.",
  "BR-83": "Chỉ Quản lý trại được yêu cầu chụp.",
  "BR-87": "Không xếp được: ô đã có hộp, hộp đã nằm trên ô khác hoặc khung khác, hoặc ô nằm ngoài giá.",
  "BR-88": "Hộp chưa nằm trong ô hoặc chưa có điểm dừng hợp lệ.",
  "BR-89": "Cần nhập lý do khi tạm dừng hộp.",
  "BR-90": "Hộp đang tắt, chưa nằm trong ô hoặc không có việc để chạy.",
};
const CONTEXT_MESSAGES = {
  cancel: { "BR-78": "Không có việc nào đang chạy để hủy." },
  stop: { "BR-88": "Hộp này chưa nằm trong ô của khung." },
  interpolate: {
    "BR-88": "Cần lưu điểm dừng hợp lệ cho 3 ô góc: trên trái, trên phải, dưới trái.",
    "BR-75": "Nội suy ra điểm vượt giới hạn mềm. Kiểm tra lại 3 ô góc.",
  },
  layout: {
    "BR-75": "Số tầng từ 1 đến 6, số cột từ 1 đến 8.",
    "BR-87": "Không thu nhỏ được: còn hộp nằm ngoài kích thước mới. Gỡ hoặc chuyển hộp trước.",
  },
  remove: { "BR-78": "Khung đang chạy tới hộp này, chưa gỡ được.", "BR-87": "Hộp không còn nằm trong ô." },
};

export function railErrorMessage(message, context, status) {
  const text = String(message || "").trim();
  const code = /^BR-\d+$/.test(text) ? text : null;
  if (code) return (CONTEXT_MESSAGES[context]?.[code] || CODE_MESSAGES[code] || "Máy chủ từ chối thao tác.") + " (" + code + ")";
  if (status === 403) return "Tài khoản của bạn không có quyền làm thao tác này.";
  if (!text || /failed to fetch|networkerror/i.test(text)) return "Không kết nối được máy chủ.";
  return text;
}

const number = value => (value === "" || value == null ? NaN : Number(value));

export function formatMm(value) {
  return value == null || value === "" ? "—" : Number(value).toLocaleString("vi-VN", { maximumFractionDigits: 2 });
}

export function formatWhen(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  });
}

/** Trạng thái chính của khung, theo thứ tự cần chú ý. tone: ok | warn | bad | neutral | busy */
export function railState(rail) {
  if (!rail) return { key: "unknown", label: "Chưa rõ", tone: "neutral" };
  if (rail.error) return { key: "error", label: "Đang lỗi", tone: "bad" };
  if (!rail.online) return { key: "offline", label: "Mất kết nối", tone: "neutral" };
  if (rail.currentKind) return { key: "busy", label: "Đang chạy", tone: "busy" };
  if (!rail.homed) return { key: "unhomed", label: "Chưa về gốc", tone: "warn" };
  return { key: "ready", label: "Sẵn sàng", tone: "ok" };
}

export const JOB_LABELS = {
  home: "Về gốc",
  setzero: "Đặt gốc",
  manual: "Dịch khung",
  immediate: "Chụp theo yêu cầu",
  scheduled: "Chụp theo lịch",
};
export const jobLabel = kind => (kind ? JOB_LABELS[kind] || kind : "Không có");

export const PHASES = {
  moving: { label: "Đang di chuyển", tone: "busy" },
  received: { label: "Đã nhận việc", tone: "busy" },
  stopped: { label: "Đã dừng, chờ ảnh", tone: "busy" },
  done: { label: "Hoàn tất", tone: "ok" },
  gap: { label: "Hụt ảnh", tone: "warn" },
  failed: { label: "Thất bại", tone: "bad" },
  fault: { label: "Lỗi chuyển động", tone: "bad" },
  lost: { label: "Mất liên lạc", tone: "bad" },
  unknown: { label: "Không rõ kết quả", tone: "neutral" },
  cleared: { label: "Đã hủy", tone: "neutral" },
};
export const phaseInfo = phase => PHASES[phase] || { label: phase || "—", tone: "neutral" };

export const STOP_STATUS = {
  missing: { label: "Chưa có điểm dừng", tone: "neutral" },
  needs_check: { label: "Cần kiểm tra", tone: "warn" },
  valid: { label: "Hợp lệ", tone: "ok" },
};
export const stopInfo = status => STOP_STATUS[status] || STOP_STATUS.missing;

export const cellName = (tier, column) => "Tầng " + (tier + 1) + " · Cột " + (column + 1);

export function buildGrid(tiers, columns, slots = []) {
  const byCell = new Map(slots.map(slot => [slot.tier + ":" + slot.column, slot]));
  return Array.from({ length: Math.max(0, tiers) }, (_, tier) =>
    Array.from({ length: Math.max(0, columns) }, (_, column) => ({
      tier, column, key: tier + ":" + column, slot: byCell.get(tier + ":" + column) || null,
    })));
}

/** Ba ô góc dùng để nội suy. Giá 1 cột hoặc 1 tầng thì có ô giữ hai vai. */
export function cornerCells(tiers, columns) {
  const corners = [
    ["0:0", "Góc trên trái"],
    ["0:" + (columns - 1), "Góc trên phải"],
    [(tiers - 1) + ":0", "Góc dưới trái"],
  ];
  return corners.reduce((map, [key, label]) => map.set(key, map.has(key) ? map.get(key) : label), new Map());
}

export function cornersReady(tiers, columns, slots = []) {
  const byCell = new Map(slots.map(slot => [slot.tier + ":" + slot.column, slot]));
  return [...cornerCells(tiers, columns).keys()].every(key => byCell.get(key)?.stopStatus === "valid");
}

export function minuteToTime(minute) {
  const value = Number(minute);
  if (!Number.isInteger(value) || value < 0 || value >= 1440) return "";
  return String(Math.floor(value / 60)).padStart(2, "0") + ":" + String(value % 60).padStart(2, "0");
}

export function timeToMinute(text) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(text || ""));
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour < 24 && minute < 60 ? hour * 60 + minute : null;
}

export function daysText(days) {
  if (days === "1111111") return "Hằng ngày";
  const chosen = DAY_LABELS.filter((_, index) => days?.[index] === "1");
  return chosen.length ? chosen.join(", ") : "Không ngày nào";
}

export function checkLimits(maxX, maxZ) {
  return number(maxX) > SOFT_MARGIN_MM * 2 && number(maxZ) > SOFT_MARGIN_MM * 2
    ? "" : "Giới hạn X và Z phải lớn hơn " + SOFT_MARGIN_MM * 2 + " mm.";
}

export function checkStop(x, z, maxX, maxZ) {
  if (!(Number(maxX) > 0 && Number(maxZ) > 0)) return "Lưu giới hạn X, Z trước khi lưu điểm dừng.";
  const inside = (value, max) => value >= SOFT_MARGIN_MM && value <= Number(max) - SOFT_MARGIN_MM;
  return inside(number(x), maxX) && inside(number(z), maxZ)
    ? ""
    : "X từ " + SOFT_MARGIN_MM + " đến " + formatMm(maxX - SOFT_MARGIN_MM) + " mm, Z từ " + SOFT_MARGIN_MM +
      " đến " + formatMm(maxZ - SOFT_MARGIN_MM) + " mm.";
}

export function checkJog(distance) {
  const value = number(distance);
  return Number.isFinite(value) && value !== 0 && Math.abs(value) <= MAX_JOG_MM
    ? "" : "Quãng đi khác 0 và không quá " + MAX_JOG_MM + " mm.";
}

export function checkCaptureSettings({ speedMmPerSec, settleMs, retries }) {
  const whole = (value, min, max) => Number.isInteger(number(value)) && number(value) >= min && number(value) <= max;
  if (!whole(speedMmPerSec, 1, 200)) return "Tốc độ là số nguyên từ 1 đến 200 mm/s.";
  if (!whole(settleMs, 0, 5000)) return "Thời gian chờ ổn định là số nguyên từ 0 đến 5000 ms.";
  if (!whole(retries, 0, MAX_RETRIES)) return "Số lần thử lại từ 0 đến " + MAX_RETRIES + ".";
  return "";
}

// 2026-11-30 17:11 (+07): nút mũi tên và vùng an toàn 4 góc.
export const JOG_STEPS = [1, 5, 10, 50, 100];
export const ORIGIN_CORNERS = {
  bl: "Dưới trái", tl: "Trên trái", br: "Dưới phải", tr: "Trên phải",
};

/** Mỗi mũi tên đi trục nào, bao nhiêu mm. Dấu khớp cơ khí hiện tại; góc gốc vẫn đảo chiều tương đối. */
export function padMoves(corner, step) {
  // 2026-11-30 19:06 (+07): đảo dấu — trái/phải và lên/xuống trước đó ngược với máy.
  const right = corner.endsWith("r") ? step : -step;
  const up = corner.startsWith("t") ? step : -step;
  return {
    up: { axis: "z", distance: up },
    down: { axis: "z", distance: -up },
    left: { axis: "x", distance: -right },
    right: { axis: "x", distance: right },
  };
}

/** Tốc độ jog trên panel điều khiển: 1–100 mm/s. */
export function checkJogSpeed(speed) {
  const value = number(speed);
  return Number.isInteger(value) && value >= 1 && value <= 100
    ? "" : "Tốc độ là số nguyên từ 1 đến 100 mm/s.";
}

// 2026-11-30 22:15 (+07): mạch phát tối đa 8000 xung/giây, trục Z 200 xung/mm nên chỉ đạt 40 mm/s.
export const Z_MAX_SPEED = 40;

/** Ghi chú khi tốc độ đặt cao hơn tốc độ trục Z chạy được; rỗng nếu không cần. */
export function speedNote(speed) {
  const value = number(speed);
  return value > Z_MAX_SPEED
    ? "Trục X chạy theo " + value + " mm/s, trục Z chỉ chạy tối đa khoảng " + Z_MAX_SPEED + " mm/s (vít me bước 8 mm)."
    : "";
}

export const ZONE_CORNERS = [
  ["endX", "Góc 2 · cuối ray ngang"],
  ["diagonal", "Góc 3 · góc chéo với gốc"],
  ["endZ", "Góc 4 · cuối ray đứng"],
];

/** Hình chữ nhật lớn nhất bắt đầu từ gốc mà không vượt góc nào; null khi chưa đủ 3 góc. */
export function zoneFromCorners(corners) {
  const { endX, diagonal, endZ } = corners;
  if (!endX || !diagonal || !endZ) return null;
  const down = value => Math.floor(value * 100) / 100;
  return { x: down(Math.min(endX.x, diagonal.x)), z: down(Math.min(diagonal.z, endZ.z)) };
}

/** Lý do không bấm được các nút điều khiển; chuỗi rỗng là bấm được. */
export function jogBlockReason(rail) {
  if (!rail) return "Chưa có trạng thái khung.";
  return rail.currentKind ? "Khung đang chạy: " + jobLabel(rail.currentKind).toLowerCase() + "." : "";
}
