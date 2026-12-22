import { rack } from "./rowFrame.js";

export const slotKey = ({ tierNumber, columnNumber }) => tierNumber + "-" + columnNumber;

export function toggleBoxSlot(selected, slot, limit) {
  const key = slotKey(slot);
  const rest = selected.filter(p => slotKey(p) !== key);
  if (rest.length < selected.length) return rest;
  return selected.length < limit ? [...selected, slot] : selected;
}

// Slot order follows the front of the rack, regardless of its floor-plan rotation.
export function rackSlots(frame, boxes) {
  const slots = Array.from({ length: frame.capacity }, (_, i) => ({
    tierNumber: Math.floor(i / frame.columns) + 1, columnNumber: i % frame.columns + 1, box: null,
  }));
  const missing = [];
  for (const box of boxes) {
    const { tierNumber: tier, columnNumber: col } = box;
    const valid = Number.isInteger(tier) && Number.isInteger(col) &&
      tier >= 1 && tier <= frame.tiers && col >= 1 && col <= frame.columns;
    const slot = valid && slots[(tier - 1) * frame.columns + col - 1];
    if (slot && !slot.box) slot.box = box;
    else missing.push(box);
  }
  return { slots, missing };
}

export const bin = { width: rack.boxWidth, height: 212.2, depth: 411.07232 };

export function boxLocations(places, boxes) {
  const inventory = new Map();
  for (const box of boxes) {
    if (!inventory.has(box.farmingRowId)) inventory.set(box.farmingRowId, []);
    inventory.get(box.farmingRowId).push(box);
  }
  const positioned = [];
  for (const { row, frame, x, z, rotated, opposite } of places) {
    const { slots } = rackSlots(frame, inventory.get(row.id) ?? []);
    const sign = opposite ? -1 : 1;
    for (const { box, tierNumber, columnNumber } of slots) {
      if (!box) continue;
      const offset = sign * (columnNumber - (frame.columns + 1) / 2) * (rack.boxWidth + rack.gap);
      positioned.push({
        box, row, x: x + (rotated ? 0 : offset), z: z - (rotated ? offset : 0),
        y: rack.firstShelf + (tierNumber - 1) * rack.rise + bin.height / 2,
        angle: (rotated ? Math.PI / 2 : 0) + (opposite ? Math.PI : 0),
      });
    }
  }
  return positioned;
}
