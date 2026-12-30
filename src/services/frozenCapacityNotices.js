import fetchAPI from "./api";

export async function frozenCapacityNotices(signal) {
  const response = await fetchAPI("/notifications/me?unreadOnly=true", { signal });
  if (!response?.success || !Array.isArray(response.data)) {
    throw new Error(response?.message || "Không tải được thông báo kho đông.");
  }
  return response.data.filter(row => row.typeCode === "frozen_bin_capacity_warning" && row.targetAreaId);
}

export async function markFrozenCapacityNoticeRead(id) {
  const response = await fetchAPI(`/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH" });
  if (!response?.success) throw new Error(response?.message || "Không thể đánh dấu đã đọc.");
}
