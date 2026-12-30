export const areaStorageKey = userId => userId ? "crabsense:selectedFarmingAreaId:" + userId : null;
export const areaGroups = ["Active", "Suspended", "Closed"];

export function validateAreaScope(scope) {
  const list = scope?.areas;
  if (!Array.isArray(list) || !scope.scopeVersion?.startsWith("all:") ||
      !Number.isFinite(Date.parse(scope.asOfUtc)) || scope.totalAreas !== list.length ||
      list.some(a => !a?.id || typeof a.code !== "string" || typeof a.name !== "string" ||
        !areaGroups.includes(a.status) || a.isActive !== (a.status === "Active") ||
        !Number.isSafeInteger(a.boxCount) || a.boxCount < 0) ||
      new Set(list.map(a => a.id)).size !== list.length ||
      scope.totalBoxes !== list.reduce((count, a) => count + a.boxCount, 0)) {
    throw new Error("Invalid area scope");
  }
  return scope;
}

export function selectionState(scope, requestedId, failed) {
  if (!scope) return failed ? "error" : "loading";
  if (!scope.areas.length) return "empty";
  if (requestedId && !scope.areas.some(a => a.id === requestedId)) return "choose";
  return "ready";
}

function normalize(value) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("đ", "d").trim();
}

export function matchesArea(area, text) {
  return normalize(area.code + " " + area.name).includes(normalize(text));
}
