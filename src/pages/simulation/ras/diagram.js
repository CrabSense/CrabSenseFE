import { nodeName } from "../../ras/circulationText.js";

// Keep snapshots separate from topology so a heartbeat never rebuilds the room.
// Node codes and names can change or repeat. Only persisted IDs connect pipes.
function ordered(items) {
  return [...(items ?? [])].sort((a,b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
}

export function readDiagram(data, areaId) {
  if (data?.areaId !== areaId || !Array.isArray(data.nodes)) {
    throw new Error("Sơ đồ RAS không thuộc khu đang xem.");
  }
  const nodes = ordered(data.nodes).filter(n => n.id != null).map(n => ({
    id: n.id, name: nodeName(n), code: n.nodeCode, type: n.type?.toUpperCase() || "OTHER",
    capacity: n.capacity,
    equipment: (n.equipment ?? []).filter(e => e.rasComponentId == null || e.rasComponentId === n.id)
      .map(e => ({ id: e.id, code: e.code, type: e.type?.toUpperCase() || "OTHER", name: e.name, speedLevels: e.speedLevels,
        controllerGroup: e.controllerGroup, controllerDeviceId: e.controllerDeviceId, controllerCode: e.controller?.deviceCode,
        observationPortId: e.observationPortId, observationConfigVersion: e.observationConfigVersion })),
  }));
  const ids = new Set(nodes.map(n => n.id));
  const flows = ordered(data.flows).map(f => ({
    id: f.id, from: f.fromComponentId, to: f.toComponentId, rate: f.flowRate,
  })).filter(f => f.from !== f.to && ids.has(f.from) && ids.has(f.to));
  return { areaId, waterSystemId: data.waterSystemId, controllerDeviceId: data.controllerDeviceId, nodes, flows,
    hardwareControlDisabled: data.hardwareControlDisabled !== false, skipped: (data.flows?.length ?? 0) - flows.length };
}
