const kinds = {
  device_disconnect: "device",
  kiosk_disconnect: "kiosk",
  sensor_disconnect: "sensor",
  sensor_threshold: "sensor",
  tank_overflow: "tank",
  tank_empty: "tank",
  ras_relay_on: "relay",
  ras_relay_off: "relay",
  rail_capture_failed: "camera",
  rail_ai_failed: "camera",
};
const states = {
  Active: "red", Acknowledged: "blue", InProgress: "blue",
  Recovered: "green", Resolved: "green",
};

export function sourceName(source) {
  const label = source?.trim() || "";
  const match = /^waterbench-(master|slave)-[a-f\d]{8}([a-f\d]{4})$/i.exec(label);
  if (!match) return label;
  return "WaterBench " + (match[1].toLowerCase() === "master" ? "Master" : "Slave")
    + " · " + match[2].toUpperCase();
}

export function notificationView(item, t, showArea) {
  const type = item.typeCode;
  const kind = Object.hasOwn(kinds, type) ? kinds[type] : "general";
  const status = Object.hasOwn(states, item.alertStatus) ? item.alertStatus : null;
  const recovered = status === "Recovered";
  const verify = item.requiresSourceVerification && !recovered && status !== "Resolved";
  const message = item.title?.trim() || t("notifications.title");
  const title = kind === "general" ? message : t("notifications." + type);
  const detail = sourceName(item.sourceLabel) || (item.body !== title ? item.body : "");
  return {
    title, kind, recovered,
    detail: [showArea && item.areaCode, detail].filter(Boolean).join(" · "),
    label: verify ? t("notifications.verify") : status && t("notifications." + status),
    tone: verify ? "amber" : states[status] || "neutral",
    iconTone: recovered ? "green" : type?.endsWith("_disconnect") || item.severity === "Critical"
      ? "red" : ["sensor", "tank", "camera"].includes(kind) ? "amber" : "blue",
  };
}

const vietnam = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
});

export function notificationTime(value) {
  if (!value || !Number.isFinite(Date.parse(value))) return "—";
  return vietnam.format(new Date(value)).replace(", ", " · ");
}

export function alertRoute(item, selectedAreaId, fromDashboard = false) {
  if (item.canNavigate !== true || !item.alertId) return null;
  if (selectedAreaId && item.targetAreaId && item.targetAreaId !== selectedAreaId) return null;
  const params = new URLSearchParams({ alertId: item.alertId });
  const area = item.targetAreaId || selectedAreaId;
  if (area) params.set("farmingAreaId", area);
  if (fromDashboard) params.set("from", "dashboard");
  return "/alerts?" + params;
}

export function badgeText(value) {
  if (!value) return "";
  return value > 99 ? "99+" : String(value);
}
