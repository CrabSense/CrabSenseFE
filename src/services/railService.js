// 2026-11-30 00:21 (+07): gọi API khung ray camera cho Quản trị hệ thống và Quản trị viên trại.
// 2026-11-30 23:52 (+07): tách việc của quản trị hệ thống và quản trị viên trại.
import fetchAPI from "./api";
import { areaParams, collectPages } from "../lib/areaPages.js";
import { motionFailReason, railErrorMessage } from "../components/rails/railModel";

const id = value => encodeURIComponent(value);

async function request(path, { method = "GET", body, params, signal, context } = {}) {
  const query = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== "" && value != null) query.set(key, String(value));
  });
  try {
    const response = await fetchAPI(path + (query.size ? "?" + query : ""), {
      method,
      signal,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return response?.data ?? null;
  } catch (error) {
    const wrapped = new Error(railErrorMessage(error?.message, context, error?.status));
    wrapped.status = error?.status;
    throw wrapped;
  }
}

async function list(path, options) {
  const data = await request(path, options);
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  throw new Error("Máy chủ trả dữ liệu không đúng định dạng.");
}

const rail = railId => "/rails/" + id(railId);

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

/** POST xong chỉ là máy chủ nhận việc. Đợi mạch báo, lỗi thì ném ra để hiện trên nút. */
// 2026-12-01 18:26 (+07): quãng dài chạy chậm được chờ lâu hơn 2 phút.
async function awaitMotion(railId, waitMs = 120000, expectedKind) {
  let runId;
  let deadline = Date.now() + waitMs;
  while (Date.now() < deadline) {
    const status = await request(rail(railId) + "/status");
    if (status?.farmingRowId && expectedKind && status.currentKind === expectedKind) {
      runId ??= status.currentRunId;
      if (status.currentRunId === runId && status.online && status.currentPhase === "limit_wait") {
        deadline = Date.now() + waitMs;
      }
    }
    if (!status?.currentKind) {
      const rows = await list(rail(railId) + "/runs", { params: { take: 1 } });
      const why = motionFailReason(rows[0]);
      if (why) throw new Error(why);
      if (status?.farmingRowId && expectedKind && (rows[0]?.phase !== "done" || rows[0]?.kind !== expectedKind
        || (runId && rows[0]?.id !== runId) || !status.homed || status.error)) {
        throw new Error("Chưa xác nhận được camera đã tới đích. Kiểm tra lại trạng thái ray.");
      }
      return;
    }
    await pause(250);
  }
  throw new Error("Chưa nhận được kết quả từ mạch. Xem thẻ Lịch sử chụp.");
}

// A move can include the ESP's homing cycle before it retries the same target.
const pointMoveWaitMs = 15 * 60 * 1000;

async function command(railId, path, body, waitMs) {
  await request(rail(railId) + path, { method: "POST", body });
  await awaitMotion(railId, waitMs, path === "/home" ? "home" : undefined);
}

const railService = {
  // Khung của trại (quản trị viên trại, quản lý trại)
  list: signal => list("/rails", { signal }),
  layouts: (signal, farmingAreaId, pageSize) => collectPages(areaParams(farmingAreaId), pageSize, signal,
    query => request("/rails/layouts" + (query ? "?" + query : ""), { signal })),
  connections: signal => list("/rails/connections", { signal }),
  kioskOptions: (railId, signal) => list(rail(railId) + "/kiosks", { signal }),
  connectKiosk: (railId, body) => request(rail(railId) + "/kiosk", { method: "PUT", body }),
  approveController: controllerId => request("/controllers/" + id(controllerId) + "/approve", { method: "POST" }),
  createSimulation: body => request("/rails/simulations", { method: "POST", body }),
  availableControllers: (railId, signal) => list(rail(railId) + "/available-controllers", { signal }),
  pairController: (railId, controllerDeviceId) => request(rail(railId) + "/pair-controller", {
    method: "POST", body: { controllerDeviceId },
  }),
  updateSimulationOffset: (railId, body) => request(rail(railId) + "/simulation-offset", { method: "PUT", body }),
  deleteSimulation: railId => request(rail(railId) + "/simulation", { method: "DELETE" }),
  status: (railId, signal) => request(rail(railId) + "/status", { signal }),
  liveLimits: (railId, open, enabled, signal) => {
    const query = new URLSearchParams();
    if (open != null) query.set("open", open);
    if (enabled != null) query.set("enabled", enabled);
    return request(rail(railId) + "/limits/live?" + query, { signal });
  },
  freePoints: async (areaId, railId, controllerId, signal) => {
    const prefix = "rail-point-" + railId + "-";
    const entries = await list("/settings", { signal, params: { farmingAreaId: areaId, category: "rail-points" } });
    return entries.filter(entry => entry.key.startsWith(prefix)).flatMap(entry => {
      try {
        const point = JSON.parse(entry.value);
        return point?.controllerId === controllerId && typeof point.name === "string"
          && Number.isFinite(point.x) && Number.isFinite(point.z) ? [{ ...point, key: entry.key }] : [];
      } catch {
        return [];
      }
    });
  },
  saveFreePoint: (areaId, railId, point) => request("/settings/rail-point-" + id(railId) + "-" + crypto.randomUUID(), {
    method: "PUT", body: { farmingAreaId: areaId, category: "rail-points", value: JSON.stringify(point) },
  }),
  deleteFreePoint: (areaId, key) => request("/settings/" + id(key), {
    method: "DELETE", params: { farmingAreaId: areaId },
  }),
  slots: (railId, signal) => list(rail(railId) + "/slots", { signal }),
  // 2026-11-30 23:04 (+07): hình camera đang thấy; null khi chưa có hình mới.
  preview: (railId, signal) => request(rail(railId) + "/preview", { signal }),
  previewAi: (railId, signal) => request(rail(railId) + "/preview-scan/ai", {
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  }),
  comparePreviews: (railId, body, signal) => request(rail(railId) + "/preview-scan/compare", {
    method: "POST", body, signal: AbortSignal.any([signal, AbortSignal.timeout(100000)]),
  }),
  startPreview: (railId, body) => request(rail(railId) + "/preview-scan", {
    method: "POST", body, signal: AbortSignal.timeout(30000),
  }),
  readPreview: (railId, runId, signal) => request(rail(railId) + "/preview-scan/" + id(runId), {
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  }),
  endPreview: (railId, runId) => request(rail(railId) + "/preview-scan/" + id(runId), {
    method: "DELETE", signal: AbortSignal.timeout(10000),
  }),
  // Quản trị hệ thống: thêm, nối thiết bị, cho dùng hoặc khóa, gỡ
  platformList: signal => list("/rails/platform", { signal }),
  setEnabled: (railId, enabled) => request(rail(railId) + "/enabled", { method: "PUT", body: { enabled } }),
  register: body => request("/rails", { method: "POST", body }),
  update: (railId, body) => request(rail(railId), { method: "PUT", body }),
  movePlatformArea: (railId, body) => request(rail(railId) + "/platform-area", { method: "PUT", body }),
  detachController: (railId, expectedControllerId) => request(rail(railId) + "/detach-controller", { method: "POST", body: { expectedControllerId } }),

  // Dữ liệu cho biểu mẫu của Quản trị hệ thống
  systemAreas: signal => list("/system/device-monitoring/areas", { signal }),
  devices: signal => list("/devices", { signal }),
  kiosks: (areaId, signal) => list("/kiosks", { params: { farmingAreaId: areaId }, signal }),

  // 2026-12-01 10:42 (+07): quản trị viên trại chọn khu mà khung chạy.
  setArea: (railId, farmingAreaId) =>
    request(rail(railId) + "/area", { method: "PUT", body: { farmingAreaId }, context: "area" }),

  // Quản trị viên trại chọn dãy mà khung chạy dọc
  rows: (areaId, signal) => list("/rails/rows", { params: { farmingAreaId: areaId }, signal }),
  setRow: (railId, farmingRowId) => request(rail(railId) + "/row", { method: "PUT", body: { farmingRowId } }),

  // Điều khiển
  // 2026-11-30 17:11 (+07): đặt gốc tại vị trí hiện tại.
  setZero: railId => command(railId, "/set-zero"),
  home: railId => command(railId, "/home"),
  jog: async (railId, axis, distanceMm, waitMs = 120000) => {
    const accepted = await request(rail(railId) + "/jog", { method: "POST", body: { axis, distanceMm } });
    if (!accepted?.runId) throw new Error("Máy chủ chưa trả mã lượt dịch khung.");
    const deadline = Date.now() + waitMs;
    while (Date.now() < deadline) {
      const rows = await list(rail(railId) + "/runs", { params: { take: 12 } });
      const run = rows.find(item => item.id === accepted.runId);
      if (run?.phase === "done") return;
      const why = motionFailReason(run);
      if (why) throw new Error(why);
      if (run?.finishedAt) throw new Error("Lượt dịch khung đã kết thúc trước khi hoàn tất.");
      await pause(500);
    }
    throw new Error("Chưa nhận được kết quả của lượt dịch khung.");
  },
  cancel: railId => request(rail(railId) + "/cancel", { method: "POST", context: "cancel" }),
  // 2026-12-01 10:38 (+07): đưa camera thẳng tới điểm X, Z.
  moveTo: async (railId, xMm, zMm) => {
    await request(rail(railId) + "/move", { method: "POST", body: { xMm, zMm }, context: "move" });
    await awaitMotion(railId, pointMoveWaitMs, "goto");
  },
  moveToBox: async (railId, boxId) => {
    await request(rail(railId) + "/stops/" + id(boxId) + "/move", { method: "POST", context: "move" });
    await awaitMotion(railId, pointMoveWaitMs, "goto");
  },
  resume: railId => request(rail(railId) + "/resume", { method: "POST" }),
  // 2026-12-01 19:12 (+07): chạy lịch ngay; dừng lượt đang chạy và tạm dừng lịch.
  runScheduleNow: railId => request(rail(railId) + "/schedule/run-now", { method: "POST" }),
  stopSchedule: railId => request(rail(railId) + "/schedule/stop", { method: "POST" }),

  // Lịch chụp
  schedules: (railId, signal) => list(rail(railId) + "/schedules", { signal }),
  addSchedule: (railId, body) => request(rail(railId) + "/schedules", { method: "POST", body }),
  updateSchedule: (railId, scheduleId, body) =>
    request(rail(railId) + "/schedules/" + id(scheduleId), { method: "PUT", body }),
  deleteSchedule: (railId, scheduleId) =>
    request(rail(railId) + "/schedules/" + id(scheduleId), { method: "DELETE" }),

  // Hiệu chuẩn và cài đặt chụp
  // 2026-12-01 22:06 (+07): ghi 4 góc xuống controller.
  saveCorners: (railId, corners) => request(rail(railId) + "/corners", { method: "PUT", body: { corners } }),
  setLimits: (railId, maxX, maxZ) => request(rail(railId) + "/calibration", { method: "PUT", body: { maxX, maxZ } }),
  calibrateGrid: (railId, body) => request(rail(railId) + "/calibration/grid", { method: "PUT", body }),
  saveStop: (railId, boxId, x, z) =>
    request(rail(railId) + "/stops/" + id(boxId), { method: "PUT", body: { x, z }, context: "stop" }),
  clearStop: (railId, boxId) =>
    request(rail(railId) + "/stops/" + id(boxId), { method: "DELETE", context: "stop" }),
  interpolate: railId => request(rail(railId) + "/stops/interpolate", { method: "POST", context: "interpolate" }),
  saveCaptureSettings: (railId, body) => request(rail(railId) + "/capture-settings", { method: "PUT", body }),
  // 2026-11-30 22:58 (+07): bật (true) hoặc tắt (false) chế độ chỉnh tay.
  setManualMode: (railId, enabled) => request(rail(railId) + "/manual-mode", { method: "POST", body: { enabled } }),
  setLimitSwitches: (railId, action) => request(rail(railId) + "/limit-switches", { method: "POST", body: { action } }),

  // Lịch sử
  runs: (railId, filter, signal) => list(rail(railId) + "/runs", { params: filter, signal }),
  // 2026-12-03 17:50 (+07): tải ảnh một lượt chụp (cần đăng nhập), trả về Blob ảnh.
  photo: async (mediaId, signal) => {
    try {
      return await fetchAPI("/media/" + id(mediaId) + "/content", { signal, cache: "no-store" },
        { responseType: "image", maxBytes: 8 * 1024 * 1024 });
    } catch (error) {
      if (error?.name === "AbortError") throw error;
      const wrapped = new Error(error?.status === 403
        ? "Tài khoản này chưa được xem ảnh của hộp này."
        : error?.status === 404 ? "Ảnh chưa có trên kho lưu (Drive) hoặc đã bị xóa."
          : railErrorMessage(error?.message, "photo", error?.status));
      wrapped.status = error?.status;
      throw wrapped;
    }
  },

  // Xếp hộp vào ô (Quản trị viên trại)
  setLayout: (railId, tiers, columns) =>
    request(rail(railId) + "/layout", { method: "PUT", body: { tiers, columns }, context: "layout" }),
  assignSlot: (railId, boxId, tier, column) =>
    request(rail(railId) + "/slots", { method: "PUT", body: { boxId, tier, column }, context: "slot" }),
  moveSlot: (railId, boxId, tier, column) =>
    request(rail(railId) + "/slots/" + id(boxId), { method: "PUT", body: { tier, column }, context: "slot" }),
  setSlotEnabled: (railId, boxId, enabled) =>
    request(rail(railId) + "/slots/" + id(boxId) + "/enabled", { method: "PUT", body: { enabled }, context: "slot" }),
  removeSlot: (railId, boxId) =>
    request(rail(railId) + "/slots/" + id(boxId), { method: "DELETE", context: "remove" }),
};

export default railService;
