// 2026-11-30 00:51 (+07): kiểm thử phần tính toán của màn khung ray.
import test from "node:test";
import assert from "node:assert/strict";
import {
  buildGrid, checkCaptureSettings, checkJog, checkLimits, checkStop, cornerCells, cornersReady,
  daysText, minuteToTime, railErrorMessage, railState, speedMm, speedText, timeToMinute, jobLabel, padMoves, zoneFromCorners,
  jogBlockReason, motorMode, crabText, slotList, aiCameraOptions,
  moveBlockReason, checkTarget, railSummary,
} from "../src/components/rails/railModel.js";

test("schedule time and weekdays", () => {
  assert.equal(minuteToTime(0), "00:00");
  assert.equal(minuteToTime(1439), "23:59");
  assert.equal(minuteToTime(1440), "");
  assert.equal(timeToMinute("06:05"), 365);
  assert.equal(timeToMinute("24:00"), null);
  assert.equal(timeToMinute(""), null);
  assert.equal(daysText("1111111"), "Hằng ngày");
  assert.equal(daysText("1000001"), "T2, CN");
  assert.equal(daysText("0000000"), "Không ngày nào");
});

test("limits, stops, jog and capture settings follow the server rules", () => {
  assert.notEqual(checkLimits(20, 600), "");
  assert.equal(checkLimits(20.1, 600), "");
  assert.equal(checkStop(10, 590, 800, 600), "");
  assert.notEqual(checkStop(9.9, 100, 800, 600), "");
  assert.notEqual(checkStop("", 100, 800, 600), "");
  assert.notEqual(checkStop(100, 100, 0, 0), "");
  assert.notEqual(checkJog(0), "");
  assert.notEqual(checkJog(2001), "");
  assert.equal(checkJog(-2000), "");
  const settings = { speedPercent: 100, settleMs: "0", retries: "2" };
  assert.equal(checkCaptureSettings(settings), "");
  assert.notEqual(checkCaptureSettings({ ...settings, retries: "3" }), "");
  assert.notEqual(checkCaptureSettings({ ...settings, speedPercent: 101 }), "");
  assert.notEqual(checkCaptureSettings({ ...settings, speedPercent: 0 }), "");
  assert.notEqual(checkCaptureSettings({ ...settings, speedPercent: 1.5 }), "");
  assert.notEqual(checkCaptureSettings({ ...settings, settleMs: "" }), "");
});

test("grid and corner cells", () => {
  const slot = (tier, column, stopStatus = "valid") => ({ tier, column, stopStatus });
  const grid = buildGrid(2, 3, [slot(1, 2)]);
  assert.equal(grid.length, 2);
  assert.equal(grid[1][2].slot.tier, 1);
  assert.equal(grid[0][0].slot, null);
  assert.deepEqual([...cornerCells(3, 2).keys()], ["0:0", "0:1", "2:0"]);
  assert.deepEqual([...cornerCells(1, 1).keys()], ["0:0"]);
  assert.equal(cornersReady(2, 3, [slot(0, 0), slot(0, 2), slot(1, 0)]), true);
  assert.equal(cornersReady(2, 3, [slot(0, 0), slot(0, 2), slot(1, 0, "needs_check")]), false);
});

test("rail state puts faults before connection and work", () => {
  const rail = { error: false, online: true, homed: true, currentKind: null };
  assert.equal(railState(rail).key, "ready");
  assert.equal(railState({ ...rail, homed: false }).key, "unhomed");
  assert.equal(railState({ ...rail, currentKind: "home", homed: false }).key, "busy");
  assert.equal(railState({ ...rail, online: false }).key, "offline");
  assert.equal(railState({ ...rail, online: false, error: true }).key, "error");
});

test("server codes become Vietnamese messages", () => {
  assert.match(railErrorMessage("BR-78", "cancel"), /Không có việc nào.*\(BR-78\)/);
  assert.match(railErrorMessage("BR-78"), /đang bận/);
  assert.equal(railErrorMessage("Mã khung ray đã có."), "Mã khung ray đã có.");
  assert.match(railErrorMessage("Forbidden", undefined, 403), /không có quyền/);
  assert.match(railErrorMessage("Failed to fetch"), /Không kết nối được/);
});

// 2026-11-30 17:11 (+07): nút mũi tên và vùng an toàn 4 góc.
test("arrow buttons follow the corner where the origin is", () => {
  assert.deepEqual(padMoves("bl", 10).up, { axis: "z", distance: -10 });
  assert.deepEqual(padMoves("bl", 10).left, { axis: "x", distance: 10 });
  assert.deepEqual(padMoves("tl", 5).up, { axis: "z", distance: 5 });
  assert.deepEqual(padMoves("tl", 5).down, { axis: "z", distance: -5 });
  assert.deepEqual(padMoves("br", 50).right, { axis: "x", distance: 50 });
  assert.deepEqual(padMoves("tr", 1).left, { axis: "x", distance: -1 });
  assert.equal(jobLabel("setzero"), "Đặt gốc");
});

// 2026-11-30 22:58 (+07): tốc độ theo phần trăm và chế độ chỉnh tay.
test("speed percent shows the real travel speed of both axes", () => {
  assert.deepEqual(speedMm(100), { x: 200, z: 40 });
  assert.deepEqual(speedMm(1), { x: 2, z: 0.4 });
  assert.match(speedText(50), /100 mm\/s, trục đứng khoảng 20 mm\/s/);
});

test("hand mode blocks the move buttons and is shown", () => {
  const rail = { error: false, online: true, homed: false, currentKind: null, motorsReleased: true };
  assert.equal(railState(rail).key, "manual");
  assert.match(jogBlockReason(rail), /chỉnh tay/);
  assert.equal(motorMode(rail).key, "released");
  assert.equal(motorMode({ ...rail, motorsReleased: false }).key, "held");
  assert.equal(motorMode({ ...rail, motorsReleased: false, online: false }).key, "unknown");
  assert.equal(jobLabel("release"), "Nhả động cơ");
  assert.equal(jobLabel("hold"), "Khóa động cơ");
});

// 2026-11-30 23:04 (+07): cua trong hộp và thứ tự chụp.
test("box list follows the capture order and names the crab", () => {
  const slot = (boxId, tier, column, extra = {}) =>
    ({ boxId, tier, column, enabled: true, paused: false, stopStatus: "valid", crabCodes: [], ...extra });
  const rows = slotList([
    slot("d", 1, 0), slot("c", 0, 2), slot("b", 0, 1, { enabled: false }), slot("a", 0, 0),
    slot("e", 1, 1, { stopStatus: "needs_check" }), slot("f", 1, 2, { paused: true }),
  ]);
  assert.deepEqual(rows.map(row => row.slot.boxId + row.order), ["a1", "b0", "c2", "d3", "e0", "f0"]);
  assert.equal(crabText(slot("a", 0, 0)), "Chưa có cua");
  assert.equal(crabText({ crabCodes: ["CRAB-0001"] }), "CRAB-0001");
  assert.equal(crabText({ crabCodes: ["CRAB-0001", "CRAB-0002"] }), "2 con: CRAB-0001, CRAB-0002");
  assert.equal(crabText({}), "—");
});

test("safe zone is the rectangle that stays inside every saved corner", () => {
  const endX = { x: 800, z: 3 };
  const diagonal = { x: 795.456, z: 600 };
  assert.equal(zoneFromCorners({ endX, diagonal }), null);
  assert.deepEqual(zoneFromCorners({ endX, diagonal, endZ: { x: 2, z: 590.5 } }), { x: 795.45, z: 590.5 });
});

// 2026-11-30 23:52 (+07): danh sách gắn cho AI có cả bộ điều khiển của khung chưa khai camera riêng.
test("AI camera options include rail controllers without their own camera", () => {
  const cameras = [{ id: "c1", deviceCode: "CAM-1" }, { id: "c2", deviceCode: "CAM-2" }];
  const rails = [
    { code: "RAY-A", controllerDeviceId: "e1", controllerCode: "ESP-1", cameraDeviceId: null },
    { code: "RAY-B", controllerDeviceId: "e2", controllerCode: "ESP-2", cameraDeviceId: "c1" },
    { code: "RAY-C", controllerDeviceId: "e3", controllerCode: "ESP-3", cameraDeviceId: null },
  ];
  const options = aiCameraOptions(cameras, rails, [{ deviceId: "c2" }, { deviceId: "e3" }]);
  assert.deepEqual(options.map(item => item.id), ["c1", "e1"]);
  assert.equal(options[1].name, "Khung ray RAY-A");
});

// 2026-12-01 10:38 (+07): đưa camera tới điểm.
test("moving to a point needs the origin and saved limits", () => {
  const rail = { homed: true, error: false, currentKind: null, motorsReleased: false };
  assert.equal(moveBlockReason(rail), "");
  assert.match(moveBlockReason({ ...rail, homed: false }), /Đặt gốc/);
  assert.match(moveBlockReason({ ...rail, currentKind: "goto" }), /đang chạy/);
  assert.match(checkTarget(20, 20, 0, 0), /Lưu giới hạn/);
  assert.equal(checkTarget(20, 20, 800, 600), "");
  assert.notEqual(checkTarget("", 20, 800, 600), "");
  assert.notEqual(checkTarget(795, 20, 800, 600), "");
  assert.equal(jobLabel("goto"), "Đưa camera tới điểm");
});

// 2026-12-01 10:42 (+07): tóm tắt cấu trúc giá.
test("rail summary counts placed, switched off and scheduled boxes", () => {
  const slot = (column, extra) => ({ boxId: "b" + column, tier: 0, column, enabled: true, paused: false, stopStatus: "valid", ...extra });
  const slots = [slot(0), slot(1, { enabled: false }), slot(2, { stopStatus: "missing" }), slot(3, { paused: true })];
  assert.deepEqual(railSummary(2, 4, slots), { cells: 8, placed: 4, withStop: 3, off: 1, scheduled: 1 });
  assert.match(railErrorMessage("BR-78", "area"), /chuyển khu/);
});
