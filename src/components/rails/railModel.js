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
  delete: { "BR-78": "Khung đang chạy việc. Chờ xong hoặc hủy việc rồi gỡ." },
  cancel: { "BR-78": "Không có việc nào đang chạy để hủy." },
  stop: { "BR-88": "Hộp này chưa nằm trong ô của khung." },
  area: { "BR-78": "Khung đang chạy việc. Chờ xong rồi chuyển khu." },
  move: { "BR-75": "Điểm đến phải nằm trong giới hạn đã lưu và cách mép ít nhất 10 mm." },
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
  // 2026-11-30 22:58 (+07): đang chỉnh tay thì báo riêng, vì nút điều khiển bị khóa.
  if (rail.motorsReleased) return { key: "manual", label: "Đang chỉnh tay", tone: "warn" };
  if (!rail.homed) return { key: "unhomed", label: "Chưa về gốc", tone: "warn" };
  return { key: "ready", label: "Sẵn sàng", tone: "ok" };
}

export const JOB_LABELS = {
  home: "Về gốc",
  setzero: "Đặt gốc",
  manual: "Dịch khung",
  goto: "Đưa camera tới điểm",
  release: "Nhả động cơ",
  hold: "Khóa động cơ",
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

// 2026-11-30 23:04 (+07): cua trong hộp và danh sách hộp theo thứ tự chụp.
/** Ảnh chụp chỉ gắn với một con cua khi hộp có đúng một con. */
export function crabText(slot) {
  const codes = slot?.crabCodes;
  if (!codes) return "—";
  if (codes.length === 0) return "Chưa có cua";
  return codes.length === 1 ? codes[0] : codes.length + " con: " + codes.join(", ");
}

/** Xếp theo tầng rồi cột như máy chủ; hộp tắt, tạm dừng hoặc chưa có điểm dừng thì không có lượt. */
export function slotList(slots = []) {
  let next = 0;
  return [...slots].sort((a, b) => a.tier - b.tier || a.column - b.column).map(slot => {
    const status = !slot.enabled ? { label: "Đang tắt", tone: "neutral" }
      : slot.paused ? { label: "Tạm dừng", tone: "warn" } : { label: "Đang bật", tone: "ok" };
    const joins = slot.enabled && !slot.paused && slot.stopStatus === "valid";
    return { slot, status, order: joins ? ++next : 0 };
  });
}

// 2026-12-01 10:42 (+07): tóm tắt cấu trúc giá và số hộp được chụp theo lịch.
export function railSummary(tiers, columns, slots = []) {
  return {
    cells: tiers * columns,
    placed: slots.length,
    withStop: slots.filter(slot => slot.stopStatus === "valid").length,
    off: slots.filter(slot => !slot.enabled).length,
    scheduled: slotList(slots).filter(item => item.order > 0).length,
  };
}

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

export function checkCaptureSettings({ speedPercent, settleMs, retries }) {
  const whole = (value, min, max) => Number.isInteger(number(value)) && number(value) >= min && number(value) <= max;
  if (!whole(speedPercent, 1, 100)) return "Tốc độ từ 1 đến 100 %.";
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

// 2026-11-30 22:58 (+07): tốc độ tính theo phần trăm. 100 % = 8000 xung/giây trên mỗi trục;
// với dây đai GT2 (40 xung/mm) và vít me bước 8 mm (200 xung/mm) là khoảng 200 và 40 mm/s.
export const speedMm = percent => ({ x: percent * 2, z: Math.round(percent * 4) / 10 });
export function speedText(percent) {
  const speed = speedMm(percent);
  return "Trục ngang khoảng " + formatMm(speed.x) + " mm/s, trục đứng khoảng " + formatMm(speed.z) + " mm/s.";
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
  if (rail.currentKind) return "Khung đang chạy: " + jobLabel(rail.currentKind).toLowerCase() + ".";
  return rail.motorsReleased ? "Đang chỉnh tay. Bấm Khóa động cơ để điều khiển bằng nút." : "";
}

// 2026-12-01 10:38 (+07): đưa camera tới điểm cần đã đặt gốc, vì mạch đi theo tọa độ.
export function moveBlockReason(rail) {
  const blocked = jogBlockReason(rail);
  if (blocked) return blocked;
  return !rail.homed || rail.error ? "Đặt gốc trước khi đưa camera tới điểm." : "";
}

export function checkTarget(x, z, maxX, maxZ) {
  if (!(Number(maxX) > 0 && Number(maxZ) > 0)) return "Lưu giới hạn X, Z trước khi đưa camera tới điểm.";
  return checkStop(x, z, maxX, maxZ);
}

/** Chế độ động cơ theo tin mới nhất mạch báo về. Mất kết nối thì không khẳng định đang giữ lực. */
export function motorMode(rail) {
  if (rail.motorsReleased) return { key: "released", label: "Chỉnh tay: động cơ đã nhả", tone: "warn" };
  if (!rail.online) return { key: "unknown", label: "Chưa rõ chế độ (mất kết nối)", tone: "neutral" };
  return { key: "held", label: "Động cơ đang giữ lực", tone: "ok" };
}

// 2026-11-30 23:52 (+07): khung chưa khai camera riêng thì ảnh ghi theo bộ điều khiển, nên cho gán bộ điều khiển đó vào AI.
export function aiCameraOptions(cameras = [], rails = [], assignments = []) {
  const taken = new Set([...cameras.map(item => item.id), ...assignments.map(item => item.deviceId)]);
  const fromRails = rails.filter(rail => !rail.cameraDeviceId && !taken.has(rail.controllerDeviceId))
    .map(rail => ({ id: rail.controllerDeviceId, deviceCode: rail.controllerCode, name: "Khung ray " + rail.code }));
  const assigned = new Set(assignments.map(item => item.deviceId));
  return [...cameras.filter(item => !assigned.has(item.id)), ...fromRails];
}

// 2026-12-01 13:45 (+07): danh sách controller để chọn cho khung ray.
export function boardsOfArea(boards, areaId) {
  return (boards || []).filter(board => board.farmingAreaId === areaId);
}

export function boardLabel(board) {
  return [board.deviceCode, board.kioskCode && "Kiosk " + board.kioskCode, board.ipAddress].filter(Boolean).join(" · ");
}
