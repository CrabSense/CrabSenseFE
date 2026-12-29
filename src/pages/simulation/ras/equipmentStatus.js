// Null means a standalone simulation. Once a controller is linked, only a
// current observation for the exact saved assignment can turn a machine on.
export function initialReadings(diagram) {
  const items = diagram?.nodes.flatMap(node => node.equipment).filter(e => e.controllerGroup) ?? [];
  if (!diagram?.controllerDeviceId && !items.some(e => e.controllerDeviceId)) return null;
  return new Map(items.map(e => [e.id, {
    state: !e.controllerDeviceId ? "unlinked" : !e.observationPortId ? "unmapped" : "waiting",
  }]));
}

// Devices without an SSR are supplied continuously. Only the three AC301
// measurements from this RAS controller decide whether that supply is present.
export function readPowerSupply(rows, controllerDeviceId, now = Date.now()) {
  const values = new Map();
  if (!Array.isArray(rows) || !controllerDeviceId) return {state: "supply_unknown"};
  for (const row of rows) {
    if (row.deviceId !== controllerDeviceId) continue;
    const kind = /^meter_(v|a|w)(?:_|$)/i.exec(row.sensorCode ?? "")?.[1]?.toLowerCase();
    if (!kind || !row.isActive || row.latestValue == null) continue;
    const measured = Date.parse(row.latestMeasuredAt);
    if (!Number.isFinite(measured) || measured > now + 5000 || now - measured > 120000) continue;
    const value = Number(row.latestValue);
    if (Number.isFinite(value)) values.set(kind, {value, reportedAt: row.latestMeasuredAt});
  }
  if (!["v", "a", "w"].every(kind => values.has(kind))) return {state: "supply_unknown"};
  return {
    state: ["v", "a", "w"].every(kind => values.get(kind).value > 0) ? "supply_on" : "supply_off",
    reportedAt: values.get("w").reportedAt,
  };
}

export function readEquipmentStatus(diagram, data, sentAt, now, supply = {state: "supply_unknown"}) {
  const readings = initialReadings(diagram);
  if (!readings) return null;
  const valid = data?.areaId === diagram.areaId && data?.waterSystemId === diagram.waterSystemId
    && Array.isArray(data.equipment);
  const rows = new Map(valid ? data.equipment.map(row => [row.equipmentId, row]) : []);
  for (const item of diagram.nodes.flatMap(node => node.equipment)) {
    if (readings.has(item.id) && !item.observationPortId &&
        (!item.controllerDeviceId || item.controllerDeviceId === diagram.controllerDeviceId)) {
      readings.set(item.id, supply);
      continue;
    }
    if (readings.get(item.id)?.state !== "waiting") continue;
    const row = rows.get(item.id);
    if (!row || row.controllerDeviceId !== item.controllerDeviceId || row.portId !== item.observationPortId ||
        row.configVersion !== item.observationConfigVersion) {
      readings.set(item.id, {state: valid ? "config_changed" : "disconnected"});
    } else if (row.state === "on" || row.state === "off") {
      // Start the lifetime at request time to include transit time and avoid
      // assuming that the browser and server clocks are synchronized.
      const expires = sentAt + row.validForMs;
      readings.set(item.id, Number.isFinite(expires) && expires > now
        ? {state: row.state, reportedAt: row.reportedAt, expires, channel: row.channel,
          control: row.control, lastCommand: row.lastCommand}
        : {state: "stale"});
    } else {
      readings.set(item.id, {state: row.state ?? "unknown", reportedAt: row.reportedAt});
    }
  }
  return readings;
}

export function expireReadings(readings, now) {
  return new Map([...readings].map(([id, row]) =>
    [id, row.expires <= now ? {state: "stale", reportedAt: row.reportedAt} : row]));
}

export function groupSignal(machines, readings) {
  if (!readings) return "demo";
  const states = machines.map(e => readings.get(e.id)?.state);
  const effective = states.map(state => state === "supply_on" ? "on" : state === "supply_off" ? "off" : state);
  // The Drum motor and washer are two records for one physical signal.
  // A partial or contradictory report cannot start a rinse.
  if (machines.length > 1 && machines.every(m => m.controllerGroup === "DRUM")) {
    const first = machines[0];
    if (machines.some((m, i) => effective[i] !== effective[0] ||
        m.controllerDeviceId !== first.controllerDeviceId || m.observationPortId !== first.observationPortId ||
        m.observationConfigVersion !== first.observationConfigVersion ||
        readings.get(m.id)?.channel !== readings.get(first.id)?.channel)) return "unknown";
  }
  if (effective.includes("on")) return "on";
  return effective.length && effective.every(state => state === "off") ? "off" : "unknown";
}

const messages = {
  on: ["Bật", "On"], off: ["Tắt", "Off"], stale: ["Quá hạn", "Stale"],
  offline: ["Ngoại tuyến", "Offline"], disconnected: ["Mất kết nối", "Disconnected"],
  waiting: ["Đang chờ", "Waiting"], unavailable: ["Không khả dụng", "Unavailable"],
  unmapped: ["Chưa gán cổng", "No output"], unlinked: ["Chưa ghép", "Unlinked"],
  config_changed: ["Kiểm tra cổng", "Check output"], unknown: ["Chưa có tín hiệu", "No signal"],
  supply_on: ["Chạy liên tục · có điện", "Continuous · powered"],
  supply_off: ["Dừng · mất điện", "Stopped · no power"],
  supply_unknown: ["Chưa có dữ liệu AC301", "No AC301 data"],
};

export function signalText(state, en) {
  return (messages[state] ?? messages.unknown)[en ? 1 : 0];
}
