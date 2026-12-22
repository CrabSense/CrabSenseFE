const states = {
  Online: ["ok", "Trực tuyến"],
  Offline: ["neutral", "Ngoại tuyến"],
  Warning: ["warn", "Tín hiệu chậm"],
  Delayed: ["warn", "Mạch báo chậm"],
  NoController: ["warn", "Chưa ghép controller"],
  Unlinked: ["warn", "Chưa kết nối Kiosk"],
  Mismatch: ["warn", "Liên kết chưa khớp"],
  NoBoard: ["warn", "Chưa gán mạch"],
  Waiting: ["neutral", "Chờ tín hiệu"],
  Unprovisioned: ["warn", "Chờ mạch đăng ký"],
  Pending: ["warn", "Chờ duyệt mạch"],
  Maintenance: ["warn", "Bảo trì"],
  Rejected: ["bad", "Đã từ chối"],
  Revoked: ["bad", "Đã thu hồi"],
  Created: ["neutral", "Chưa kích hoạt"],
  Provisioning: ["warn", "Đang kích hoạt"],
  KioskUnavailable: ["warn", "Kiosk chưa sẵn sàng"],
  KioskOffline: ["bad", "Kiosk ngoại tuyến"],
  KioskDelayed: ["warn", "Kiosk báo chậm"],
  Missing: ["neutral", "Chưa ghép"],
};

export function linkLabel(state) {
  const [tone, label] = states[state] || ["neutral", "Chưa có dữ liệu"];
  return { tone, label };
}

export function visibleConnections(rails, links) {
  const byId = new Map(links?.map(link => [link.railId, link]));
  return rails.filter(rail => rail.operationMode === "Hardware")
    .map(rail => ({ rail, link: byId.get(rail.id) }));
}

export function kioskPayload(link, kioskId, mac) {
  return {
    controllerDeviceId: link.controllerDeviceId, kioskId, expectedKioskId: link.kioskId ?? null,
    ...(link.needsMac && mac.trim() ? { boardMac: mac.trim() } : {}),
  };
}
