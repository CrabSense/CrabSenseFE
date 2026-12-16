import fetchAPI from "./api";

function unwrap(response) {
  if (!response?.success) {
    throw new Error(response?.message || "API request failed.");
  }
  return response.data;
}

const moltingHistoryService = {
  async areas() {
    const data = unwrap(await fetchAPI("/ai/molting-service/areas"));
    if (!Array.isArray(data)) {
      throw new Error("Invalid molting areas response.");
    }
    return data.map((row) => {
      const id = String(row.farmingAreaId ?? row.FarmingAreaId ?? "");
      const code = String(row.code ?? row.Code ?? "").trim();
      const name = String(row.name ?? row.Name ?? "").trim();
      return {
        id,
        label: [code, name].filter(Boolean).join(" — ") || id,
      };
    }).filter((row) => row.id);
  },

  async list({ farmingAreaId, from, to, outcome, search } = {}) {
    const params = new URLSearchParams();
    params.set("farmingAreaId", farmingAreaId);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (outcome) params.set("outcome", outcome);
    if (search?.trim()) params.set("search", search.trim());

    const data = unwrap(await fetchAPI(`/ai/molting-service/history?${params}`));
    if (!Array.isArray(data)) {
      throw new Error("Invalid molting history response.");
    }
    return data;
  },

  image(detectionId, signal) {
    return fetchAPI(
      `/ai/detections/${encodeURIComponent(detectionId)}/image`,
      { signal, cache: "no-store" },
      { responseType: "image", maxBytes: 8 * 1024 * 1024 },
    );
  },
};

export default moltingHistoryService;
