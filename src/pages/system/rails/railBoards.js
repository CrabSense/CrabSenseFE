// 2026-12-02 23:45 (+07): danh sách bộ mạch RailCam đang nối vào Kiosk của khu để chọn khi đăng ký hoặc sửa khung ray.
const isBoard = controller => /^RailCam-/i.test(String(controller?.deviceCode || ""));

const hhmm = value => {
  const time = new Date(value);
  return Number.isNaN(time.getTime()) ? "" : time.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
};

const STATE = { Online: "Online", Approved: "Đã duyệt", Pending: "Chờ duyệt", Rejected: "Bị từ chối", Revoked: "Bị thu hồi" };

/** Bộ mạch RailCam của các Kiosk trong khu, bỏ mạch đang gắn khung khác; mạch của khung đang sửa luôn có mặt. */
export function boardChoices(controllers, usedDeviceIds = new Set(), currentCode = "") {
  const current = String(currentCode || "").toLowerCase();
  return (Array.isArray(controllers) ? controllers : [])
    .filter(isBoard)
    .filter(item => !usedDeviceIds.has(item.id) || String(item.deviceCode).toLowerCase() === current)
    .filter(item => item.edgeState !== "Revoked")
    .map(item => ({
      code: item.deviceCode,
      label: [item.deviceCode, item.ipAddress || "chưa có IP", STATE[item.edgeState] || item.edgeState,
        item.lastSeenAt ? "thấy " + hhmm(item.lastSeenAt) : "chưa có tín hiệu"].join(" · "),
    }));
}
