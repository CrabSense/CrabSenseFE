import fetchAPI from "./api";
import { serializePlan } from "../pages/simulation/floorPlan";
import { notifyRackChange } from "../lib/rackEvents";
import { areaParams } from "../lib/areaPages.js";

const key = "ras-layout-v1";

export async function readLayouts(areaId, signal) {
  const params = areaParams(areaId);
  params.set("category", "ras-layout");
  const response = await fetchAPI("/settings?" + params, { signal, cache: "no-store" });
  if (!response?.success || !Array.isArray(response.data)) {
    throw new Error(response?.message || "Không tải được bố trí mặt bằng.");
  }
  const layouts = new Map();
  for (const entry of response.data) {
    if (entry.key !== key || !entry.farmingAreaId) continue;
    try {
      layouts.set(entry.farmingAreaId, JSON.parse(entry.value) ?? {});
    } catch {
      layouts.set(entry.farmingAreaId, {}); // Signal invalid saved data, not an unsaved room.
    }
  }
  return layouts;
}

export async function saveLayout(areaId, plan) {
  const value = JSON.stringify(serializePlan(plan));
  const response = await fetchAPI("/settings/" + key, {
    method: "PUT",
    body: JSON.stringify({ farmingAreaId: areaId, category: "ras-layout", value, description: "Bố trí kệ và vùng RAS (mm)" }),
  });
  if (!response?.success || response.data?.farmingAreaId !== areaId || response.data?.value !== value) {
    throw new Error(response?.message || "Máy chủ chưa xác nhận bố trí. Vui lòng thử lại.");
  }
  notifyRackChange(areaId);
}
