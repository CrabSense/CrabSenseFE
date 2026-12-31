import fetchAPI from "./api";
import dashboardService from "./dashboardService";
import { validDevicePage } from "./monitoringInventory";
import { validateBoxes, splitLegacyPage, validateOverview } from "./monitoringModel";
import { validWater } from "../components/dashboard/water/waterQuality";

async function read(path, areaId, signal, filters = {}) {
  const params = new URLSearchParams();
  if (areaId) params.set("farmingAreaId", areaId);
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  const response = await fetchAPI("/monitoring/" + path + "?" + params, { signal, cache: "no-store" });
  if (!response?.success || !response.data) throw new Error("Missing monitoring response");
  return response.data;
}

function scoped(data, areaId) {
  if (!data || (data.farmingAreaId ?? null) !== areaId || !Number.isFinite(Date.parse(data.asOfUtc)))
    throw new Error("Invalid monitoring scope");
  return data;
}

// The signed-in area lookup advertises support. Never retry a denied read on an older endpoint.
export async function getOverview({ areaId, modern }, signal) {
  if (modern) return validateOverview(scoped(await read("overview", areaId, signal), areaId));
  const legacy = scoped(await dashboardService.getOverview(areaId, null, null, signal), areaId);
  return validateOverview(legacy);
}

export async function getWater({ areaId, modern }, signal) {
  const data = modern ? await read("water", areaId, signal)
    : await dashboardService.getWaterQuality(areaId, "1h", signal);
  if (!validWater(data, areaId, "1h", modern)) throw new Error("Invalid readings");
  return data;
}

export async function getDevices({ areaId, modern, areas }, page, signal) {
  const data = modern ? await read("devices", areaId, signal, { page })
    : await dashboardService.getCard("devices", areaId, page, "", signal, { pageSize: 10 });
  if (!validDevicePage(data, areaId, page, "", 10) || data.items.some(d => !areas.some(a => a.id === d.areaId)))
    throw new Error("Invalid device inventory");
  return scoped(data, areaId);
}

export async function getBoxes({ areaId, modern, areas }, filters, signal) {
  const { page, state, rowId, search } = filters;
  if (modern) {
    const data = scoped(await read("boxes", areaId, signal, filters), areaId);
    return validateBoxes(data, areas, page, true);
  }
  // Older Cloud releases accept a minimum page size of ten.
  const options = { pageSize: 10, rowId, search, reason: state === "maintenance" ? state : "" };
  const data = scoped(await dashboardService.getCard("boxes", areaId, Math.ceil(page / 2),
    state === "maintenance" ? "unavailable" : state, signal, options), areaId);
  return validateBoxes(splitLegacyPage(data, page), areas, page, false);
}

export async function getDetail({ areaId, modern }, target, signal) {
  const { type, item } = target;
  const data = modern ? await read(type + "/" + encodeURIComponent(item.id), areaId, signal)
    : await dashboardService.getInventoryDetail("boxes", item.id, areaId, signal);
  if (data?.item?.id !== item.id || data.item.areaId !== item.areaId ||
      (type === "boxes" && data.item.boxCapacity !== 1)) throw new Error("Invalid detail scope");
  return scoped(data, areaId);
}
