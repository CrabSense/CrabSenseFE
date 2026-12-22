// GET /boxes counts live allocations. A code, alert, or an old tag alone
// must never turn an empty box into a stocked one.
export function hasLiveCrab(box) {
  if (box.crabCount != null) return Number(box.crabCount) > 0;
  return box.isOccupied === true || (box.isOccupied == null && Boolean(box.crabId));
}

// A water alert or a premolt prediction is not evidence of a shed shell.
export function isMoltBox(box) {
  const condition = box.crabCondition ?? box.crabMoltingStage;
  return hasLiveCrab(box) && (box.hasMoltAlert === true || condition?.toLowerCase() === "softshell");
}

export function hasShell(box) {
  return box.harvestPreview === "shell" || isMoltBox(box);
}

// Keep the rehearsal separate from the stock record. A new allocation, a
// dismissed alert or an actual harvest always supersedes a local preview.
export function rehearseHarvest(box, preview) {
  if (!preview || !isMoltBox(box) || !box.crabId || box.crabId !== preview.crabId
      || box.crabInBoxSince !== preview.since) return box;
  return { ...box, harvestPreview: preview.stage, isOccupied: false, crabCount: 0,
    status: "empty", hasMoltAlert: false };
}

// Stable appearance follows the animal if staff move it to another box.
export function appearanceId(box) {
  const key = String(box.crabId || box.crabTag || box.id);
  let id = 0;
  for (const char of key) id = (id * 31 + char.charCodeAt(0)) >>> 0;
  return id % 4096;
}
