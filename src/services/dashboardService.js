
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
  async getOverview(farmingAreaId = null, periodRange = null, crabLotId = null) {
    const response = await fetchAPI(
      `/dashboard/overview${createQuery(farmingAreaId, periodRange, crabLotId)}`
    );
    return unwrap(response);
  },

  async getCard(card, areaId, page) {
    const query = new URLSearchParams({ page: String(page) });
    if (areaId) query.set("farmingAreaId", areaId);
    const data = unwrap(await fetchAPI(`/dashboard/cards/${encodeURIComponent(card)}?${query}`));
    if (!Array.isArray(data?.items)) throw new Error("Invalid dashboard card response.");
    return data;
  },

  async getCrabLots() {
    const data = unwrap(await fetchAPI("/crab-lots"));
    if (!Array.isArray(data)) {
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
