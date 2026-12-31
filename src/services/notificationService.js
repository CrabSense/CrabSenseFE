import fetchAPI from "./api";

async function request(path, areaId, signal, params = {}, method = "GET") {
  const query = new URLSearchParams(params);
  if (areaId) query.set("farmingAreaId", areaId);
  const result = await fetchAPI(`/notifications/${path}${query.size ? "?" + query : ""}`, {
    method, signal, cache: "no-store",
  });
  if (!result?.success) throw new Error("Notification request failed");
  return result;
}

function count(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error("Invalid unread count");
  return value;
}

export default {
  async unread(areaId, signal) {
    const response = await request("unread/count", areaId, signal);
    return count(response.data?.unreadCount);
  },
  async list(areaId, unreadOnly, page, pageSize, signal) {
    const result = await request("me", areaId, signal, { page, pageSize, unreadOnly });
    if (!Array.isArray(result.data) || typeof result.hasMore !== "boolean") {
      throw new Error("Invalid notification page");
    }
    return { rows: result.data, unread: count(result.unreadCount), more: result.hasMore };
  },
  markRead(areaId, id, signal) {
    return request(encodeURIComponent(id) + "/read", areaId, signal, {}, "PATCH");
  },
  markAll(areaId, signal) {
    return request("read-all", areaId, signal, {}, "PATCH");
  },
};
