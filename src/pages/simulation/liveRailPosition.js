// Rack positions use the same signed millimetres as the 2D rack view.
// X points right and Z up from the lower-left reference in each local frame.
export function liveRailPosition(status) {
  if (status?.positionX == null || status?.positionZ == null) return null;
  const x = Number(status.positionX), z = Number(status.positionZ);
  return Number.isFinite(x) && Number.isFinite(z) ? { x, z } : null;
}

export function mergeRailStatus(previous, status) {
  const position = liveRailPosition(status);
  return {
    position: position ?? previous?.position ?? null,
    stale: !position || status?.online !== true,
    homed: typeof status?.homed === "boolean" ? status.homed : previous?.homed ?? null,
    running: Boolean(position && status?.online && status?.currentKind),
  };
}
