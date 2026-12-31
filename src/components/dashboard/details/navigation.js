import { cardIcons } from "../stats/dashboardCards.js";
import { deviceStates } from "../../../services/monitoringInventory.js";

export const pageSizes = [10, 25, 50];
export const cardStates = {
  boxes: ["occupied", "available", "unavailable"],
  crabs: ["molted", "unmolted"],
  devices: deviceStates,
};
export const isDaily = card => ["stocking", "molting", "harvest", "mortality"].includes(card);
export const sortable = card => card === "boxes" || card === "crabs";
export function cardFromPath(path) {
  const key = /^\/dashboard\/cards\/([^/]+)\/?$/.exec(path)?.[1];
  return Object.hasOwn(cardIcons, key) ? key : null;
}

export function cardPath(card, areaId, rowId) {
  if (!Object.hasOwn(cardIcons, card)) return "/dashboard";
  const params = new URLSearchParams({ farmingAreaId: areaId || "all" });
  if (["boxes", "devices", "alerts", "crabs"].includes(card) && rowId) params.set("rowId", rowId);
  if (card === "alerts") params.set("from", "dashboard");
  return (card === "alerts" ? "/alerts?" : "/dashboard/cards/" + card + "?") + params;
}

// Keep only dashboard filters. A return link must never point to an arbitrary URL.
export function dashboardPath(areaId, search) {
  const previous = new URLSearchParams(search);
  const params = new URLSearchParams({ farmingAreaId: areaId || "all" });
  for (const key of ["range", "periodType", "period", "lot"]) {
    if (previous.has(key) && (key !== "lot" || previous.get("farmingAreaId") === (areaId || "all")))
      params.set(key, previous.get(key));
  }
  return "/dashboard?" + params;
}

export function readFilters(card, params) {
  const pageSize = Number(params.get("pageSize"));
  const page = Number(params.get("page"));
  const state = params.get("state");
  return {
    ...(sortable(card) && params.get("itemId") ? { itemId: params.get("itemId") } : {}),
    page: Number.isInteger(page) && page > 0 && page <= 100000 ? page : 1,
    pageSize: pageSizes.includes(pageSize) ? pageSize : 25,
    state: cardStates[card]?.includes(state) ? state : "",
    search: (params.get("search") || "").trim().slice(0, 80),
    rowId: ["boxes", "devices", "crabs"].includes(card) ? params.get("rowId") || "" : "",
    ...(card === "crabs" ? { crabLotId: params.get("crabLotId") || "", condition: params.get("condition") || "" } : {}),
    ...(card === "boxes" ? { reason: params.get("reason") || "" } : {}),
    sort: sortable(card) ? (params.get("sort") === "desc" ? "desc" : "asc") : "",
  };
}

export function listParams(areaId, filters, changes) {
  const next = { ...filters, page: 1, ...changes };
  const params = new URLSearchParams({ farmingAreaId: areaId || "all" });
  for (const key of ["state", "search", "rowId", "crabLotId", "condition", "reason"]) if (next[key]) params.set(key, next[key]);
  if (next.page > 1) params.set("page", next.page);
  if (next.pageSize !== 25) params.set("pageSize", next.pageSize);
  if (next.sort === "desc") params.set("sort", next.sort);
  return params;
}

export function visiblePages(page, last) {
  const start = Math.max(2, Math.min(page - 1, last - 3));
  const end = Math.min(last - 1, start + (page === 1 ? 1 : 2));
  const pages = [1];
  if (start > 2) pages.push("before");
  for (let n = start; n <= end; n++) pages.push(n);
  if (end < last - 1) pages.push("after");
  if (last > 1) pages.push(last);
  return pages;
}

const count = n => Number.isSafeInteger(n) && n >= 0;
export function validCardPage(data, card, filters, areaId, areas) {
  const { page, pageSize, state, rowId } = filters;
  const allowed = id => (!areaId || areaId === id) && areas.some(area => area.id === id);
  if (!data || (data.farmingAreaId ?? null) !== areaId || !Number.isFinite(Date.parse(data.asOfUtc)) ||
      !count(data.totalCount) || data.page !== page || data.pageSize !== pageSize ||
      !Array.isArray(data.items) ||
      data.items.length !== Math.min(pageSize, Math.max(0, data.totalCount - (page - 1) * pageSize)) ||
      data.hasMore !== (page * pageSize < data.totalCount) ||
      new Set(data.items.map(row => row.id)).size !== data.items.length ||
      data.items.some(row => !row.id || !row.code || !allowed(row.areaId) ||
        (filters.itemId && row.id !== filters.itemId) ||
        (rowId && row.rowId !== rowId) || (state && row.state !== state) ||
        (cardStates[card] && !cardStates[card].includes(row.state)))) return false;
  if ((card === "boxes" || (card === "crabs" && rowId)) && (!Array.isArray(data.rowOptions) ||
      data.rowOptions.some(r => !r.id || !allowed(r.areaId)) ||
      data.items.some(item => !data.rowOptions.some(r => r.id === item.rowId && r.areaId === item.areaId)) ||
      (rowId && !data.rowOptions.some(r => r.id === rowId)))) return false;
  if (sortable(card)) {
    if (!data.stateCounts || !Object.entries(data.stateCounts).every(([s, n]) => cardStates[card].includes(s) && count(n)))
      return false;
    const total = state ? data.stateCounts[state] ?? 0 : Object.values(data.stateCounts).reduce((sum, n) => sum + n, 0);
    if (total !== data.totalCount) return false;
  }
  return true;
}
