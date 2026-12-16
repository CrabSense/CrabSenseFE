import { deviceKind, formatWhen } from "../deviceModel.js";

const STALE_MS = 15 * 60 * 1000;
const CONTROLLER_HEARTBEAT_WARNING_MS = 30_000;
const CONTROLLER_HEARTBEAT_OFFLINE_MS = 90_000;

export const STATUS_LABEL = {
  online: "Online",
  offline: "Offline",
  warning: "Cảnh báo",
  maintenance: "Bảo trì",
  other: "Khác",
  disabled: "Ngừng sử dụng",
  unknown: "Chờ dữ liệu",
};

export function formatAgo(value) {
  if (!value) return "—";
  const diff = Date.now() - new Date(value).getTime();
  if (Number.isNaN(diff) || diff < 0) return formatWhen(value);
  const seconds = Math.round(diff / 1000);
  if (seconds < 60) return `${seconds} giây trước`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} giờ trước`;
  return formatWhen(value);
}

export function kindLabel(kind) {
  if (kind === "camera") return "Camera";
  if (kind === "sensor") return "Cảm biến";
  return "Bộ điều khiển";
}

export function hardwareLabel(raw) {
  const value = String(raw || "").toLowerCase();
  if (value === "ras") return "RAS";
  if (value === "esp32" || value === "esp32-s3") return "ESP32";
  if (value.includes("camera")) return "Camera IP";
  if (value === "gateway") return "Gateway";
  if (!value || value === "sensor") return "";
  return value;
}

function isStale(value) {
  if (!value) return false;
  const diff = Date.now() - new Date(value).getTime();
  return !Number.isNaN(diff) && diff > STALE_MS;
}

export function statusKeyOf(row, now = Date.now()) {
  if (row.source === "sensor") return ({Online:"online",Offline:"offline",Error:"warning",Disabled:"disabled",Unknown:"unknown"})[row.raw?.status]||"unknown";
  const value = String(row.raw?.status || "").toLowerCase();
  if (value === "maintenance") return "maintenance";
  if (["offline", "disconnected", "inactive"].includes(value)) return "offline";
  if (["error", "warning", "degraded"].includes(value)) return "warning";
  if (["online", "connected", "active", "running"].includes(value)) {
    if (row.type === "controller") {
      const heartbeat = Date.parse(row.lastSeen);
      const age = now - heartbeat;
      if (!Number.isFinite(heartbeat) || age > CONTROLLER_HEARTBEAT_OFFLINE_MS) return "offline";
      return age > CONTROLLER_HEARTBEAT_WARNING_MS ? "warning" : "online";
    }
    if (row.issues?.length || isStale(row.lastSeen)) return "warning";
    return "online";
  }
  return row.lastSeen ? "warning" : "offline";
}

export function connectionLabel(row) {
  if (row.ip) return row.ip;
  if (row.source === "sensor") return row.raw?.deviceId ? "Qua bộ điều khiển" : "Chưa gắn";
  return "Chưa có IP";
}

export function mapDeviceRows(devices, sensors, now = Date.now()) {
  const codeCounts = new Map();
  const ipCounts = new Map();
  devices.forEach((device) => {
    const code = String(device.deviceCode || "").trim().toLowerCase();
    const ip = String(device.ipAddress || "").trim();
    if (code) codeCounts.set(code, (codeCounts.get(code) || 0) + 1);
    if (ip) ipCounts.set(ip, (ipCounts.get(ip) || 0) + 1);
  });

  const deviceRows = devices.map((device) => {
    const kind = deviceKind(device);
    const issues = [];
    const code = String(device.deviceCode || "").trim().toLowerCase();
    const ip = String(device.ipAddress || "").trim();
    if (code && codeCounts.get(code) > 1) issues.push("Trùng mã");
    if (ip && ipCounts.get(ip) > 1) issues.push("Trùng IP");
    return {
      id: device.id,
      source: "device",
      code: device.deviceCode,
      name: device.name || device.deviceCode,
      type: kind,
      typeLabel: kindLabel(kind),
      hardware: hardwareLabel(device.deviceType),
      area: device.areaName || device.areaCode || "",
      row: device.rowName || device.rowCode || "",
      location: [device.areaName, device.rowName, device.installationLocation].filter(Boolean).join(" · ") || "—",
      ip: device.ipAddress || "",
      mac: device.macAddress || "",
      lastSeen: device.lastSeenAt,
      firmware: device.firmwareVersion || "",
      issues,
      raw: device,
    };
  });
  const sensorRows = sensors.map((sensor) => ({
    id: sensor.id,
    source: "sensor",
    code: sensor.sensorCode,
    name: sensor.name || sensor.sensorCode,
    type: "sensor",
    typeLabel: "Cảm biến",
    hardware: hardwareLabel(sensor.sensorType),
    area: sensor.areaName || "",
    row: sensor.rowName || "",
    location: [sensor.areaName,sensor.rowName,sensor.installationLocation].filter(Boolean).join(" · ") || "—",
    ip: "",
    mac: "",
    lastSeen: sensor.lastSeenAt,
    firmware: "",
    issues: [],
    raw: sensor,
  }));
  return [...deviceRows, ...sensorRows].map((row) => ({
    ...row,
    statusKey: statusKeyOf(row, now),
  }));
}

export function duplicateSummary(devices) {
  const byCode = new Map();
  const byIp = new Map();
  devices.forEach((device) => {
    const code = String(device.deviceCode || "").trim();
    const ip = String(device.ipAddress || "").trim();
    if (code) {
      const key = code.toLowerCase();
      const list = byCode.get(key) || [];
      list.push(device);
      byCode.set(key, list);
    }
    if (ip) {
      const list = byIp.get(ip) || [];
      list.push(device);
      byIp.set(ip, list);
    }
  });
  return {
    codes: [...byCode.values()].filter((list) => list.length > 1),
    ips: [...byIp.values()].filter((list) => list.length > 1),
  };
}
