// A single room uses farmingAreaId. The overview batches only the visible cards.
export function areaParams(scope) {
  const params = new URLSearchParams();
  if (Array.isArray(scope)) {
    if (!scope.length || scope.some(id => !id)) throw new Error("Thiếu mã khu.");
    for (const id of scope) params.append("farmingAreaIds", id);
  } else if (scope) {
    params.set("farmingAreaId", scope);
  }
  return params;
}

// Build one complete scene, even when the API limits the requested page size.
export async function collectPages(params, pageSize, signal, read) {
  const items = [];
  for (let page = 1; ; page++) {
    signal?.throwIfAborted();
    if (pageSize) {
      params.set("page", page);
      params.set("pageSize", pageSize);
    }
    const data = await read(params.toString());
    signal?.throwIfAborted();
    if (Array.isArray(data) && page === 1) return data;
    if (!Array.isArray(data?.items) || (pageSize && data.page != null && data.page !== page)) {
      throw new Error("Trang dữ liệu khu không hợp lệ.");
    }
    items.push(...data.items);
    const more = data.hasNext ?? (data.totalPages != null ? page < data.totalPages : items.length < data.totalCount);
    if (!pageSize || !more) return items;
    if (!data.items.length || (data.totalPages != null && page >= data.totalPages)) {
      throw new Error("Dữ liệu khu trả về thiếu trang.");
    }
  }
}
