// 2026-12-02 23:35 (+07): ô chọn Kiosk của khung ray trong biểu mẫu quản trị hệ thống.
// Chỉ Kiosk còn dùng của đúng khu mới chọn được; khu có đúng một Kiosk thì tự chọn khi đăng ký mới.
export const usableKiosks = kiosks => (Array.isArray(kiosks) ? kiosks : []).filter(kiosk => kiosk && kiosk.status !== "Revoked");

export const kioskLabel = kiosk => kiosk.code + (kiosk.name ? " · " + kiosk.name : "");

/** Giá trị đang chọn: giữ lựa chọn nếu còn hợp lệ, không thì khu có đúng một Kiosk (chỉ khi đăng ký mới) hoặc rỗng. */
export function pickedKiosk(kiosks, chosen, adding) {
  const usable = usableKiosks(kiosks);
  if (chosen && usable.some(kiosk => kiosk.id === chosen)) return chosen;
  if (chosen === "") return "";
  return adding && usable.length === 1 ? usable[0].id : "";
}
