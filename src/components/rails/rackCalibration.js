import { checkLimits, checkStop } from "./railModel.js";

export function readMm(value) {
  const raw = String(value ?? "").trim().replace(",", ".");
  return /^\d{1,6}(\.\d{1,2})?$/.test(raw) ? Number(raw) : null;
}

export function referenceCells(tiers, columns) {
  return [
    { key: "lowerLeft", label: "Dưới trái", tier: 0, column: 0 },
    ...(columns > 1 ? [{ key: "lowerRight", label: "Dưới phải", tier: 0, column: columns - 1 }] : []),
    ...(tiers > 1 ? [{ key: "upperLeft", label: "Trên trái", tier: tiers - 1, column: 0 }] : []),
  ];
}

// Match decimal midpoint rounding in RailRig.Interpolate at the hundredth of a millimetre.
function roundMm(value) {
  const scaled = value * 100;
  const lower = Math.floor(scaled);
  return (Math.abs(scaled - lower - 0.5) < 1e-7 ? lower + lower % 2 : Math.round(scaled)) / 100;
}

export function calibrationPreview(rail, slots, marks) {
  const { tiers, columns, maxX, maxZ, lastHomedAt } = rail;
  const limitError = checkLimits(maxX, maxZ);
  if (limitError) return { error: limitError };
  const body = { tiers, columns, lastHomedAt };
  for (const { key, label } of referenceCells(tiers, columns)) {
    const x = readMm(marks[key]?.x);
    const z = readMm(marks[key]?.z);
    if (x == null || z == null) return { error: "Cần tọa độ X và Z cho mốc " + label.toLowerCase() + "." };
    const error = checkStop(x, z, maxX, maxZ);
    if (error) return { error: label + ". " + error };
    body[key] = { x, z };
  }
  const { lowerLeft: start, lowerRight: right = start, upperLeft: top = start } = body;
  if ((columns > 1 && right.x - start.x <= Math.abs(right.z - start.z))
    || (tiers > 1 && top.z - start.z <= Math.abs(top.x - start.x))) {
    return { error: "Kiểm tra thứ tự mốc. X tăng sang phải và Z tăng lên trên." };
  }
  const at = (tier, column) => {
    const c = column / Math.max(1, columns - 1);
    const r = tier / Math.max(1, tiers - 1);
    const axis = k => roundMm(start[k] + c * (right[k] - start[k]) + r * (top[k] - start[k]));
    return { x: axis("x"), z: axis("z") };
  };
  const last = at(tiers - 1, columns - 1);
  if (checkStop(last.x, last.z, maxX, maxZ)) return { error: "Tâm ô trên cùng bên phải vượt hành trình." };
  const points = new Map();
  const seen = new Set();
  for (const slot of slots) {
    const point = at(slot.tier, slot.column);
    const key = point.x + "/" + point.z;
    if (seen.has(key) || checkStop(point.x, point.z, maxX, maxZ))
      return { error: "Có điểm trùng nhau hoặc vượt hành trình. Kiểm tra các mốc." };
    seen.add(key);
    points.set(slot.boxId, point);
  }
  return { points, body };
}
