// Null means a standalone simulation. Once a controller is linked, only a
// current observation for the exact saved assignment can turn a machine on.
export function initialReadings(diagram) {
  const items = diagram?.nodes.flatMap(node => node.equipment).filter(e => e.controllerGroup) ?? [];
  if (!items.some(e => e.controllerDeviceId)) return null;
  return new Map(items.map(e => [e.id, {
    state: !e.controllerDeviceId ? "unlinked" : !e.observationPortId ? "unmapped" : "waiting",
  }]));
}

export function readEquipmentStatus(diagram, data, sentAt, now) {
  const readings = initialReadings(diagram);
  if (!readings) return null;
  const valid = data?.areaId === diagram.areaId && data?.waterSystemId === diagram.waterSystemId
    && Array.isArray(data.equipment);
  const rows = new Map(valid ? data.equipment.map(row => [row.equipmentId, row]) : []);
  for (const item of diagram.nodes.flatMap(node => node.equipment)) {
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
  // The Drum motor and washer are two records for one physical signal.
  // A partial or contradictory report cannot start a rinse.
  if (machines.length > 1 && machines.every(m => m.controllerGroup === "DRUM")) {
    const first = machines[0];
    if (machines.some((m, i) => states[i] !== states[0] ||
        m.controllerDeviceId !== first.controllerDeviceId || m.observationPortId !== first.observationPortId ||
        m.observationConfigVersion !== first.observationConfigVersion ||
        readings.get(m.id)?.channel !== readings.get(first.id)?.channel)) return "unknown";
  }
  if (states.includes("on")) return "on";
  return states.length && states.every(state => state === "off") ? "off" : "unknown";
}

const messages = {
  on: ["Bật", "On"], off: ["Tắt", "Off"], stale: ["Quá hạn", "Stale"],
  offline: ["Ngoại tuyến", "Offline"], disconnected: ["Mất kết nối", "Disconnected"],
  waiting: ["Đang chờ", "Waiting"], unavailable: ["Không khả dụng", "Unavailable"],
  unmapped: ["Chưa gán cổng", "No output"], unlinked: ["Chưa ghép", "Unlinked"],
  config_changed: ["Kiểm tra cổng", "Check output"], unknown: ["Chưa có tín hiệu", "No signal"],
};

export function signalText(state, en) {
  return (messages[state] ?? messages.unknown)[en ? 1 : 0];
}
