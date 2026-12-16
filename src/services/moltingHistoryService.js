import fetchAPI from "./api";

function unwrap(response) {
  if (!response?.success) {
    throw new Error(response?.message || "API request failed.");
  }
  return response.data;
}

const moltingHistoryService = {
  async list({ farmingAreaId, from, to, outcome, search } = {}) {
    const params = new URLSearchParams();
    params.set("farmingAreaId", farmingAreaId);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (outcome) params.set("outcome", outcome);
    if (search?.trim()) params.set("search", search.trim());

    const data = unwrap(await fetchAPI(`/harvest-assignments/molting-history?${params}`));
    if (!Array.isArray(data)) {
      throw new Error("Invalid molting history response.");
    }
    return data;
  },
};

export default moltingHistoryService;
