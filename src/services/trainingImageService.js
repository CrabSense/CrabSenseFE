// 2026-12-03 19:10 (+07): gọi API ảnh huấn luyện cua lột của Quản trị hệ thống.
import fetchAPI from "./api";

const id = value => encodeURIComponent(value);

async function call(path, options, config) {
  try {
    const response = await fetchAPI(path, options, config);
    return response?.data ?? null;
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    const wrapped = new Error(error?.status === 403
      ? "Chỉ Quản trị hệ thống dùng được chức năng này."
      : error?.message || "Không kết nối được máy chủ.");
    wrapped.status = error?.status;
    throw wrapped;
  }
}

const trainingImageService = {
  summary: signal => call("/training-images/summary", { signal }),
  list: (label, skip, take, signal) => {
    const query = new URLSearchParams({ skip: String(skip || 0), take: String(take || 60) });
    if (label) query.set("label", label);
    return call("/training-images?" + query, { signal });
  },
  upload: (label, note, blob) => {
    const form = new FormData();
    form.append("label", label);
    if (note) form.append("note", note);
    form.append("file", blob, "frame.jpg");
    return call("/training-images", { method: "POST", body: form });
  },
  relabel: (imageId, label) => call("/training-images/" + id(imageId), { method: "PUT", body: JSON.stringify({ label }) }),
  remove: imageId => call("/training-images/" + id(imageId), { method: "DELETE" }),
  picture: (imageId, signal) => fetchAPI("/training-images/" + id(imageId) + "/content", { signal, cache: "no-store" },
    { responseType: "image", maxBytes: 4 * 1024 * 1024 }),
  model: signal => call("/training-images/model", { signal }),
  // Hình camera của khung (quản trị hệ thống).
  preview: (railId, signal) => call("/rails/" + id(railId) + "/platform-preview", { signal }),
};

export default trainingImageService;
