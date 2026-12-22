export function hasCoordinates(area) {
  return Number.isFinite(area?.latitude) && Math.abs(area.latitude) <= 90 &&
    Number.isFinite(area?.longitude) && Math.abs(area.longitude) <= 180 &&
    !(area.latitude === 0 && area.longitude === 0);
}

export function areaStatus(area) {
  if (!area.isActive) return "closed";
  if (area.alertBoxCount > 0) return "alert";
  if (area.watchBoxCount > 0) return "watch";
  return "normal";
}

export const statusColors = { normal: "#0d8a74", watch: "#d98c10", alert: "#d8444a", closed: "#738492" };

export function areaAddress(area) {
  return [area.address, area.communeName, area.provinceName].filter(Boolean).join(", ") || area.location || area.region;
}

export function markerGroups(areas) {
  const groups = new Map();
  for (const area of areas) {
    if (!hasCoordinates(area)) continue;
    const key = [area.longitude.toFixed(6), area.latitude.toFixed(6)].join(",");
    if (!groups.has(key)) groups.set(key, { key, point: [area.longitude, area.latitude], areas: [] });
    groups.get(key).areas.push(area);
  }
  return [...groups.values()];
}

export function addressKey(form) {
  return JSON.stringify([form?.regionCode, form?.subRegionCode, form?.provinceCode,
    form?.communeCode, form?.address?.trim()]);
}
