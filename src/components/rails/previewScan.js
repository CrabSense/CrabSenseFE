import { checkStop, jogWaitMs, moveBlockReason } from "./railModel.js";

export function previewRoute(slots) {
  // Start at the lower left and reverse direction on alternate tiers.
  return [...slots].sort((a, b) => a.tier - b.tier || (a.tier % 2 ? b.column - a.column : a.column - b.column));
}

export function previewIssue(rail, slot) {
  if (!slot.enabled || slot.paused) return "Tạm dừng chụp";
  if (slot.stopStatus !== "valid") return "Chưa hiệu chuẩn";
  if (checkStop(slot.stopX, slot.stopZ, rail.maxX, rail.maxZ)) return "Kiểm tra tọa độ";
  return "";
}

export function previewBlocked(rail, slots) {
  if (!rail?.farmingRowId) return "Chọn ray phần cứng đã gắn với dãy hộp.";
  const reason = moveBlockReason(rail);
  if (reason) return reason;
  if (!rail.schedulePaused) return "Vào Lịch và điều khiển để dừng lịch chụp trước khi quét xem tạm.";
  if (rail.waiting) return "Chờ xử lý xong các yêu cầu chụp trước khi quét.";
  if (!slots.length) return "Dãy này chưa có hộp.";
  const missing = slots.filter(s => previewIssue(rail, s));
  if (missing.length) return "Kiểm tra điểm dừng và bật chụp cho " + missing.map(s => s.boxCode).join(", ") + ".";
  if (new Set(slots.map(s => s.boxId)).size !== slots.length ||
      new Set(slots.map(s => [s.tier, s.column].join("/"))).size !== slots.length ||
      new Set(slots.map(s => [s.stopX, s.stopZ].join("/"))).size !== slots.length)
    return "Có hộp, ô hoặc tọa độ trùng nhau. Kiểm tra lại dãy.";
  return "";
}

export function previewKey(rail, slots) {
  return JSON.stringify([rail.id, rail.farmingRowId, rail.controllerDeviceId, rail.cameraDeviceId, rail.lastHomedAt,
    ...previewRoute(slots).map(s => [s.boxId, s.tier, s.column, s.stopX, s.stopZ])]);
}

// A resumed scan keeps its first images. A new scan references only the last
// complete round, never its history. The component commits it on the first JPEG.
export function nextPreviewRound(session, rail, slots) {
  const key = previewKey(rail, slots);
  if (session?.key !== key) return { key, slots, number: 1, photos: [], previous: [] };
  if (session.photos.length < slots.length) return session;
  return { key, slots, number: session.number + 1, photos: [], previous: session.photos };
}

// Pair by the persistent box ID, independently of display order or box labels.
export function previewPairs(session) {
  if (!session) return [];
  const before = new Map(session.previous.map(photo => [photo.slot.boxId, photo]));
  const current = new Map(session.photos.map(photo => [photo.slot.boxId, photo]));
  return previewRoute(session.slots)
    .map(slot => ({ slot, previous: before.get(slot.boxId), current: current.get(slot.boxId) }))
    .filter(item => item.previous || item.current);
}

const wait = () => new Promise(resolve => setTimeout(resolve, 850));

async function decodePhoto(src) {
  const image = new Image();
  image.src = src;
  try {
    await image.decode();
  } catch {
    throw new Error("Không đọc được ảnh từ camera. Kiểm tra kết nối và quét tiếp hộp này.");
  }
}

// Only advance after the server has verified arrival and delivered this visit's new frame.
// Let an in-flight POST return its RunId even on stop so we can cancel just that command.
export async function scanPreviews({ rail, slots, api, signal, skip = 0, onStep, onPhoto, delay = wait, decode = decodePhoto }) {
  const blocked = previewBlocked(rail, slots);
  if (blocked) throw new Error(blocked);
  let x = rail.positionX, z = rail.positionZ, pending;
  try {
    for (const slot of previewRoute(slots).slice(skip)) {
      signal.throwIfAborted();
      const { boxId, tier, column, stopX, stopZ } = slot;
      onStep(slot, "moving");
      pending = await api.startPreview(rail.id, {
        boxId, tier, column, x: stopX, z: stopZ, count: slots.length, lastHomedAt: rail.lastHomedAt,
      });
      if (!pending?.runId || pending.boxId !== boxId) throw new Error("Lệnh di chuyển không khớp với hộp.");
      let until = Date.now() + Math.max(jogWaitMs(rail.speedPercent, "x", stopX - x), jogWaitMs(rail.speedPercent, "z", stopZ - z));
      let waiting = false;
      for (;;) {
        signal.throwIfAborted();
        await delay();
        signal.throwIfAborted();
        if (Date.now() > until) throw new Error(waiting ? "Quá thời gian chờ ảnh mới." : "Ray chưa xác nhận đến hộp đúng hạn.");
        const frame = await api.readPreview(rail.id, pending.runId, signal);
        signal.throwIfAborted();
        if (!frame || frame.runId !== pending.runId || frame.boxId !== boxId)
          throw new Error("Phản hồi camera không khớp với lượt quét.");
        if (frame.phase === "ready") {
          if (!frame.jpegBase64 || !frame.takenAt || !Number.isFinite(Date.parse(frame.takenAt)))
            throw new Error("Camera chưa gửi ảnh hợp lệ.");
          pending = null;
          const src = "data:image/jpeg;base64," + frame.jpegBase64;
          await decode(src);
          signal.throwIfAborted();
          onPhoto({ slot, runId: frame.runId, takenAt: frame.takenAt, src });
          x = stopX;
          z = stopZ;
          break;
        }
        if (!["moving", "settling", "waiting"].includes(frame.phase)) throw new Error("Ray đã ngừng quét.");
        if (!waiting && frame.phase !== "moving") {
          waiting = true;
          until = Date.now() + (rail.settleMs || 0) + 30000;
        }
        onStep(slot, frame.phase);
      }
    }
  } catch (error) {
    if (pending?.runId) {
      try {
        await api.endPreview(rail.id, pending.runId);
      } catch {
        throw new Error("Chưa xác nhận được lệnh dừng. Kiểm tra ray và kết nối Kiosk.", { cause: "stop" });
      }
    }
    throw error;
  }
}
