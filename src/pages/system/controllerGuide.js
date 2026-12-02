// 2026-12-02 21:40 (+07): các bước nối controller khung ray và cách tự nhận biết bước nào đã xong.
export const KIOSK_PORT = 8090;

export const isRailController = code => /^railcam-/i.test(code || "");

/** Địa chỉ Kiosk để gõ vào controller; chưa biết IP thì để chỗ trống cho người dùng điền. */
export function kioskCommand(ip) {
  const host = String(ip || "").trim();
  return "kiosk http://" + (host || "<IP máy chạy Kiosk>") + ":" + KIOSK_PORT;
}

const online = state => state === "Approved" || state === "Online";

/**
 * Tính trạng thái từng bước.
 * kiosks: danh sách Kiosk của khu; controllers: Controller tự đăng ký của khu.
 * done: đã xong; hint: dòng nhắc khi chưa xong (rỗng nếu không cần).
 */
export function guideSteps(kiosks = [], controllers = []) {
  const live = kiosks.filter(kiosk => kiosk.status !== "Revoked");
  const rails = controllers.filter(item => isRailController(item.deviceCode));
  const approved = rails.filter(item => online(item.edgeState));
  const pending = rails.filter(item => item.edgeState === "Pending" || item.edgeState === "Rejected");
  return [
    {
      key: "kiosk", done: live.length > 0,
      hint: live.length ? "" : "Chưa có Kiosk nào trong khu này. Chọn khu và bấm Tạo Kiosk ở thẻ phía trên.",
    },
    {
      key: "run", done: live.some(kiosk => Boolean(kiosk.lanIp) || Boolean(kiosk.lastSeenAt)),
      hint: "Chưa thấy Kiosk báo địa chỉ. Chạy start-kiosk.bat, dán mã đăng ký, chờ dòng Kiosk is ready.",
    },
    {
      key: "serial", done: rails.length > 0,
      hint: "Làm ở máy cắm cáp USB vào mạch. Chưa thấy RailCam thì kiểm tra mạch cùng Wi-Fi 2,4 GHz với máy Kiosk và Kiosk đang chạy.",
    },
    {
      key: "approve", done: approved.length > 0,
      hint: pending.length ? "Bấm Duyệt ở dòng " + pending[0].deviceCode + " trong thẻ Controller tự đăng ký." : "",
    },
    { key: "register", done: false, hint: "" },
  ];
}
