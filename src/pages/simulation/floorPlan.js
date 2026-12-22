import { rack, rowFrame } from "../../lib/rowFrame.js";
import { clearance } from "./rackPlan.js";

// Millimetres from the inner left and rear walls. The front of an unrotated
// rack points towards the entrance (+Z), matching rackFrame.js.
export const RAS = "ras";
export const modes = ["horizontal", "parallel"];
const gap = 200;
const orientations = [0, 90, 180, 270];

export function roomSize(area) {
  const mm = n => Math.round(Number(n) * 1000);
  return { width: mm(area.lengthMeters), depth: mm(area.widthMeters), height: mm(area.heightMeters) };
}

export function activeRacks(rows, id) {
  return rows.filter(row => row.farmingAreaId === id && row.isActive !== false && rowFrame(row))
    .map(row => ({ row, frame: rowFrame(row) }));
}

export function bounds(item) {
  const turned = item.angle % 180 !== 0;
  const w = turned ? item.depth : item.width;
  const d = turned ? item.width : item.depth;
  return { left: item.x - w / 2, top: item.z - d / 2, right: item.x + w / 2, bottom: item.z + d / 2 };
}

export function walkway(item) {
  const box = bounds(item);
  switch (item.angle) {
    case 0: return { ...box, top: box.bottom, bottom: box.bottom + clearance.aisle };
    case 90: return { ...box, left: box.right, right: box.right + clearance.aisle };
    case 180: return { ...box, bottom: box.top, top: box.top - clearance.aisle };
    case 270: return { ...box, right: box.left, left: box.left - clearance.aisle };
  }
}

function overlaps(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export function problems(room, items) {
  const issues = new Map();
  const boxes = items.map(bounds);
  const add = (id, message) => { if (!issues.has(id)) issues.set(id, message); };
  items.forEach((item, i) => {
    const { id, angle } = item;
    const b = boxes[i];
    const distances = [room.depth - b.bottom, room.width - b.right, b.top, b.left];
    if (distances.some(n => n < 0)) add(id, "Vượt ra ngoài khu.");
    if (id === RAS) return;
    const side = angle / 90;
    if (item.frame.height > room.height) add(id, "Kệ cao hơn trần khu.");
    if (distances[(side + 2) % 4] < clearance.rear) add(id, "Lưng kệ cần cách vách ít nhất 30 cm.");
    if (Math.min(distances[(side + 1) % 4], distances[(side + 3) % 4]) < clearance.end)
      add(id, "Mỗi đầu kệ cần cách vách ít nhất 50 cm.");
    if (distances[side] < clearance.aisle) add(id, "Cần chừa lối đi 120 cm trước kệ.");
    const aisle = walkway(item);
    items.forEach((other, j) => {
      if (i === j) return;
      if (overlaps(b, boxes[j])) {
        add(id, "Chồng lên " + other.name + ".");
        add(other.id, "Chồng lên " + item.name + ".");
      } else if (overlaps(aisle, boxes[j])) {
        add(id, "Lối đi bị chắn bởi " + other.name + ".");
        add(other.id, "Đang chắn lối đi của " + item.name + ".");
      }
    });
  });
  return issues;
}

export function preset(room, racks, mode, size = {}) {
  // This rectangle reserves floor space only. No physical equipment is created.
  const width = size.width ?? Math.min(4100, room.width - 200);
  const depth = size.depth ?? 800;
  const ras = { id: RAS, name: "RAS chung", x: room.width / 2, z: depth / 2, angle: 0, width, depth };
  const items = racks.map(({row, frame}) => ({
    id: row.id, name: row.name, code: row.code, width: frame.length, depth: frame.depth, row, frame,
  }));
  if (mode === "parallel") {
    const start = Math.max(depth, clearance.end);
    const available = room.depth - start - clearance.end;
    for (const side of [0, 1]) {
      const line = items.filter((_, i) => i % 2 === side);
      const used = line.reduce((sum, item) => sum + item.width, 0) + (line.length - 1) * gap;
      let cursor = start + Math.max(0, available - used) / 2;
      for (const item of line) {
        item.angle = side ? 270 : 90;
        item.x = items.length === 1 ? clearance.rear + item.depth / 2
          : (room.width + (side ? 1 : -1) * (clearance.aisle + item.depth)) / 2;
        item.z = cursor + item.width / 2;
        cursor += item.width + gap;
      }
    }
  } else {
    const lines = [];
    for (const item of items) {
      let line = lines.at(-1);
      if (!line || line.used + gap + item.width > room.width - 2 * clearance.end) {
        line = { items: [], used: 0 };
        lines.push(line);
      }
      line.used += (line.items.length ? gap : 0) + item.width;
      line.items.push(item);
    }
    const pitch = rack.depth + clearance.aisle;
    const start = Math.max(depth, clearance.rear);
    const inset = Math.max(0, Math.min(300, (room.depth - start - lines.length * pitch) / 2));
    lines.forEach((line, i) => {
      let cursor = (room.width - line.used) / 2;
      for (const item of line.items) {
        item.angle = 0;
        item.z = start + inset + rack.depth / 2 + i * pitch;
        item.x = cursor + item.width / 2;
        cursor += item.width + gap;
      }
    });
  }
  return { mode, items: [...items, ras] };
}

export function serializePlan(plan) {
  return {
    version: 1, mode: plan.mode,
    items: plan.items.map(({ id, x, z, angle, width, depth }) =>
      ({ id, x, z, angle, ...(id === RAS && { width, depth }) })),
  };
}

// Match by ID and always derive rack dimensions from the current rows.
export function restorePlan(room, racks, saved) {
  const initial = preset(room, racks, racks.length === 2 ? "parallel" : "horizontal");
  if (!saved) return { plan: initial, stale: false };
  if (saved.version !== 1 || !modes.includes(saved.mode) || !Array.isArray(saved.items))
    return { plan: initial, stale: true };
  const byId = new Map(saved.items.map(item => [item?.id, item]));
  let stale = byId.size !== saved.items.length || byId.size !== initial.items.length;
  const items = initial.items.map(item => {
    const p = byId.get(item.id);
    const ras = item.id === RAS;
    if (!p || !orientations.includes(p.angle) || !Number.isFinite(p.x) || !Number.isFinite(p.z) ||
        p.x < 0 || p.z < 0 || p.x > room.width || p.z > room.depth ||
        (ras && ![p.width, p.depth].every(n => Number.isInteger(n) && n >= 100 && n <= 25000))) {
      stale = true;
      return item;
    }
    return { ...item, angle: p.angle, x: p.x, z: p.z, ...(ras && { width: p.width, depth: p.depth }) };
  });
  return { plan: { mode: saved.mode, items }, stale };
}

export function applyFloorPlan(racks, room, active, saved) {
  if (!saved && active.length !== 2) return racks;
  const { plan, stale } = restorePlan(room, active, saved);
  if (stale || problems(room, plan.items).size)
    return { ...racks, layoutWarning: saved ? "stale" : "space" };
  const position = item => ({
    x: item.x - room.width / 2, z: item.z - room.depth / 2,
    rotated: item.angle % 180 === 90, opposite: item.angle >= 180,
  });
  const ras = plan.items.find(item => item.id === RAS);
  const places = plan.items.filter(item => item.id !== RAS)
    .map(item => ({ row: item.row, frame: item.frame, ...position(item) }));
  const original = preset(room, [], plan.mode).items[0];
  const isPreset = ["x","z","width","depth","angle"].every(k => ras[k] === original[k]);
  return { ...racks, places, outside: [], rasPreset: isPreset, ras: { width: ras.width, depth: ras.depth, ...position(ras) } };
}
