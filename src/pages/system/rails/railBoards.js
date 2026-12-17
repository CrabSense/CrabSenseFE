import { isControllerOfKind, isPreparedControllerCode } from "../controllerGuide.js";

const isBoard = controller => Boolean(controller?.deviceCode)
  && isControllerOfKind("rail", controller.deviceCode, controller.deviceType);

const hhmm = value => {
  const time = new Date(value);
  return Number.isNaN(time.getTime()) ? "" : time.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
};

const STATE = { Online: "Online", Approved: "Đã duyệt", Pending: "Chờ duyệt", Unprovisioned: "Chờ đăng ký" };

/** Bộ mạch RailCam của các Kiosk trong khu, bỏ mạch đang gắn khung khác; mạch của khung đang sửa luôn có mặt. */
export function boardChoices(controllers, usedDeviceIds = new Set(), currentCode = "", kioskId) {
  const current = String(currentCode || "").toLowerCase();
  return (Array.isArray(controllers) ? controllers : [])
    .filter(item => isBoard(item) || (
      Boolean(kioskId) && item?.deviceType === "esp32-rail" &&
      item.edgeState === "Unprovisioned" && isPreparedControllerCode(item.deviceCode)
    ))
    .filter(item => kioskId === undefined || Boolean(kioskId && item.kioskId === kioskId))
    .filter(item => !usedDeviceIds.has(item.id) || String(item.deviceCode).toLowerCase() === current)
    .filter(item => !["Revoked", "Rejected"].includes(item.edgeState))
    .map(item => ({
      code: item.deviceCode,
      label: [item.deviceCode, item.ipAddress || "chưa có IP", STATE[item.edgeState] || item.edgeState,
        item.lastSeenAt ? "thấy " + hhmm(item.lastSeenAt) : "chưa có tín hiệu"].join(" · "),
    }));
}

export function nextRailCode(rails, areaId) {
  if (!areaId) return "";
  const used = new Set(rails.filter(rail => rail.farmingAreaId === areaId)
    .map(rail => String(rail.code || "").trim().toUpperCase()));
  let number = 1;
  const format = () => "RAY-" + String(number).padStart(3, "0");
  while (used.has(format())) number++;
  return format();
}
