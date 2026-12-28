// Keep the API codes and custom equipment names intact. Only translate values shown on screen.
export const RAS_COMPONENT_TYPES = [
  ["SOURCE_TANK", "Bể nguồn / bể hồi"],
  ["CULTURE", "Hộp nuôi"],
  ["FILTER", "Lọc cơ học (Drum)"],
  ["DRAIN_TANK", "Bể xả"],
  ["BIOFILTER", "Bể vi sinh"],
  ["SKIMMER", "Bể tách bọt (Skimmer)"],
  ["CORAL_TANK", "Bể san hô"],
  ["SETTLING_TANK", "Bể lắng"],
  ["WASTE_PIT", "Hố thu nước thải"],
  ["OTHER", "Thành phần khác"],
];

export const EQUIPMENT_TYPES = [
  ["PUMP", "Máy bơm"],
  ["AIR_PUMP", "Máy sủi oxy"],
  ["DRUM_MOTOR", "Động cơ quay trống"],
  ["WASH_PUMP", "Bơm xịt rửa"],
  ["SKIMMER_PUMP", "Bơm tách bọt"],
  ["INLET_VALVE", "Van cấp nước"],
  ["DRAIN_VALVE", "Van xả đáy"],
  ["VALVE", "Van"],
  ["UV", "Đèn tia cực tím"],
  ["OZONE", "Máy tạo ôzôn"],
  ["HEATER", "Máy sưởi"],
  ["OTHER", "Thiết bị khác"],
];

export const equipmentTypes = new Map(EQUIPMENT_TYPES);
const types = new Map([...EQUIPMENT_TYPES, ...RAS_COMPONENT_TYPES]);

export function hasSpeedLevels(type) {
  return ["PUMP", "AIR_PUMP", "DRUM_MOTOR", "WASH_PUMP", "SKIMMER_PUMP"].includes(type);
}

export function countEquipment(nodes) {
  return nodes.reduce((count, node) => count + (node.equipment?.length ?? 0), 0);
}
const equipmentNames = new Map([
  ["drum filter", "Trống lọc"], ["drum", "Trống lọc"], ["skimmer", "Máy tách bọt"],
  ["protein skimmer", "Máy tách bọt"], ["crab boxes", "Hộp nuôi cua"],
  ["biofilter", "Bể vi sinh"], ["drain tank", "Bể xả"], ["coral tank", "Bể san hô"],
  ["settling tank", "Bể lắng"], ["pump", "Máy bơm"], ["valve", "Van"],
  ["heater", "Máy sưởi"], ["uv lamp", "Đèn tia cực tím"], ["ozone generator", "Máy tạo ôzôn"],
]);

export function nodeName(node) {
  const name = node?.name || node?.displayLabel;
  if (name) return equipmentNames.get(name.trim().toLowerCase()) ?? name;
  return node?.nodeCode || node?.code || "Thành phần chưa xác định";
}

export function componentDescription(node) {
  const type = types.get(node.type?.toUpperCase()) ?? "Chưa xác định loại";
  const code = node.nodeCode || node.code;
  return code ? `${type} · Mã ${code}` : type;
}

export const commands = { on: "Bật", off: "Tắt", auto: "Tự động" };

const states = new Map(Object.entries({
  ...commands,
  ok: "Bình thường", normal: "Bình thường", active: "Đang hoạt động", running: "Đang chạy",
  inactive: "Ngừng hoạt động", stopped: "Đã dừng", paused: "Tạm dừng", idle: "Chờ vận hành",
  online: "Đã kết nối", offline: "Mất kết nối", warning: "Cảnh báo", alarm: "Báo động",
  error: "Có lỗi", unsafe: "Không an toàn", maintenance: "Đang bảo trì",
  manual: "Thủ công", automatic: "Tự động", pending: "Chờ nghiệm thu",
  verified: "Đã nghiệm thu", unverified: "Chưa nghiệm thu", missing: "Không tìm thấy cổng",
  disabled: "Đã vô hiệu hóa", enabled: "Đã kích hoạt", unknown: "Chưa xác định",
}));

export function stateLabel(value) {
  return states.get(String(value ?? "").trim().toLowerCase()) ?? "Chưa xác định";
}

const errors = new Map([
  ["nodeCode is required.", "Vui lòng nhập mã thành phần."],
  ["displayLabel is required.", "Vui lòng nhập tên hiển thị."],
  ["nodeIds is required.", "Vui lòng chọn thành phần cần sắp xếp."],
  ["A node cannot connect to itself.", "Điểm đầu và điểm cuối phải khác nhau."],
  ["fromComponentId and toComponentId are required.", "Vui lòng chọn cả điểm đầu và điểm cuối."],
  ["Both nodes must belong to this area RAS.", "Hai thành phần phải cùng thuộc hệ RAS của khu này."],
  ["Node does not belong to this area RAS.", "Thành phần này không thuộc hệ RAS của khu đang chọn."],
  ["Flow does not belong to this area RAS.", "Đường nước này không thuộc hệ RAS của khu đang chọn."],
  ["Unbind the controller output safely before deleting the RAS node.", "Hãy nhờ quản trị viên hệ thống ngắt liên kết với bộ điều khiển trước khi xóa thành phần."],
  ["Controller and relay channel are both required.", "Vui lòng chọn bộ điều khiển và nhập kênh rơ-le."],
  ["SSR channel must be a positive number.", "Kênh rơ-le phải là số nguyên dương."],
  ["Existing controller port not found.", "Không tìm thấy cổng đang dùng trên bộ điều khiển."],
  ["Target output is disabled.", "Cổng đầu ra đã bị vô hiệu hóa."],
  ["Controller mapping or inventory changed; reload before saving.", "Cấu hình bộ điều khiển đã thay đổi. Hãy tải lại trước khi lưu."],
  ["Node has no relay.", "Thành phần này chưa được gán rơ-le."],
  ["Chưa biết trạng thái relay; hãy chọn bật hoặc tắt rõ ràng.", "Chưa rõ trạng thái rơ-le. Hãy chọn Bật hoặc Tắt."],
  ["Node chưa được gán controller và channel.", "Thành phần chưa được gán bộ điều khiển và kênh rơ-le."],
  ["Hardware control is disabled: FE/App-only deployment.", "Điều khiển phần cứng đang bị khóa."],
  ["Failed to fetch", "Không kết nối được với máy chủ. Hãy kiểm tra kết nối mạng."],
]);

export function circulationError(error, operation) {
  const message = error?.message ?? "";
  const duplicate = /^NodeCode '(.+)' already exists on this RAS\.$/.exec(message);
  if (duplicate) return `Mã thành phần “${duplicate[1]}” đã được dùng trong hệ RAS này.`;
  if (errors.has(message)) return errors.get(message);
  if ([400, 409].includes(error?.status) &&
    /^(Mã thiết bị |Loại thiết bị |Số cấp tốc độ |Chỉ có thể tạo theo mẫu |Kiểm tra mã, tên|Cấu hình RAS vừa|Không thể lưu thiết bị|Bộ điều khiển không khả dụng|Danh sách thiết bị ghép|Cổng theo dõi |Drum dùng chung )/.test(message)) return message;
  if (error?.status === 401) return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
  if (error?.status === 403) {
    if (operation === "relay") return "Chỉ quản trị viên hệ thống được thay đổi cấu hình rơ-le.";
    if (operation === "command") return "Chỉ quản lý và nhân viên trại được điều khiển thiết bị.";
    return "Bạn không có quyền thực hiện thao tác này trong khu đã chọn.";
  }
  if (error?.status === 404) return "Không tìm thấy dữ liệu RAS tương ứng. Hãy tải lại trang.";
  if (error?.status === 409) return "Cấu hình RAS đã thay đổi hoặc bị trùng. Hãy tải lại và kiểm tra.";
  if (operation === "load") return "Không tải được sơ đồ tuần hoàn nước. Vui lòng thử lại.";
  if (operation === "command") return "Chưa xác nhận được lệnh. Hãy kiểm tra trạng thái thiết bị trước khi thử lại.";
  return "Không thể cập nhật hệ thống tuần hoàn. Hãy kiểm tra thông tin và thử lại.";
}
