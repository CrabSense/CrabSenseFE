// 2026-12-03 18:40 (+07): logic thuần của trang "Chụp ảnh huấn luyện" (tên file, đếm, kiểm hình cũ/trùng).
// 2026-12-03 19:10 (+07): chuyển sang System Admin; nhãn hiện là "Cua lột" và "Không lột"; ảnh lưu lên Drive qua BE.

export const TARGET = 300;
// 2026-12-03 19:35 (+07): thêm nhãn "Không thấy cua" (khung rỗng), mục tiêu 150 ảnh.
export const TARGETS = { normal: 300, molt: 300, none: 150 };

/** Hai nhãn, mỗi nhãn một thư mục con trong thư mục người dùng chọn. */
export const LABELS = {
  normal: { id: "normal", folder: "binh_thuong", title: "Bình thường", key: "n" },
  molt: { id: "molt", folder: "lot", title: "Cua đã lột", key: "m" },
  none: { id: "none", folder: "khong_cua", title: "Không thấy cua", key: "k" },
};
export const LABEL_LIST = [LABELS.molt, LABELS.normal, LABELS.none];

/** Ghi chú đi vào tên file: chỉ chữ, số, gạch; tối đa 24 ký tự. Rỗng thì bỏ. */
export function cleanNote(text) {
  return String(text || "")
    .normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D")
    .replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24);
}

const two = n => String(n).padStart(2, "0");

/** Tên file: <nhãn>_<yyyymmdd-hhmmss-mmm>[_<ghi chú>].jpg theo giờ máy. */
export function fileName(label, when, note = "", serial = 0) {
  const d = when instanceof Date ? when : new Date(when);
  const stamp = d.getFullYear() + two(d.getMonth() + 1) + two(d.getDate()) + "-"
    + two(d.getHours()) + two(d.getMinutes()) + two(d.getSeconds()) + "-" + String(d.getMilliseconds()).padStart(3, "0");
  const tail = cleanNote(note);
  return LABELS[label].folder + "_" + stamp + (serial ? "-" + serial : "") + (tail ? "_" + tail : "") + ".jpg";
}

export function progress(count, target = TARGET) {
  const done = Math.max(0, Number(count) || 0);
  return { count: done, target, percent: Math.min(100, Math.round((done / target) * 100)), finished: done >= target, left: Math.max(0, target - done) };
}

/** Nhãn nào còn thiếu nhiều nhất (để nhắc giữ hai nhãn cân bằng). Bằng nhau thì không nhắc. */
export function needMore(counts, target = TARGET) {
  const a = Math.min(counts.normal || 0, target);
  const b = Math.min(counts.molt || 0, target);
  if (a === b) return null;
  return a < b ? "normal" : "molt";
}

/** Hình từ camera ray: chỉ lưu hình mới (tối đa maxAgeMs) và khác hình vừa lưu. */
export function frameProblem(frame, lastSavedAt, now = Date.now(), maxAgeMs = 8000) {
  if (!frame?.takenAt) return "Chưa có hình từ camera.";
  const taken = new Date(frame.takenAt).getTime();
  if (!Number.isFinite(taken)) return "Chưa có hình từ camera.";
  if (now - taken > maxAgeMs) return "Hình đã cũ, chờ hình mới từ camera.";
  if (lastSavedAt && String(lastSavedAt) === String(frame.takenAt)) return "Hình này đã lưu rồi, chờ hình mới.";
  return "";
}

export function base64ToBytes(base64) {
  const binary = atob(String(base64 || ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** JPEG bắt đầu bằng FF D8 FF. */
export function isJpeg(bytes) {
  return bytes?.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}
