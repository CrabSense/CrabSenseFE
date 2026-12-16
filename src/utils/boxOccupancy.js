export function boxHasCrab(box) {
  return (
    Boolean(box.isOccupied) ||
    (Number(box.crabCount) || 0) > 0 ||
    Boolean(box.crabId)
  );
}
