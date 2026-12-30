export const states = {
  on: ["Đang bật", "On"],
  off: ["Đang tắt", "Off"],
  offline: ["Mất kết nối", "Offline"],
  unlinked: ["Chưa liên kết", "Not linked"],
  unmapped: ["Chưa chọn cổng", "No port selected"],
  stale: ["Tín hiệu quá hạn", "Stale signal"],
  unknown: ["Chưa có tín hiệu", "No signal yet"],
  config_changed: ["Cấu hình đã thay đổi", "Configuration changed"],
  unavailable: ["Thiết bị không khả dụng", "Device unavailable"],
};

export const pumpNames = {
  SKIMMER: ["Skimmer", "Skimmer"],
  SOURCE_PUMP: ["Bơm bể nguồn", "Source pump"],
  SETTLING_PUMP: ["Bơm bể lắng", "Settling pump"],
};

const equipmentLabels = new Map([
  ["Bơm tách bọt DC9", ["Bơm tách bọt DC9", "DC9 skimmer pump"]],
  ["Bơm cấp nước", ["Bơm cấp nước", "Supply pump"]],
  ["Bơm sang bể san hô", ["Bơm sang bể san hô", "Transfer pump to coral tank"]],
]);
const tankLabels = new Map([
  ["Bể tách bọt", ["Bể Skimmer", "Skimmer tank"]],
  ["Bể nguồn", ["Bể nguồn / bể hồi", "Source / return tank"]],
  ["Bể lắng", ["Bể lắng", "Settling tank"]],
]);
const dateTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});

export const signalTime = value => Number.isFinite(Date.parse(value)) ? dateTime.format(Date.parse(value)) : "—";
export const needsCheck = state => state !== "on" && state !== "off";
const priority = state => state === "offline" ? 0 : needsCheck(state) ? 1 : 2;
const normalize = text => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d").trim();

export function describePump(pump, tr) {
  return {
    ...pump,
    title: tr(...pumpNames[pump.group]),
    label: equipmentLabels.has(pump.name) ? tr(...equipmentLabels.get(pump.name)) : pump.name,
    tank: tankLabels.has(pump.location) ? tr(...tankLabels.get(pump.location)) : pump.location,
    controller: pump.controllerName || pump.controllerCode ||
      (pump.state === "unlinked" ? tr("Chưa gắn", "Unassigned") : tr("Chưa xác minh", "Unverified")),
  };
}

export function filterPumps(pumps, { search, status, check }) {
  const term = normalize(search);
  return pumps.filter(p => (!check || needsCheck(p.state)) &&
    (!status || (status === "unconfirmed" ? needsCheck(p.state) && p.state !== "offline" : status === p.state)) &&
    (!term || normalize([p.title, p.label, p.tank, p.controller, p.controllerCode, p.portCode].join(" ")).includes(term)));
}

export function rasPath(page, areaId, alertId) {
  const params = new URLSearchParams({ farmingAreaId: areaId, from: "dashboard" });
  if (alertId) params.set("alertId", alertId);
  return "/" + page + "?" + params;
}

// Count only monitored pumps, including when a previous API version still sends other groups.
export function equipmentSnapshot(data, areaId, elapsedMs = 0) {
  const { summary, equipment, hasRasSystem } = data ?? {};
  if (!areaId || data?.farmingAreaId !== areaId || typeof hasRasSystem !== "boolean" ||
      !Array.isArray(equipment) || equipment.length !== summary?.totalGroups ||
      !Number.isInteger(summary.configuredGroups) || summary.configuredGroups < 0 ||
      summary.configuredGroups > equipment.length || (!hasRasSystem && equipment.length > 0)) {
    throw new Error("Invalid RAS equipment overview");
  }
  const seen = new Set();
  let nextExpiry = Infinity;
  const totals = { on: 0, off: 0, offline: 0, unconfirmed: 0 };
  const rows = [];
  let configuredGroups = 0;
  for (const item of equipment) {
    if (!item?.id || seen.has(item.id) || typeof item.state !== "string" || !Object.hasOwn(states, item.state) ||
        typeof item.group !== "string" || typeof item.name !== "string" || typeof item.location !== "string") {
      throw new Error("Invalid RAS equipment group");
    }
    seen.add(item.id);
    if (!Object.hasOwn(pumpNames, item.group)) continue;
    if (item.relatedAlertIds != null && (!Array.isArray(item.relatedAlertIds) ||
        item.relatedAlertIds.some(id => typeof id !== "string" || !id))) {
      throw new Error("Invalid RAS alerts");
    }
    let state = item.state;
    if (state === "on" || state === "off") {
      const remaining = item.validForMs - elapsedMs;
      if (!Number.isFinite(item.validForMs) || !Number.isFinite(Date.parse(item.reportedAt))) state = "unknown";
      else if (remaining <= 0) state = "stale";
      else nextExpiry = Math.min(nextExpiry, remaining);
    }
    totals[Object.hasOwn(totals, state) ? state : "unconfirmed"]++;
    if (["on", "off", "offline", "stale", "unknown"].includes(state)) configuredGroups++;
    rows.push({ ...item, state });
  }
  rows.sort((a, b) => priority(a.state) - priority(b.state));
  return { ...data, equipment: rows,
    summary: { inventoryCount: rows.length, totalGroups: rows.length, configuredGroups, ...totals }, nextExpiry };
}
