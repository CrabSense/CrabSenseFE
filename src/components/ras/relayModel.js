// 2026-12-01 14:21 (+07): luật dùng chung cho màn cài relay của quản trị viên trại (khớp ControllerPortPolicy ở máy chủ).

/** Controller của khung ray được chọn ở màn khung ray, không dùng để cài relay. */
export const isRailBoard = (code) => /^railcam-/i.test(code || "");

export const LINK_STATUS = {
  Online: "Đang kết nối",
  Warning: "Chập chờn",
  Offline: "Mất kết nối",
  Maintenance: "Bảo trì",
  Pending: "Chờ duyệt",
  Approved: "Đã duyệt, chưa kết nối",
  Rejected: "Bị từ chối",
  Revoked: "Đã thu hồi",
};

/** Máy chủ chỉ cho đổi cấu hình khi đầu ra vừa báo đang tắt trong 2 phút gần nhất. */
export function isRecentOff(port, now = Date.now()) {
  const age = now - Date.parse(port?.lastReportedAt);
  return Boolean(port?.isPresent) && port.reportedOn === false && age >= -60000 && age <= 120000;
}

const isOutput = (port) => port.isPresent && port.type === "DIGITAL_OUTPUT" && port.channel != null;

/**
 * Danh sách đầu ra để chọn. Mỗi mục có reason: rỗng là chọn được.
 * current là liên kết đang lưu của thành phần: giữ nguyên thì không cần kiểm tra lại.
 */
export function outputOptions(inventory, nodeId, current = null, now = Date.now()) {
  if (!inventory) return [];
  const usedBy = (channel, portId) =>
    inventory.equipment.find(
      (item) => item.id !== nodeId && (String(item.relayChannel) === channel || (portId && item.controllerPortId === portId)),
    );
  const isCurrent = (channel) =>
    current?.deviceId === inventory.deviceId && String(current?.channel ?? "") === channel;

  // Controller đời cũ chưa báo danh sách cổng: máy chủ chấp nhận đầu ra 1 đến 4.
  if (!inventory.capabilityVersion) {
    return [1, 2, 3, 4].map((number) => {
      const channel = String(number);
      const other = usedBy(channel);
      return {
        channel,
        port: null,
        label: "Đầu ra " + channel,
        reason: other && !isCurrent(channel) ? "đang dùng cho " + other.name : "",
      };
    });
  }

  return inventory.ports
    .filter(isOutput)
    .sort((a, b) => a.channel - b.channel)
    .map((port) => {
      const channel = String(port.channel);
      const other = usedBy(channel, port.id);
      let reason = "";
      if (!isCurrent(channel)) {
        if (other) reason = "đang dùng cho " + other.name;
        else if (port.commissioningStatus === "Disabled") reason = "đã khóa không cho dùng";
        else if (!isRecentOff(port, now)) reason = "chưa báo đang tắt trong 2 phút";
      }
      return { channel, port, label: "Đầu ra " + channel + " · " + port.portCode, reason };
    });
}

const EMPTY_RULE = { onSensor: "", onValue: "1", offSensor: "", offValue: "1", firmwareInterlock: false };

function parseObject(json) {
  try {
    const value = JSON.parse(json || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

const nested = (root) => (root.auto && typeof root.auto === "object" && !Array.isArray(root.auto) ? root.auto : null);

/** Đọc luật tự động từ cấu hình đang lưu (ở gốc hoặc trong khóa "auto"). */
export function readAutoRule(json) {
  const root = parseObject(json);
  const source = nested(root) || root;
  const text = (value) => (typeof value === "string" ? value : "");
  return {
    onSensor: text(source.onSensor),
    onValue: String(source.onValue ?? EMPTY_RULE.onValue),
    offSensor: text(source.offSensor),
    offValue: String(source.offValue ?? EMPTY_RULE.offValue),
    firmwareInterlock: String(source.firmwareInterlock).toLowerCase() === "true",
  };
}

const isNumber = (value) => String(value).trim() !== "" && Number.isFinite(Number(value));

export function autoRuleError(rule) {
  if (rule.onSensor && !isNumber(rule.onValue)) return "Giá trị bật phải là số.";
  if (rule.offSensor && !isNumber(rule.offValue)) return "Giá trị tắt phải là số.";
  if (rule.onSensor && rule.onSensor === rule.offSensor && Number(rule.onValue) === Number(rule.offValue))
    return "Điều kiện bật và điều kiện tắt đang trùng nhau.";
  return "";
}

/**
 * Chuỗi JSON gửi lên máy chủ, hoặc null khi luật không đổi (máy chủ giữ nguyên).
 * Các khóa khác trong cấu hình được giữ lại. "{}" nghĩa là xóa sạch.
 */
export function buildParamJson(json, rule) {
  const before = readAutoRule(json);
  if (Object.keys(EMPTY_RULE).every((key) => before[key] === rule[key])) return null;
  const root = { ...parseObject(json) };
  const inner = nested(root);
  const target = inner ? { ...inner } : root;
  for (const side of ["on", "off"]) {
    const sensor = rule[side + "Sensor"];
    if (sensor) {
      target[side + "Sensor"] = sensor;
      target[side + "Value"] = Number(rule[side + "Value"]);
    } else {
      delete target[side + "Sensor"];
      delete target[side + "Value"];
    }
  }
  if (rule.onSensor || rule.offSensor) target.firmwareInterlock = rule.firmwareInterlock;
  else delete target.firmwareInterlock;
  if (inner) {
    if (Object.keys(target).length) root.auto = target;
    else delete root.auto;
  }
  return JSON.stringify(root);
}

/** Lý do chưa lưu được kết quả nghiệm thu; rỗng là lưu được (máy chủ vẫn kiểm tra lại). */
export function commissionBlocker(inventory, port, status, now = Date.now()) {
  if (!port) return "Chưa có đầu ra để nghiệm thu.";
  if (inventory?.hardwareControlDisabled !== true) return "Máy chủ chưa khóa điều khiển phần cứng.";
  if (!isRecentOff(port, now)) return "Đầu ra chưa báo đang tắt trong 2 phút. Bấm tải lại trạng thái.";
  if (status === port.commissioningStatus) return "Đầu ra đang có sẵn kết quả này, không cần lưu lại.";
  if (status === "Verified") {
    const bound = inventory.equipment.filter(
      (item) => item.controllerPortId === port.id && String(item.relayChannel) === String(port.channel),
    );
    if (bound.length !== 1) return "Đầu ra chưa được gán đúng một thành phần RAS.";
  }
  return "";
}
