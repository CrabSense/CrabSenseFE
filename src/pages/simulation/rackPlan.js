import { rack, rowFrame } from "../../lib/rowFrame.js";

// Millimetres measured from the interior faces to the outside of the frame feet.
export const clearance = { rear: 300, end: 500, aisle: 1200 };
const frontEdge = clearance.rear + rack.depth;
const gap = 200; // Between adjacent racks along the same wall.

// Opposing racks face into one shared aisle. All four walls use the same rules.
export function planRacks(rows, areaId, length, depth, height) {
  const missing = [], configured = [];
  for (const row of rows) {
    if (row.farmingAreaId !== areaId || row.isActive === false) continue;
    const frame = rowFrame(row);
    if (frame) configured.push({ row, frame });
    else missing.push(row);
  }

  function pack(sideFirst, shareCorners) {
    const places = [];
    const remaining = new Set(configured);

    function line(rotated, opposite, start, end) {
      const span = rotated ? depth : length;
      const reach = rotated ? length : depth;
      if (reach < frontEdge * (opposite ? 2 : 1) + clearance.aisle) return false;
      const available = span - start - end;
      const items = [];
      let used = 0;
      for (const item of remaining) {
        const offset = used ? used + gap : 0;
        if (item.frame.height > height || offset + item.frame.length > available) continue;
        items.push({ ...item, offset });
        used = offset + item.frame.length;
        remaining.delete(item);
      }
      const first = -span / 2 + start + (available - used) / 2;
      for (const { row, frame, offset } of items) {
        const along = first + offset + frame.length / 2;
        const across = (opposite ? 1 : -1) * (reach / 2 - clearance.rear - frame.depth / 2);
        places.push({ row, frame, rotated, opposite,
          x: rotated ? across : along, z: rotated ? along : across });
      }
      return items.length > 0;
    }

    // At a corner either reserve the first line's whole aisle or set both
    // lines back far enough for only the two walking areas to intersect.
    const end = shareCorners ? frontEdge + gap : clearance.end;
    const near = line(sideFirst, false, end, end);
    const far = line(sideFirst, true, end, end);
    const corner = shareCorners ? end : frontEdge + clearance.aisle;
    const left = near ? corner : clearance.end;
    const right = far ? corner : clearance.end;
    line(!sideFirst, false, left, right);
    line(!sideFirst, true, left, right);
    return { places, missing, outside: Array.from(remaining, item => item.row) };
  }

  // Keep the rear wall as the first choice when several layouts fit equally well.
  let best = pack(false, false);
  for (const [sideFirst, shareCorners] of [[true, false], [false, true], [true, true]]) {
    if (!best.outside.length) break;
    const candidate = pack(sideFirst, shareCorners);
    if (candidate.places.length > best.places.length) best = candidate;
  }
  return best;
}
