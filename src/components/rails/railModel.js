// 2026-11-30 00:21 (+07): chữ hiển thị, kiểm tra giá trị và dựng lưới ô cho khung ray camera.
export const SOFT_MARGIN_MM = 10;
export const MAX_RETRIES = 2;
export const MAX_JOG_MM = 2000;
export const DAY_LABELS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

const CODE_MESSAGES = {
  "BR-73": "Tài khoản của bạn không có quyền làm thao tác này.",
  "BR-74": "Khung ray chưa về gốc hoặc đang lỗi. Hãy về gốc trước.",
  "BR-75": "Tọa độ nằm ngoài khổ khung đã khai báo.",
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
  stop: {
    "BR-88": "Hộp này chưa nằm trong ô của khung.",
    "BR-78": "Khung đang chạy tới hộp này, chưa xóa điểm được.",
  },
  area: { "BR-78": "Khung đang chạy việc. Chờ xong rồi chuyển khu." },
  move: { "BR-75": "Điểm đến phải nằm trong khổ khung đã lưu." },
  interpolate: {
    "BR-88": "Cần lưu điểm dừng hợp lệ cho 3 ô góc: trên trái, trên phải, dưới trái.",
    "BR-75": "Nội suy ra điểm vượt giới hạn mềm. Kiểm tra lại 3 ô góc.",
  },
  layout: {
    "BR-75": "Số hàng và số cột phải là số nguyên từ 1 trở lên.",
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
  if (rail.error) return { key: "error", label: "Lỗi chuyển động", tone: "bad" };
  if (["Delayed", "KioskDelayed"].includes(rail.connection?.state)) return { key: "delayed", label: "Tín hiệu chậm", tone: "warn" };
  if (!rail.online) return { key: "offline", label: "Mất kết nối", tone: "neutral" };
  if (rail.currentKind) return { key: "busy", label: "Đang chạy", tone: "busy" };
  // 2026-11-30 22:58 (+07): đang chỉnh tay thì báo riêng, vì nút điều khiển bị khóa.
  if (rail.motorsReleased) return { key: "manual", label: "Đang chỉnh tay", tone: "warn" };
  if (!rail.homed) return { key: "unhomed", label: "Chưa về gốc", tone: "warn" };
  return { key: "ready", label: "Sẵn sàng", tone: "ok" };
}

/** Chữ dưới badge đỏ: vì sao dừng và làm gì tiếp. */
export function railFaultHelp(rail) {
  if (!rail?.error) return null;
  const why = String(rail.errorReason || "").trim()
    || "Mạch đã dừng khẩn cấp nên gốc không còn tin được.";
  const homeInstruction = rail.limitsEnabled
    ? "Kiểm tra bốn công tắc và dây NC; khi các công tắc đã đóng, dùng Tự tìm gốc."
    : "Kiểm tra dây NC và bật bảo vệ bốn công tắc ở thẻ Hiệu chuẩn trước khi chạy ray.";
  return {
    why,
    fix: homeInstruction,
  };
}

const NOTE_TAB = {
  calibration: "Mở Hiệu chuẩn",
  control: "Mở Lịch và điều khiển",
  history: "Mở Lịch sử chụp",
  status: "Mở Trạng thái",
};

/** Mọi trạng thái bất thường: vì sao và làm gì, kèm thẻ nên mở. */
export function railStatusNotes(rail) {
  if (!rail) return [];
  const notes = [];
  if (rail.enabled === false) {
    notes.push({
      key: "locked", tone: "warn", title: "Khung đang khóa", tab: null,
      why: "Quản trị hệ thống đang tạm khóa khung này.",
      fix: "Chỉ xem trạng thái và lịch sử. Nhờ quản trị hệ thống mở khóa trước khi thiết lập hay điều khiển.",
    });
  }
  const fault = railFaultHelp(rail);
  if (fault) {
    notes.push({ key: "error", tone: "bad", title: "Lỗi chuyển động", tab: "calibration", ...fault });
  }
  if (rail.online === false && (!rail.connection || ["Offline", "KioskOffline"].includes(rail.connection.state))) {
    notes.push({
      key: "offline", tone: "warn", title: "Mất kết nối", tab: "status",
      why: "Kiosk hoặc mạch không gửi tin trong khoảng thời gian cho phép.",
      fix: "Kiểm tra Kiosk, nguồn điện của mạch và Wi-Fi. Khi có tín hiệu, trạng thái sẽ tự cập nhật.",
    });
  }
  if (!rail.kioskId && (!rail.connection || rail.connection.state === "Unlinked")) {
    notes.push({
      key: "kiosk", tone: "warn", title: "Chưa ghép Kiosk", tab: null,
      why: "Khung chưa gắn máy Kiosk nên lệnh và ảnh không đi được.",
      fix: "Chọn Kết nối Kiosk trên trang Khung ray camera và chọn Kiosk cùng khu.",
    });
  }
  if (rail.schedulePaused) {
    notes.push({
      key: "paused", tone: "warn", title: "Lịch đang dừng", tab: "control",
      why: "Lịch chụp bị tạm sau khi mất liên lạc, đổi giới hạn, hoặc bấm dừng.",
      fix: "Kiểm tra điểm dừng rồi vào thẻ Lịch và điều khiển bấm Cho lịch chạy lại.",
    });
  }
  if (rail.gap) {
    notes.push({
      key: "gap", tone: "warn", title: "Có hụt ảnh", tab: "history",
      why: "Có hộp không chụp được sau số lần thử trong cửa sổ lịch.",
      fix: "Xem Lịch sử chụp hộp nào hụt. Kiểm tra camera, điểm dừng, rồi chạy lịch hoặc yêu cầu chụp lại.",
    });
  }
  if (rail.motorsReleased) {
    notes.push({
      key: "manual", tone: "warn", title: "Đang chỉnh tay", tab: "control",
      why: "Động cơ đang nhả lực nên nút điều khiển trên màn hình bị khóa.",
      fix: "Bấm Khóa động cơ trên thẻ Lịch và điều khiển, hoặc đặt gốc nếu vừa dịch khung bằng tay.",
    });
  }
  if (!rail.homed && !rail.error) {
    notes.push({
      key: "unhomed", tone: "warn", title: "Chưa về gốc", tab: "calibration",
      why: "Khung chưa có gốc tin được, lệnh đi tới điểm và lịch chụp chưa chạy.",
      fix: rail.limitsEnabled ? "Kiểm tra công tắc rồi bấm Tự tìm gốc ở thẻ Hiệu chuẩn." : "Bật bảo vệ bốn công tắc NC ở thẻ Hiệu chuẩn, rồi tự tìm gốc.",
    });
  }
  return notes.map(note => ({ ...note, action: NOTE_TAB[note.tab] || "" }));
}

export const JOB_LABELS = {
  home: "Về gốc",
  setzero: "Đặt gốc",
  manual: "Dịch khung",
  goto: "Đưa camera tới điểm",
  release: "Nhả động cơ",
  hold: "Khóa động cơ",
  limits_on: "Bật bảo vệ công tắc",
  limits_off: "Tắt bảo vệ công tắc",
  immediate: "Chụp theo yêu cầu",
  scheduled: "Chụp theo lịch",
  makeup: "Chụp bù hộp lỗi",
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

// 2026-12-03 17:30 (+07): tiến trình việc đang chạy theo từng bước, và kết quả từng lượt (có lưu ảnh hay chưa) cho nhật ký.
const CAPTURE_KINDS = ["scheduled", "immediate", "makeup"];
export const isCaptureKind = kind => CAPTURE_KINDS.includes(kind);

/** Các bước của việc đang chạy; null khi khung đang rảnh. state: done | active | todo */
export function jobSteps(rail, slots = []) {
  if (!rail?.currentKind) return null;
  const kind = rail.currentKind;
  const phase = rail.currentPhase || "moving";
  const box = slots.find(slot => slot.boxId === rail.currentBoxId);
  const target = box ? box.boxCode : rail.currentBoxId ? "hộp ngoài lưới" : "";
  const capture = isCaptureKind(kind) && Boolean(target);
  const labels = capture
    ? ["Đã gửi lệnh, chờ mạch nhận",
      "Mạch đã nhận lệnh, đang di chuyển tới " + target,
      "Đã tới điểm, chờ khung ổn định rồi chụp ảnh",
      "Lưu ảnh và hoàn tất"]
    : ["Đã gửi lệnh, chờ mạch nhận", "Mạch đang thực hiện: " + jobLabel(kind).toLowerCase(), "Hoàn tất"];
  const at = { moving: 0, received: 1, stopped: capture ? 2 : 1 }[phase] ?? 0;
  return {
    title: jobLabel(kind) + (target ? " · " + target : ""),
    steps: labels.map((label, index) => ({ label, state: index < at ? "done" : index === at ? "active" : "todo" })),
  };
}

/** Một lượt trong nhật ký: kết quả bằng chữ dễ hiểu, và đã lưu ảnh hay chưa. */
export function runOutcome(run) {
  const capture = isCaptureKind(run?.kind);
  const phase = run?.phase;
  if (!run?.finishedAt && ["moving", "received", "stopped"].includes(phase)) {
    return { tone: "busy", text: "Đang chạy: " + phaseInfo(phase).label.toLowerCase(), saved: null };
  }
  if (phase === "done") {
    if (!capture) return { tone: "ok", text: "Hoàn tất", saved: null };
    return run.mediaAssetId
      ? { tone: "ok", text: "Đã chụp và lưu ảnh", saved: true }
      : { tone: "warn", text: "Hoàn tất nhưng chưa thấy ảnh được lưu", saved: false };
  }
  if (phase === "gap") {
    return { tone: "warn", text: "Hụt ảnh sau " + (run.attempts || 0) + " lần thử", saved: false };
  }
  const info = phaseInfo(phase);
  return { tone: info.tone, text: info.label, saved: capture ? Boolean(run?.mediaAssetId) : null };
}

/** Lý do mạch từ chối, lấy từ lượt chạy vừa xong. */
export function motionFailReason(run) {
  if (!run || !["failed", "fault", "lost", "unknown"].includes(run.phase)) return "";
  return String(run.reason || "").trim() || "Mạch từ chối lệnh.";
}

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

// 2026-12-01 19:25 (+07): lưới vẽ hộp theo chỗ nằm thật (điểm dừng) giống sơ đồ Hiệu chuẩn: Z lớn ở trên, X nhỏ bên trái.
// tier, column, key của ô vẫn là ô đã lưu (máy chủ xếp thứ tự chụp theo đó); name là tên theo chỗ vẽ.
const SAME_LINE_MM = 50; // hai điểm lệch nhau không quá mức này là cùng một hàng hoặc cột
const stopLines = values => [...values].sort((a, b) => a - b)
  .filter((value, i, all) => i === 0 || value - all[i - 1] > SAME_LINE_MM);
const lineOf = (starts, value) => starts.filter(start => start <= value).length - 1;

/** Ô đã lưu → chỗ vẽ. null khi điểm dừng không tạo đúng số hàng, số cột: vẽ theo ô đã lưu. */
function placesByStop(tiers, columns, slots) {
  const taught = slots.filter(slot => slot.stopX != null && slot.stopZ != null);
  const xs = stopLines(taught.map(slot => slot.stopX));
  const zs = stopLines(taught.map(slot => slot.stopZ));
  if (!taught.length || xs.length !== columns || zs.length !== tiers) return null;
  const places = new Map(taught.map(slot => [slot.tier + ":" + slot.column,
    (tiers - 1 - lineOf(zs, slot.stopZ)) * columns + lineOf(xs, slot.stopX)]));
  const used = new Set(places.values());
  if (used.size !== taught.length) return null;
  // Ô trống và hộp chưa có điểm dừng lấp vào các chỗ còn lại theo thứ tự.
  let next = 0;
  for (let cell = 0; cell < tiers * columns; cell++) {
    const key = Math.floor(cell / columns) + ":" + (cell % columns);
    if (places.has(key)) continue;
    while (used.has(next)) next++;
    places.set(key, next++);
  }
  return places;
}

export function gridLayout(tiers, columns, slots = [], linkedToRow = false) {
  const byCell = new Map(slots.map(slot => [slot.tier + ":" + slot.column, slot]));
  // The rack's physical tier and column are authoritative, even after every stop is measured.
  const places = linkedToRow ? null : placesByStop(tiers, columns, slots);
  const rows = Array.from({ length: Math.max(0, tiers) }, () => Array(Math.max(0, columns)).fill(null));
  rows.forEach((_, tier) => {
    for (let column = 0; column < columns; column++) {
      const key = tier + ":" + column;
      const at = places ? places.get(key) : tier * columns + column;
      const row = Math.floor(at / columns);
      rows[row][at % columns] = { tier, column, key, name: cellName(row, at % columns), slot: byCell.get(key) || null };
    }
  });
  const bottomUp = linkedToRow;
  return { rows: bottomUp ? rows.reverse() : rows, bottomUp };
}

export function buildGrid(tiers, columns, slots = []) {
  return gridLayout(tiers, columns, slots).rows;
}

/** Tên ô của một hộp theo chỗ vẽ trên lưới. */
export const slotCellName = (tiers, columns, slots, slot, linkedToRow = false) =>
  linkedToRow ? cellName(slot.tier, slot.column) :
  buildGrid(tiers, columns, slots).flat().find(cell => cell.key === slot.tier + ":" + slot.column)?.name
    || cellName(slot.tier, slot.column);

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
  const inside = (value, max) => Number.isFinite(number(value)) && number(value) >= 0 && number(value) <= Number(max);
  return inside(x, maxX) && inside(z, maxZ)
    ? ""
    : "Điểm phải nằm trong khổ X 0–" + formatMm(maxX) + " mm, Z 0–" + formatMm(maxZ) + " mm.";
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

// 2026-12-01 13:34 (+07): bước mũi tên kéo 1–1000 mm (0 mm không dịch khung).
// Chưa gốc thì mạch (jog_max) từ chối quãng lớn hơn 100 mm.
export const JOG_STEP_MIN = 1;
export const JOG_STEP_MAX = 1000;
export const JOG_UNHOMED_MAX = 100;
export const jogStepCap = () => JOG_STEP_MAX;
/** Màn hình: gốc dưới trái, lên +Z, phải +X. Mạch đếm ngược nên lệnh gửi đi phải đổi dấu. */
export function viewMm(value) {
  if (value == null || value === "") return value;
  const n = Number(value);
  return n === 0 ? 0 : -n;
}
export function viewPose(rail) {
  if (!rail || rail.positionX == null || rail.positionZ == null) return null;
  // A rack uses the same absolute X/Z in goto, the Kiosk report and the stored stop.
  if (rail.farmingRowId) return { x: Number(rail.positionX), z: Number(rail.positionZ) };
  return { x: viewMm(rail.positionX), z: viewMm(rail.positionZ) };
}
export function machineJog(distance) {
  return -Number(distance);
}
export function jogDirectionBlocked(rail, direction) {
  const bit = { left: 1, right: 2, down: 4, up: 8 }[direction];
  return rail.limitsEnabled === true && Boolean(rail.limitOpen & bit);
}
export function padMoves(step) {
  return {
    up: { axis: "z", distance: step },
    down: { axis: "z", distance: -step },
    left: { axis: "x", distance: -step },
    right: { axis: "x", distance: step },
  };
}

// 2026-11-30 22:58 (+07): tốc độ tính theo phần trăm. 100 % = 8000 xung/giây trên mỗi trục;
// đai GT2 (80 xung/mm) và vít đứng bước 8 mm (400 xung/mm) là khoảng 100 và 20 mm/s.
export const speedMm = percent => ({ x: percent, z: percent / 5 });
export function speedText(percent) {
  const speed = speedMm(percent);
  return "Trục ngang khoảng " + formatMm(speed.x) + " mm/s, trục đứng khoảng " + formatMm(speed.z) + " mm/s.";
}

export const ZONE_CORNERS = [
  ["endX", "Góc 2 · cuối ray ngang"],
  ["diagonal", "Góc 3 · góc chéo với gốc"],
  ["endZ", "Góc 4 · cuối ray đứng"],
];
export const TEACH_POINTS = ["1", "2", "3", "4"];
export const DEFAULT_ZONE_MARKS = {
  1: { x: 0, z: 0 },
  2: { x: 0, z: 450 },
  3: { x: 630, z: 450 },
  4: { x: 630, z: 0 },
};
const DEFAULT_STOPS = {
  "1,1": { x: 130, z: 150 },
  "1,2": { x: 130, z: 300 },
  "2,1": { x: 130, z: 450 },
  "2,2": { x: 430, z: 450 },
  "3,1": { x: 430, z: 300 },
  "3,2": { x: 430, z: 150 },
};
// 2026-12-01 18:40 (+07): bảng trên đánh số tầng, cột từ 1 còn ô của khung đánh số từ 0; trước đây điền nhầm ô và bỏ sót.
export const defaultStop = (tier, column) => DEFAULT_STOPS[(tier + 1) + "," + (column + 1)] || null;

/** Đủ 4 điểm thì vùng chạy là hình chữ nhật từ gốc tới max X và max Z. */
export function zoneFromPoints(marks) {
  const points = TEACH_POINTS.map(key => marks[key]).filter(Boolean);
  if (points.length < 4) return null;
  const down = value => Math.floor(value * 100) / 100;
  return {
    x: down(Math.max(...points.map(point => Number(point.x) || 0))),
    z: down(Math.max(...points.map(point => Number(point.z) || 0))),
  };
}

/** Khổ sơ đồ 2D: gồm cả tọa độ âm. Sàn max 100 mm, min 0 nếu chưa có điểm âm. */
export function planeExtent(rail = {}, marks = {}, slots = []) {
  const nums = list => list.map(Number).filter(Number.isFinite);
  const xs = nums([0, rail.maxX, rail.positionX, ...Object.values(marks).map(point => point?.x), ...slots.map(slot => slot.stopX)]);
  const zs = nums([0, rail.maxZ, rail.positionZ, ...Object.values(marks).map(point => point?.z), ...slots.map(slot => slot.stopZ)]);
  return {
    minX: Math.min(0, ...xs),
    minZ: Math.min(0, ...zs),
    x: Math.max(100, ...xs),
    z: Math.max(100, ...zs),
  };
}

/** mm → pixel SVG. minX/minZ mặc định 0 nên gốc dưới trái khi chưa có điểm âm. */
export function planeDot(x, z, extent, box) {
  const minX = extent.minX ?? 0;
  const minZ = extent.minZ ?? 0;
  const spanX = (extent.x || 1) - minX || 1;
  const spanZ = (extent.z || 1) - minZ || 1;
  return {
    x: box.left + (((Number(x) || 0) - minX) / spanX) * box.width,
    y: box.top + box.height - (((Number(z) || 0) - minZ) / spanZ) * box.height,
  };
}

/** Hình chữ nhật lớn nhất bắt đầu từ gốc mà không vượt góc nào; null khi chưa đủ 3 góc. */
export function zoneFromCorners(corners) {
  const { endX, diagonal, endZ } = corners;
  if (!endX || !diagonal || !endZ) return null;
  const down = value => Math.floor(value * 100) / 100;
  return { x: down(Math.min(endX.x, diagonal.x)), z: down(Math.min(diagonal.z, endZ.z)) };
}

/** rail.position* đã là tọa độ màn hình (gốc dưới trái). Sau gốc: không âm, không vượt khổ khai báo. */
export function jogPastFrame(rail, axis, distance) {
  if (!rail?.homed) return "";
  const now = Number(axis === "z" ? rail.positionZ : rail.positionX);
  const at = (Number.isFinite(now) ? now : 0) + Number(distance);
  if (at < -0.01) return "Đã ở gốc dưới trái. Xuống hoặc trái nữa thì ra ngoài khung.";
  const max = Number(axis === "z" ? rail.maxZ : rail.maxX);
  if (!(max > 0)) return "";
  return at > max + 0.01
    ? "Vượt khổ khung X " + formatMm(rail.maxX) + " × Z " + formatMm(rail.maxZ) + " mm."
    : "";
}

/** Lý do không bấm được các nút điều khiển; chuỗi rỗng là bấm được. */
export function jogBlockReason(rail, allowOpenLimits = false) {
  if (!rail) return "Chưa có trạng thái khung.";
  if (rail.online === false) return "Mất kết nối. Chưa đọc được trạng thái công tắc hiện tại.";
  if (rail.limitsEnabled !== false) {
    if (rail.limitsEnabled == null) return "Chưa nhận trạng thái bảo vệ NC từ ESP.";
    if (rail.limitOpen == null) return "Chưa nhận trạng thái bốn công tắc từ ESP.";
    if (!allowOpenLimits && rail.limitOpen !== 0) {
      const names = ["trái", "phải", "dưới", "trên"].filter((_, i) => rail.limitOpen & (1 << i));
      return `Công tắc biên ${names.join(", ")} đang báo hở. Khi cả bốn biên đóng, có thể gửi lệnh tay mới.`;
    }
  }
  if (rail.currentKind) return "Khung đang chạy: " + jobLabel(rail.currentKind).toLowerCase() + ".";
  return rail.motorsReleased ? "Đang chỉnh tay. Bấm Khóa động cơ để điều khiển bằng nút." : "";
}

// 2026-12-01 10:38 (+07): đưa camera tới điểm cần đã đặt gốc, vì mạch đi theo tọa độ.
export function rackHomeBlock(rail, allowOpenLimits = false) {
  if (rail.controlDisabled) return "Máy chủ đang khóa điều khiển phần cứng.";
  if (rail.enabled === false) return "Khung đang bị tạm khóa.";
  if (!rail.online) return "Chờ Kiosk và controller trực tuyến.";
  return jogBlockReason(rail, allowOpenLimits);
}

export function moveBlockReason(rail, target) {
  if (rail?.farmingRowId) {
    const pose = viewPose(rail);
    const mask = rail.limitOpen;
    const leavesOpenLimits = target && pose && mask > 0 && mask <= 15
      && (!(mask & 1) || target.x > pose.x) && (!(mask & 2) || target.x < pose.x)
      && (!(mask & 4) || target.z > pose.z) && (!(mask & 8) || target.z < pose.z);
    return rackHomeBlock(rail, leavesOpenLimits)
      || ((!rail.homed || !rail.lastHomedAt || rail.error) && "Đưa ray về gốc trước khi di chuyển.")
      || (!(rail.maxX > 0 && rail.maxZ > 0) && "Lưu hành trình X và Z trước khi di chuyển.")
      || (!pose && "Chưa nhận được vị trí camera.") || "";
  }
  const blocked = jogBlockReason(rail);
  if (blocked) return blocked;
  return !rail.homed || rail.error ? (rail.limitsEnabled ? "Tự tìm gốc trước khi đưa camera tới điểm." : "Đặt gốc trước khi đưa camera tới điểm.") : "";
}

// 2026-12-01 19:12 (+07): lý do chưa bấm được "Chạy lịch ngay"; rỗng là bấm được.
export function runNowBlockReason(rail, slots = []) {
  if (!rail) return "Chưa có trạng thái khung.";
  if (rail.enabled === false) return "Khung đang bị tạm khóa.";
  if (rail.schedulePaused) return "Lịch đang dừng. Bấm Cho lịch chạy lại trước.";
  if (!rail.online) return "Khung đang mất kết nối.";
  const first = slotList(slots).find(({ slot, order }) =>
    order > 0 && (!rail.farmingRowId || slot.crabCodes?.length !== 0))?.slot;
  const target = first?.stopX != null && first.stopZ != null
    ? { x: first.stopX, z: first.stopZ }
    : undefined;
  const blocked = moveBlockReason(rail, target);
  if (blocked) return blocked;
  if (first) return "";
  return rail.farmingRowId
    ? "Chưa có hộp có cua đang bật và có điểm dừng hợp lệ."
    : "Chưa có hộp nào đang bật và có điểm dừng hợp lệ.";
}

export function checkTarget(x, z, maxX, maxZ) {
  if (!(Number(maxX) > 0 && Number(maxZ) > 0)) return "Lưu giới hạn X, Z trước khi đưa camera tới điểm.";
  return checkStop(x, z, maxX, maxZ);
}

/** ESP xác nhận chế độ chỉnh tay; trạng thái bình thường dùng cấu hình giữ lực của mạch. */
export function motorMode(rail) {
  if (!rail.online) return { key: "unknown", label: "Chưa rõ chế độ (mất kết nối)", tone: "neutral" };
  if (rail.motorsReleased) return { key: "released", label: "Đang chỉnh tay · động cơ đã nhả", tone: "warn" };
  if (!rail.currentKind && rail.limitsEnabled === true && rail.limitOpen > 0) {
    return { key: "held", label: "Đã dừng · động cơ giữ lực", tone: "warn" };
  }
  return { key: "held", label: "Động cơ đang giữ lực", tone: "ok" };
}

const ONLINE = new Set(["online", "connected", "active", "running"]);

function isOnline(device) {
  return ONLINE.has(String(device?.status || "").toLowerCase());
}

function isRailBoard(device) {
  const type = String(device?.deviceType || "").toLowerCase();
  return type === "esp32" || type.includes("rail");
}

/** Mạch rảnh: đúng khu hoặc chưa gán khu, không gắn khung khác, đang kết nối. Khi sửa thì giữ mạch đang dùng. */
export function idleBoards(devices = [], rails = [], { areaId, currentDeviceId } = {}) {
  const used = new Set(rails.map(rail => rail.controllerDeviceId).filter(id => id && id !== currentDeviceId));
  return devices.filter(device => {
    if (!device?.id || used.has(device.id) || !isRailBoard(device)) return false;
    if (areaId && device.farmingAreaId && device.farmingAreaId !== areaId) return false;
    return device.id === currentDeviceId || isOnline(device);
  });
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

// 2026-12-01 18:18 (+07): đưa camera tới hộp bằng các lệnh nhích như nút mũi tên: ngang trước, dọc sau.
// Không dùng lệnh đi thẳng tới tọa độ vì mạch đang nhận ngược dấu ở lệnh đó.
const BOX_NEAR_MM = 0.5;
const BOX_MAX_JOGS = 8;

// 2026-12-01 18:26 (+07): web chờ một lệnh nhích ít nhất 2 phút; quãng dài ở tốc độ thấp thì chờ gấp rưỡi thời gian chạy, thêm 1 phút.
export function jogWaitMs(percent, axis, distance) {
  const speed = speedMm(Math.min(100, Math.max(1, Number(percent) || 20)))[axis];
  return Math.max(120000, Math.ceil((Math.abs(Number(distance)) / speed) * 1500) + 60000);
}

/** Các đoạn còn phải đi (tọa độ màn hình); rỗng là đã ở hộp, null là chưa tính được. */
export function boxLegs(rail, slot) {
  const pose = viewPose(rail);
  if (!pose || slot?.stopX == null || slot?.stopZ == null) return null;
  return [["x", Number(slot.stopX) - pose.x], ["z", Number(slot.stopZ) - pose.z]]
    .filter(([, away]) => Math.abs(away) >= BOX_NEAR_MM)
    .map(([axis, away]) => ({
      axis,
      distance: Math.round(Math.max(-JOG_STEP_MAX, Math.min(JOG_STEP_MAX, away)) * 100) / 100,
    }));
}

/** Lý do chưa đưa camera tới hộp được; chuỗi rỗng là bấm được. */
export function boxMoveBlockReason(rail, slot) {
  if (slot?.stopX == null || slot?.stopZ == null) return "Hộp chưa có điểm. Bấm Gán điểm trước.";
  if (!rail) return "Chưa có trạng thái khung.";
  if (rail.enabled === false) return "Khung đang bị tạm khóa.";
  if (!rail.online) return "Khung đang mất kết nối.";
  const blocked = moveBlockReason(rail);
  if (blocked) return blocked;
  if (!viewPose(rail)) return "Chưa rõ vị trí camera.";
  if (rail.farmingRowId) {
    return slot.stopStatus === "valid" ? checkStop(slot.stopX, slot.stopZ, rail.maxX, rail.maxZ) : "Cần đo lại điểm dừng của hộp.";
  }
  const seen = { ...rail, positionX: viewMm(rail.positionX), positionZ: viewMm(rail.positionZ) };
  return ["x", "z"].map(axis => {
    const target = Number(axis === "z" ? slot.stopZ : slot.stopX);
    return jogPastFrame(seen, axis, target - (axis === "z" ? seen.positionZ : seen.positionX));
  }).find(Boolean) || "";
}

/**
 * Đi từng đoạn, đọc lại vị trí sau mỗi đoạn. Bị bấm Dừng, khung báo không cho chạy hoặc camera không tới nơi
 * thì ném lỗi, không gửi đoạn tiếp theo.
 */
export async function driveToBox({ slot, readStatus, jog, stopped }) {
  const halted = "Đã dừng. Camera chưa tới hộp.";
  for (let sent = 0; sent <= BOX_MAX_JOGS; sent += 1) {
    if (stopped()) throw new Error(halted);
    const rail = await readStatus();
    const why = boxMoveBlockReason(rail, slot);
    if (why) throw new Error(why);
    const [leg] = boxLegs(rail, slot);
    if (!leg) return;
    if (sent === BOX_MAX_JOGS) break;
    if (stopped()) throw new Error(halted);
    await jog(leg.axis, machineJog(leg.distance), jogWaitMs(rail.speedPercent, leg.axis, leg.distance));
    if (stopped()) throw new Error(halted);
    const after = viewPose(await readStatus());
    const reached = viewPose(rail)[leg.axis] + leg.distance;
    if (!after || Math.abs(after[leg.axis] - reached) > BOX_NEAR_MM) {
      throw new Error("Camera chưa đi hết đoạn trục " + leg.axis.toUpperCase() + " nên đã ngưng. Kiểm tra khung rồi bấm lại.");
    }
  }
  throw new Error("Chưa tới được hộp sau nhiều lần nhích. Kiểm tra điểm của hộp.");
}

// 2026-12-01 22:06 (+07): 4 góc vùng chạy do controller giữ, dạng "x,z;x,z;x,z;x,z"; góc chưa ghi để trống.
export function decodeCorners(text) {
  const marks = {};
  String(text || "").split(";").forEach((part, index) => {
    const key = TEACH_POINTS[index];
    const values = part.split(",");
    if (key && values.length === 2 && values.every(value => value !== "" && Number.isFinite(Number(value)))) {
      marks[key] = { x: Number(values[0]), z: Number(values[1]) };
    }
  });
  return marks;
}
export function encodeCorners(marks) {
  const mm = value => Math.round(Number(value) * 100) / 100;
  return TEACH_POINTS.map(key => (marks[key] ? mm(marks[key].x) + "," + mm(marks[key].z) : "")).join(";");
}

// 2026-12-03 15:00 (+07): xoay và lật hình camera khi xem (chỉ đổi cách hiển thị trên trình duyệt, không đổi ảnh gốc).
export const normalizeView = value => {
  const rot = Number(value?.rot);
  return { rot: [0, 90, 180, 270].includes(rot) ? rot : 0, flip: value?.flip === true };
};
export const rotateView = (view, step = 90) => ({ ...normalizeView(view), rot: (normalizeView(view).rot + step + 360) % 360 });
export const flipView = view => ({ ...normalizeView(view), flip: !normalizeView(view).flip });
export const viewTransform = view => {
  const { rot, flip } = normalizeView(view);
  return "translate(-50%, -50%) rotate(" + rot + "deg)" + (flip ? " scaleX(-1)" : "");
};
export const viewSwapsSides = view => normalizeView(view).rot % 180 === 90;

// 2026-12-03 15:15 (+07): quản trị hệ thống khai báo kích thước vật lý (hành trình X, Z, mm) khi đăng ký hoặc sửa khung.
// Để trống cả hai thì không gửi (BE giữ nguyên); điền thì phải đủ cả hai và lớn hơn hai lần biên mềm.
export function travelBody(maxX, maxZ) {
  const x = String(maxX ?? "").trim().replace(",", ".");
  const z = String(maxZ ?? "").trim().replace(",", ".");
  if (x === "" && z === "") return { body: {}, error: "" };
  if (x === "" || z === "") return { body: {}, error: "Điền đủ cả X và Z, hoặc để trống cả hai." };
  const error = checkLimits(x, z);
  if (error) return { body: {}, error };
  return { body: { maxX: Number(x), maxZ: Number(z) }, error: "" };
}
