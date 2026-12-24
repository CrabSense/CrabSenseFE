import { rack } from "../../lib/rowFrame.js";

// Local +X from left to right, +Z points into the aisle. Grow the spans, not the camera head.
export function gantryFor({ frame, rail, rotated, opposite }) {
  const mm = .002;
  const halfWidth = (frame.length / 2 - 60) * mm;
  const rear = (frame.depth / 2 + 10) * mm;
  const front = rear + 265 * mm;
  const dz = (front - rear) / 320;
  const postZ = front - 230 * dz;
  const lensY = .465 + (rail.offsetZmm ?? 0) * mm;
  const lensZ = rear + 23 * mm;
  const x = (rail.offsetXmm ?? 0) * mm, z = (rail.offsetYmm ?? 0) * mm;
  return {
    x, z, angle: (rotated ? Math.PI / 2 : 0) + (opposite ? Math.PI : 0),
    dx: mm, dy: mm, dz, halfWidth, front, postZ,
    postX: halfWidth - 10 * mm, screwX: halfWidth + .051, beamZ: postZ + .106,
    lensZ, lensPitch: -Math.atan2(lensY - .116, lensZ + z + .042), railOffset: .103,
    top: (rack.firstShelf + (frame.tiers - 1) * rack.rise) * mm + lensY + .277,
    bottom: rack.firstShelf * mm + lensY - .103,
    left: -(frame.columns - 1) * (rack.boxWidth + rack.gap) * mm / 2 - x,
  };
}

// Transform controller millimetres in the rack frame into the model coordinates.
export function railModelPosition(g, { x, z }) {
  return { x: g.left + x * g.dx, y: g.bottom + z * g.dy };
}
