
import fetchAPI from "./api";

function unwrap(response) {
  if (response == null) {
    throw new Error("Backend returned no response.");
  }

  if (response.success === false) {
    throw new Error(response.message || "Dashboard request failed.");
  }

  if (response.success === true) {
    return response.data;
  }

  return response;
}

function createQuery(farmingAreaId, periodRange = null, crabLotId = null) {
  const params = new URLSearchParams();
  if (farmingAreaId) {
    params.set("farmingAreaId", String(farmingAreaId));
  }
  if (periodRange?.periodStartUtc && periodRange?.periodEndUtc) {
    params.set("periodStartUtc", periodRange.periodStartUtc);
    params.set("periodEndUtc", periodRange.periodEndUtc);
  }
  if (crabLotId) {
    params.set("crabLotId", crabLotId);
  }

  const query = params.toString();
  return query ? `?${query}` : "";
}

const dashboardService = {
  async getAreaScope(signal) {
    return unwrap(await fetchAPI("/dashboard/area-scope", { signal, cache: "no-store" }));
  },

  async getOverview(farmingAreaId = null, periodRange = null, crabLotId = null, signal) {
    const query = createQuery(farmingAreaId, periodRange, crabLotId);
    const skipKpi = periodRange || crabLotId ? "" : (query ? "&" : "?") + "includeKpi=false&allowPartial=true";
    const response = await fetchAPI(
      `/dashboard/overview${query}${skipKpi}`, { signal, cache: "no-store" }
    );
    return unwrap(response);
  },

  async getWaterQuality(areaId, range, signal) {
    const query = new URLSearchParams({ farmingAreaId: areaId, range });
    return unwrap(await fetchAPI(`/dashboard/water-quality?${query}`, { signal, cache: "no-store" }));
  },

  async getRasEquipment(areaId, signal) {
    const query = new URLSearchParams({ farmingAreaId: areaId });
    return unwrap(await fetchAPI(`/dashboard/ras-equipment?${query}`, { signal, cache: "no-store" }));
  },

  async getRecentActivities(areaId, category, limit, cursor, signal, range = "all", search = "") {
    const query = new URLSearchParams({ category, limit: String(limit), range });
    if (search) query.set("search", search);
    if (areaId) query.set("farmingAreaId", areaId);
    if (cursor) query.set("cursor", cursor);
    return unwrap(await fetchAPI(`/dashboard/recent-activities?${query}`, { signal, cache: "no-store" }));
  },

  async getActivityDetail(areaId, category, id, signal) {
    const path = "/dashboard/recent-activities/" + encodeURIComponent(category) + "/" + encodeURIComponent(id);
    const query = areaId ? "?" + new URLSearchParams({ farmingAreaId: areaId }) : "";
    return unwrap(await fetchAPI(path + query, { signal, cache: "no-store" }));
  },

  async getProductionKpis(areaId, periodRange, lotId, signal) {
    const query = createQuery(areaId, periodRange, lotId);
    return unwrap(await fetchAPI(`/dashboard/production-kpis${query}`, { signal, cache: "no-store" }));
  },

  async getKpiDetails(areaId, range, lotId, filter, signal) {
    const params = new URLSearchParams(createQuery(areaId, range, lotId));
    for (const [key, value] of Object.entries(filter)) if (value !== "") params.set(key, value);
    return unwrap(await fetchAPI(`/dashboard/production-kpis/details?${params}`, { signal, cache: "no-store" }));
  },

  async getProductionToday(areaId, filters, signal) {
    const query = new URLSearchParams();
    if (areaId) query.set("farmingAreaId", areaId);
    for (const [key, value] of Object.entries(filters)) {
      if (value !== "" && value != null) query.set(key, value);
    }
    return unwrap(await fetchAPI(`/dashboard/production-today/details?${query}`, { signal, cache: "no-store" }));
  },

  async getCard(card, areaId, page, state, signal, filters = {}) {
    const query = new URLSearchParams({ page: String(page) });
    if (areaId) query.set("farmingAreaId", areaId);
    if (state) query.set("state", state);
    for (const key of ["pageSize", "search", "rowId", "sort", "itemId", "crabLotId", "condition", "reason"]) {
      if (filters[key]) query.set(key, filters[key]);
    }
    const data = unwrap(await fetchAPI(`/dashboard/cards/${encodeURIComponent(card)}?${query}`, { signal, cache: "no-store" }));
    if (!Array.isArray(data?.items)) throw new Error("Invalid dashboard card response.");
    return data;
  },

  async getInventoryDetail(card, id, areaId, signal) {
    const params = new URLSearchParams();
    if (areaId) params.set("farmingAreaId", areaId);
    const path = `/dashboard/cards/${encodeURIComponent(card)}/${encodeURIComponent(id)}`;
    return unwrap(await fetchAPI(path + "?" + params, { signal, cache: "no-store" }));
  },

  async getAreaStatusDetail(areaId, rowId, signal) {
    const path = "/dashboard/area-status/" + encodeURIComponent(areaId)
      + (rowId ? "/rows/" + encodeURIComponent(rowId) : "");
    return unwrap(await fetchAPI(path, { signal, cache: "no-store" }));
  },

  async getAreaStatus(areaId, page, pageSize, signal) {
    const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (areaId) query.set("farmingAreaId", areaId);
    return unwrap(await fetchAPI(`/dashboard/area-status?${query}`, { signal, cache: "no-store" }));
  },

  async getProductionTrends(areaId, range, signal) {
    const query = new URLSearchParams({ range });
    if (areaId) query.set("farmingAreaId", areaId);
    return unwrap(await fetchAPI(`/dashboard/production-trends?${query}`, { signal, cache: "no-store" }));
  },

  async getProductionDetails(areaId, { range, date, category, search, page, pageSize }, signal) {
    const query = new URLSearchParams({ range, category, page, pageSize });
    if (areaId) query.set("farmingAreaId", areaId);
    if (date) query.set("date", date);
    if (search) query.set("search", search);
    return unwrap(await fetchAPI(`/dashboard/production-trends/details?${query}`, { signal, cache: "no-store" }));
  },

  async getMoltingReviews(areaId, page, pageSize, signal, status = "pending", rowId = null) {
    const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize), status });
    if (rowId) query.set("rowId", rowId);
    if (areaId) query.set("farmingAreaId", areaId);
    return unwrap(await fetchAPI(`/dashboard/molting-reviews?${query}`, { signal, cache: "no-store" }));
  },

  async getMoltingReview(areaId, alertId, signal) {
    const path = "/dashboard/molting-reviews/" + encodeURIComponent(alertId) + createQuery(areaId);
    return unwrap(await fetchAPI(path, { signal, cache: "no-store" }));
  },

  async getCrabLots(areaId, signal) {
    const data = unwrap(await fetchAPI(`/dashboard/crab-lots${createQuery(areaId)}`, { signal, cache: "no-store" }));
    if (!Array.isArray(data?.items) || (data.farmingAreaId ?? null) !== (areaId ?? null)) {
      throw new Error("Backend returned an invalid crab-lot list.");
    }
    return data;
  },

  async getMetrics(farmingAreaId = null) {
    const response = await fetchAPI(
      `/dashboard/metrics${createQuery(farmingAreaId)}`
    );
    return unwrap(response);
  },
};

export default dashboardService;
