export const emptyRailFilters = { search: "", area: "", controller: "", kiosk: "", connection: "", usage: "" };

export function filterRails(rails, filters, kiosks) {
  const search = filters.search.trim().toLocaleLowerCase("vi");
  return rails.filter(rail => {
    const kiosk = kiosks.get(rail.kioskId);
    const controller = rail.controllerCode || "";
    if (filters.area && rail.farmingAreaId !== filters.area) return false;
    if (filters.controller === "<unassigned>" && rail.controllerDeviceId) return false;
    if (filters.controller && filters.controller !== "<unassigned>" && controller !== filters.controller) return false;
    if (filters.kiosk === "unassigned" ? rail.kioskId :
        filters.kiosk === "assigned" ? !rail.kioskId : filters.kiosk && rail.kioskId !== filters.kiosk) return false;
    if (filters.connection && Boolean(rail.online) !== (filters.connection === "online")) return false;
    if (filters.usage && Boolean(rail.enabled) !== (filters.usage === "enabled")) return false;
    return !search || [rail.code, rail.farmingAreaName, controller, kiosk?.code, kiosk?.name]
      .filter(Boolean).join(" ").toLocaleLowerCase("vi").includes(search);
  });
}
