
import fetchAPI from "./api";

function unwrap(response) {
  if (!response?.success) {
    throw new Error(response?.message || "API request failed.");
  }

  return response.data;
}

const alertService = {
  async getAll({
    activeOnly = true,
    sourceKind, incidentStatus, rowId, operationalOnly,
    page, pageSize,
    farmingAreaId = null,
    boxId = null,
  } = {}) {
    const params = new URLSearchParams();
    if (page) params.set("page", String(page));
    if (pageSize) params.set("pageSize", String(pageSize));

    params.set("activeOnly", String(activeOnly));
    if (sourceKind) params.set("sourceKind", sourceKind);
    if (incidentStatus) params.set("incidentStatus", incidentStatus);
    if (rowId) params.set("rowId", rowId);
    if (operationalOnly) params.set("operationalOnly", "true");

    if (farmingAreaId) {
      params.set("farmingAreaId", farmingAreaId);
    }

    if (boxId) {
      params.set("boxId", boxId);
    }

    const response = await fetchAPI(`/alerts?${params}`, { cache: "no-store" });
    const data = unwrap(response);

    if (!Array.isArray(data)) {
      throw new Error("Invalid alerts response.");
    }

    return data;
  },

  async getHistory({
    days = 30,
    page, pageSize,
    farmingAreaId = null,
  } = {}) {
    const params = new URLSearchParams();
    if (page) params.set("page", String(page));
    if (pageSize) params.set("pageSize", String(pageSize));

    params.set("days", String(days));

    if (farmingAreaId) {
      params.set("farmingAreaId", farmingAreaId);
    }

    const response = await fetchAPI(
      `/alerts/history?${params}`
    );

    const data = unwrap(response);

    if (!Array.isArray(data)) {
      throw new Error("Invalid alert history response.");
    }

    return data;
  },

  async getById(id, signal) {
    return unwrap(
      await fetchAPI(`/alerts/${encodeURIComponent(id)}`, { signal, cache: "no-store" })
    );
  },

  async acknowledge(id) {
    return unwrap(
      await fetchAPI(
        `/alerts/${encodeURIComponent(id)}/acknowledge`,
        {
          method: "PATCH",
          body: JSON.stringify({ userId: null }),
        }
      )
    );
  },

  async startProcessing(id) {
    return unwrap(
      await fetchAPI(
        `/alerts/${encodeURIComponent(id)}/process`,
        {
          method: "POST",
          body: JSON.stringify({ userId: null }),
        }
      )
    );
  },

  async resolve(id, payload) {
    return unwrap(
      await fetchAPI(
        `/alerts/${encodeURIComponent(id)}/resolve`,
        {
          method: "PATCH",
          body: JSON.stringify({
            ...payload,
            userId: null,
          }),
        }
      )
    );
  },
};

export default alertService;
