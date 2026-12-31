import { displayName } from "../stats/dashboardCards.js";

export const ranges = {
  all: ["Tất cả thời gian", "All time"],
  today: ["Hôm nay", "Today"],
  "7d": ["7 ngày qua", "Last 7 days"],
  "30d": ["30 ngày qua", "Last 30 days"],
};

export const categories = {
  all: ["Tất cả", "All"],
  stocking: ["Thả cua", "Stocking"],
  care: ["Chăm sóc", "Care"],
  molting: ["Lột xác", "Molting"],
  mortality: ["Cua chết", "Deaths"],
  harvest: ["Thu hoạch", "Harvest"],
  devices: ["Thiết bị", "Devices"],
};

const titles = {
  stocking: ["Thả cua vào hộp", "Crab stocked"],
  molting: ["Ghi nhận cua lột thành công", "Successful molt recorded"],
  mortality: ["Xác nhận cua chết", "Crab death confirmed"],
  harvest: ["Hoàn tất thu hoạch", "Harvest completed"],
  Online: ["Thiết bị kết nối trở lại", "Device reconnected"],
  Offline: ["Thiết bị mất kết nối", "Device disconnected"],
};

const careTitles = {
  feeding: ["Cho cua ăn", "Feeding"],
  waterchange: ["Thay nước", "Water changed"],
  mineraladdition: ["Bổ sung khoáng", "Minerals added"],
  cleaning: ["Vệ sinh hộp nuôi", "Box cleaning"],
  medication: ["Ghi nhận dùng thuốc", "Medication recorded"],
  inspection: ["Kiểm tra cua", "Crab inspection"],
  note: ["Ghi chú chăm sóc", "Care note"],
  task: ["Ghi nhận công việc", "Task recorded"],
};

export function activityText(item, { tr, date, number, kg }) {
  const { category, areaCodes, boxCodes, crabCode, lotCode, voucherCode, crabCount, weightKg, deviceCode } = item;
  const care = item.careType?.toLowerCase();
  const title = category === "care"
    ? tr(...(Object.hasOwn(careTitles, care) ? careTitles[care] : categories.care))
    : tr(...titles[category === "devices" ? item.connectionStatus : category]);
  const areas = areaCodes.join(", ");
  const boxes = boxCodes.join(", ");
  const quantity = crabCount != null && number(crabCount) + tr(" con", crabCount === 1 ? " crab" : " crabs");
  const weight = weightKg != null && kg(weightKg);
  const day = date(item.occurredAt);
  const time = date(item.occurredAt, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  const device = deviceCode && displayName({ ...item, code: deviceCode });
  const summary = category === "devices" ? [device, areas].filter(Boolean).join(" · ") : [
    areas, boxCodes.length > 2 ? number(boxCodes.length) + tr(" hộp", " boxes") : boxes,
    crabCode, lotCode, voucherCode && tr("Phiếu ", "Voucher ") + voucherCode, quantity, weight,
  ].filter(Boolean).join("  •  ");
  return { title, day, time, summary, areas, device, boxes, quantity, weight };
}

export function activityKey(item) {
  return item.category + "/" + item.id;
}

export function appendActivities(previous, page, areaId, category, range = "all", search = "") {
  if ((page?.range ?? "all") !== range || (page?.search ?? "") !== search) throw new Error("Activity filters changed");
  if (previous && previous.scopeVersion !== page?.scopeVersion) throw new Error("Activity scope changed");
  const validCodes = codes => Array.isArray(codes) && codes.every(x => typeof x === "string");
  if ((page?.farmingAreaId || null) !== (areaId || null) || page?.category !== category
      || !Array.isArray(page.items) || (page.nextCursor != null && (!page.items.length
        || typeof page.nextCursor !== "string" || !page.nextCursor || page.nextCursor === previous?.nextCursor))) {
    throw new Error("Invalid activity page");
  }
  const items = [...(previous?.items || [])];
  const seen = new Set(items.map(activityKey));
  for (const item of page.items) {
    if (!item?.id || !Object.hasOwn(categories, item.category) || item.category === "all"
        || (category !== "all" && item.category !== category)
        || (areaId && item.areaId && item.areaId !== areaId)
        || !validCodes(item.areaCodes) || !item.areaCodes.length || !validCodes(item.boxCodes)
        || !Number.isFinite(Date.parse(item.occurredAt))
        || (item.category === "devices" && !["Online", "Offline"].includes(item.connectionStatus))
        || (item.careType != null && typeof item.careType !== "string")) {
      throw new Error("Invalid activity");
    }
    if (seen.has(activityKey(item))) continue;
    items.push(item);
    seen.add(activityKey(item));
  }
  return { items, asOfUtc: previous?.asOfUtc ?? page.asOfUtc, nextCursor: page.nextCursor, scopeVersion: page.scopeVersion };
}

export function validateActivityDetail(data, areaId, selected) {
  const item = data?.activity;
  if (!item || item.id !== selected.id || item.category !== selected.category ||
      (item.areaId || null) !== (selected.areaId || null) ||
      (data.farmingAreaId || null) !== (areaId || null) || !data.scopeVersion ||
      !Number.isFinite(Date.parse(data.asOfUtc)) ||
      !Array.isArray(data.harvestItems) || data.harvestItems.some(line => !line?.boxId || !line.boxCode) ||
      !Array.isArray(data.relatedAlertIds) || data.relatedAlertIds.some(id => typeof id !== "string" || !id) ||
      (item.category === "devices" && (!item.deviceId || !item.deviceCode ||
        !["Online", "Offline"].includes(item.previousStatus) || item.previousStatus === item.connectionStatus))) {
    throw new Error("Invalid activity detail");
  }
  appendActivities(null, { farmingAreaId: areaId, category: item.category, items: [item] }, areaId, item.category);
  return data;
}

// A historical event may be older than today's production cards. Link only to
// the verified area and physical records returned by the detail endpoint.
export function activityLinks({ activity, navigationTarget, relatedAlertIds, harvestItems }) {
  const { areaId, deviceCode, boxId } = activity;
  if (!areaId) return {};
  const path = (base, args) => base + "?" + new URLSearchParams({ farmingAreaId: areaId, ...args });
  if (navigationTarget === "devices" && activity.category === "devices" && deviceCode) {
    return {
      monitoring: path("/monitoring", { from: "dashboard" }),
      device: path("/dashboard/cards/devices", { search: deviceCode }),
      alerts: relatedAlertIds.map(alertId => path("/alerts", { from: "dashboard", alertId })),
    };
  }
  if (navigationTarget !== "boxes") return {};
  const box = itemId => path("/dashboard/cards/boxes", { itemId });
  return {
    boxes: boxId ? box(boxId) : path("/dashboard/cards/boxes", {}),
    lines: harvestItems.map(line => box(line.boxId)),
  };
}
