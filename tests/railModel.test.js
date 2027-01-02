// 2026-11-30 00:51 (+07): kiểm thử phần tính toán của màn khung ray.
import test from "node:test";
import assert from "node:assert/strict";
import {
  buildGrid, gridLayout, slotCellName, checkCaptureSettings, checkJog, checkLimits, checkStop, cornerCells, cornersReady,
  daysText, minuteToTime, railErrorMessage, railState, speedMm, speedText, timeToMinute, jobLabel, padMoves, machineJog, viewMm, viewPose, zoneFromCorners, zoneFromPoints, planeExtent, planeDot,
  JOG_STEP_MIN, JOG_STEP_MAX, JOG_UNHOMED_MAX, jogStepCap, motionFailReason,
  jogBlockReason, jogPastFrame, motorMode, crabText, slotList, boxLegs, boxMoveBlockReason, driveToBox, jogWaitMs, aiCameraOptions, idleBoards, railFaultHelp, railStatusNotes,
  moveBlockReason, checkTarget, railSummary, DEFAULT_ZONE_MARKS, defaultStop, jobSteps, runOutcome, runNowBlockReason, decodeCorners, encodeCorners, jogDirectionBlocked,
} from "../src/components/rails/railModel.js";

test("manual jog blocks only directions whose switches are open", () => {
  const directions = ["left", "right", "down", "up"];
  for (let mask = 0; mask < 16; mask++) {
    const rail = { online: true, limitsEnabled: true, limitOpen: mask };
    assert.equal(jogBlockReason(rail, true), "");
    assert.deepEqual(directions.filter(direction => jogDirectionBlocked(rail, direction)),
      directions.filter((_, index) => mask & (1 << index)));
  }
});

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
  assert.equal(checkStop(0, 0, 800, 600), "");
  assert.equal(checkStop(800, 600, 800, 600), "");
  assert.equal(checkStop(10, 590, 800, 600), "");
  assert.notEqual(checkStop(-1, 100, 800, 600), "");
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

test("pairing a rack keeps the same 15 cells while the first stops are being measured", () => {
  const slots = Array.from({ length: 15 }, (_, i) => ({
    tier: Math.floor(i / 5), column: i % 5, boxId: i + 1, stopX: null, stopZ: null,
  }));
  const codes = rows => rows.map(row => row.map(cell => cell.slot.boxId));
  const expected = [[11, 12, 13, 14, 15], [6, 7, 8, 9, 10], [1, 2, 3, 4, 5]];
  for (const measured of [0, 1, 5, 15]) {
    const sample = slots.map((slot, i) => i < measured
      ? { ...slot, stopX: 100 + slot.column * 350, stopZ: 100 + slot.tier * 250 } : slot);
    const { rows, bottomUp } = gridLayout(3, 5, sample, true);
    assert.deepEqual(codes(rows), expected);
    assert.equal(rows[2][0].key, "0:0");
    assert.equal(bottomUp, true);
    assert.equal(rows[2][0].name, "Tầng 1 · Cột 1");
    assert.equal(slotCellName(3, 5, sample, sample[14], true), "Tầng 3 · Cột 5");
  }
  assert.equal(gridLayout(3, 5, slots).rows[0][0].key, "0:0");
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

// 2026-12-01 19:25 (+07): lưới xếp hộp đúng chỗ như sơ đồ, ô đã lưu giữ nguyên.
test("grid follows the taught stops like the map", () => {
  const box = (n, tier, column, stopX, stopZ) => ({ boxCode: n, tier, column, stopX, stopZ });
  const rack = [box(1, 0, 0, 130, 150), box(2, 0, 1, 130, 300), box(3, 1, 0, 130, 450),
    box(4, 1, 1, 430, 450), box(5, 2, 0, 430, 300), box(6, 2, 1, 430, 150)];
  const codes = grid => grid.map(row => row.map(cell => cell.slot?.boxCode ?? 0));
  const grid = buildGrid(3, 2, rack);
  assert.deepEqual(codes(grid), [[3, 4], [2, 5], [1, 6]]);
  assert.equal(grid[0][0].key, "1:0");
  assert.equal(slotCellName(3, 2, rack, rack[0]), "Tầng 3 · Cột 1");
  assert.deepEqual(slotList(rack).map(item => item.slot.boxCode), [1, 2, 3, 4, 5, 6]);
  // lệch vài milimét vẫn cùng hàng, cùng cột
  assert.deepEqual(codes(buildGrid(3, 2, rack.map((b, i) => ({ ...b, stopX: b.stopX + i, stopZ: b.stopZ - i })))),
    [[3, 4], [2, 5], [1, 6]]);
  // hộp chưa có điểm dừng lấp vào chỗ còn trống
  assert.deepEqual(codes(buildGrid(3, 2, [...rack.slice(0, 5), box(6, 2, 1, null, null)])), [[3, 4], [2, 5], [1, 6]]);
  // chưa đủ hàng cột hoặc trùng điểm thì giữ ô đã lưu
  assert.deepEqual(codes(buildGrid(3, 2, rack.slice(0, 2))), [[1, 2], [0, 0], [0, 0]]);
  assert.deepEqual(codes(buildGrid(3, 2, [...rack.slice(0, 5), box(6, 2, 1, 430, 300)])), [[1, 2], [3, 4], [5, 6]]);
});

test("rail state puts faults before connection and work", () => {
  const rail = { error: false, online: true, homed: true, currentKind: null };
  assert.equal(railState(rail).key, "ready");
  assert.equal(railState({ ...rail, homed: false }).key, "unhomed");
  assert.equal(railState({ ...rail, currentKind: "home", homed: false }).key, "busy");
  assert.equal(railState({ ...rail, online: false }).key, "offline");
  assert.equal(railState({ ...rail, online: false, error: true }).key, "error");
  assert.equal(railFaultHelp(rail), null);
  assert.match(railFaultHelp({ error: true, homed: false }).why, /dừng khẩn/);
  assert.equal(railFaultHelp({ error: true, errorReason: "Kẹt", homed: false }).why, "Kẹt");
  assert.match(railFaultHelp({ error: true, homed: false }).fix, /bảo vệ bốn công tắc/);
  const ready = { error: false, online: true, homed: true, enabled: true, kioskId: "k", schedulePaused: false, gap: false, motorsReleased: false };
  assert.deepEqual(railStatusNotes(ready).map(n => n.key), []);
  assert.deepEqual(
    railStatusNotes({ ...ready, online: false, kioskId: null, schedulePaused: true, gap: true }).map(n => n.key),
    ["offline", "kiosk", "paused", "gap"],
  );
});

test("server codes become Vietnamese messages", () => {
  assert.match(railErrorMessage("BR-78", "cancel"), /Không có việc nào.*\(BR-78\)/);
  assert.match(railErrorMessage("BR-78", "stop"), /chưa xóa điểm được/);
  assert.match(railErrorMessage("BR-78"), /đang bận/);
  assert.equal(railErrorMessage("Mã khung ray đã có."), "Mã khung ray đã có.");
  assert.match(railErrorMessage("Forbidden", undefined, 403), /không có quyền/);
  assert.match(railErrorMessage("Failed to fetch"), /Không kết nối được/);
  assert.match(railErrorMessage("BR-75", "layout"), /từ 1 trở lên/);
});

test("arrow buttons follow the pad: up Z+, down Z−, left X−, right X+", () => {
  assert.deepEqual(padMoves(10).up, { axis: "z", distance: 10 });
  assert.deepEqual(padMoves(10).down, { axis: "z", distance: -10 });
  assert.deepEqual(padMoves(10).left, { axis: "x", distance: -10 });
  assert.deepEqual(padMoves(10).right, { axis: "x", distance: 10 });
  assert.equal(machineJog(10), -10);
  assert.equal(viewMm(-618), 618);
  assert.deepEqual(viewPose({ positionX: 0, positionZ: -618 }), { x: 0, z: 618 });
  assert.deepEqual(padMoves(JOG_STEP_MAX).right, { axis: "x", distance: JOG_STEP_MAX });
  assert.equal(JOG_STEP_MIN, 1);
  assert.equal(JOG_STEP_MAX, 1000);
  assert.equal(JOG_UNHOMED_MAX, 100);
  assert.equal(jogStepCap(false), 1000);
  assert.equal(jogStepCap(true), 1000);
  assert.equal(jobLabel("setzero"), "Đặt gốc");
  assert.equal(jogPastFrame({ homed: false, maxX: 820, maxZ: 800, positionX: 0 }, "x", 250), "");
  assert.equal(jogPastFrame({ homed: true, maxX: 0, maxZ: 0, positionX: 0 }, "x", 250), "");
  assert.equal(jogPastFrame({ homed: true, maxX: 820, maxZ: 800, positionX: 0, positionZ: 0 }, "x", 250), "");
  assert.match(jogPastFrame({ homed: true, maxX: 820, maxZ: 800, positionX: 0, positionZ: 0 }, "z", -10), /gốc/);
  assert.match(jogPastFrame({ homed: true, maxX: 820, maxZ: 800, positionX: 700, positionZ: 0 }, "x", 250), /820/);
  assert.equal(motionFailReason({ phase: "done" }), "");
  assert.equal(motionFailReason({ phase: "failed", reason: "Điểm đến nằm ngoài giới hạn mà mạch cho phép." }),
    "Điểm đến nằm ngoài giới hạn mà mạch cho phép.");
});

// 2026-11-30 22:58 (+07): tốc độ theo phần trăm và chế độ chỉnh tay.
test("speed percent shows the real travel speed of both axes", () => {
  assert.deepEqual(speedMm(100), { x: 100, z: 20 });
  assert.deepEqual(speedMm(1), { x: 1, z: 0.2 });
  assert.match(speedText(50), /50 mm\/s, trục đứng khoảng 10 mm\/s/);
});

test("hand mode blocks the move buttons and is shown", () => {
  const rail = { error: false, online: true, homed: false, currentKind: null, motorsReleased: true, limitsEnabled: true, limitOpen: 0 };
  assert.equal(railState(rail).key, "manual");
  assert.match(jogBlockReason(rail), /chỉnh tay/);
  assert.equal(motorMode(rail).key, "released");
  assert.equal(motorMode({ ...rail, motorsReleased: false }).label, "Động cơ đang giữ lực");
  assert.equal(motorMode({ ...rail, motorsReleased: true }).label, "Đang chỉnh tay · động cơ đã nhả");
  assert.equal(motorMode({ ...rail, motorsReleased: false, online: false }).key, "unknown");
  assert.equal(jobLabel("release"), "Nhả động cơ");
  assert.equal(jobLabel("hold"), "Khóa động cơ");
});

test("manual rail controls remain available when NC protection is explicitly off", () => {
  const rail = { error: false, online: true, homed: false, currentKind: null, motorsReleased: false, limitsEnabled: false, limitOpen: 2 };
  assert.equal(jogBlockReason(rail), "");
  assert.equal(jogBlockReason({ ...rail, limitsEnabled: null }), "Chưa nhận trạng thái bảo vệ NC từ ESP.");
  assert.match(jogBlockReason({ ...rail, limitsEnabled: true, limitOpen: 2 }), /biên phải đang báo hở/);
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

test("rack teach defaults match the measured 3 by 2 frame", () => {
  assert.deepEqual(DEFAULT_ZONE_MARKS, {
    1: { x: 0, z: 0 }, 2: { x: 0, z: 450 }, 3: { x: 630, z: 450 }, 4: { x: 630, z: 0 },
  });
  assert.deepEqual(zoneFromPoints(DEFAULT_ZONE_MARKS), { x: 630, z: 450 });
  // 2026-12-01 18:40 (+07): gọi bằng số tầng, cột từ 0 như màn Hiệu chỉnh đang gọi.
  assert.deepEqual(defaultStop(0, 0), { x: 130, z: 150 });
  assert.deepEqual(defaultStop(0, 1), { x: 130, z: 300 });
  assert.deepEqual(defaultStop(1, 0), { x: 130, z: 450 });
  assert.deepEqual(defaultStop(1, 1), { x: 430, z: 450 });
  assert.deepEqual(defaultStop(2, 0), { x: 430, z: 300 });
  assert.deepEqual(defaultStop(2, 1), { x: 430, z: 150 });
  assert.equal(defaultStop(3, 0), null);
  assert.equal(defaultStop(0, 2), null);
});

test("safe zone is the rectangle that stays inside every saved corner", () => {
  const endX = { x: 800, z: 3 };
  const diagonal = { x: 795.456, z: 600 };
  assert.equal(zoneFromCorners({ endX, diagonal }), null);
  assert.deepEqual(zoneFromCorners({ endX, diagonal, endZ: { x: 2, z: 590.5 } }), { x: 795.45, z: 590.5 });
  assert.equal(zoneFromPoints({ 1: { x: 0, z: 0 }, 2: { x: 820, z: 0 }, 3: { x: 820, z: 800 } }), null);
  assert.deepEqual(zoneFromPoints({
    1: { x: 0, z: 0 }, 2: { x: 820, z: 2 }, 3: { x: 810, z: 800 }, 4: { x: 3, z: 790 },
  }), { x: 820, z: 800 });
  assert.deepEqual(planeExtent({ maxX: 820, maxZ: 800, positionX: 10, positionZ: 20 }, {}, []), { minX: 0, minZ: 0, x: 820, z: 800 });
  assert.deepEqual(planeExtent({ maxX: 600, maxZ: 600, positionX: 466, positionZ: 466 }, {}, [{ stopX: 67, stopZ: 258 }]),
    { minX: 0, minZ: 0, x: 600, z: 600 });
  assert.equal(planeExtent({ maxX: 0, maxZ: 0, positionX: 50 }, {}, []).x, 100);
  assert.equal(planeExtent({ maxX: 800, maxZ: 600 }, { 2: { x: 0, z: -444 } }, []).minZ, -444);
  const box = { left: 0, top: 0, width: 200, height: 100 };
  assert.deepEqual(planeDot(0, 0, { x: 200, z: 100 }, box), { x: 0, y: 100 });
  assert.deepEqual(planeDot(200, 100, { x: 200, z: 100 }, box), { x: 200, y: 0 });
  const wide = { minX: 0, minZ: -444, x: 800, z: 600 };
  assert.ok(planeDot(0, -444, wide, box).y > planeDot(0, 0, wide, box).y);
});

test("idle boards are unused, online, and in the area", () => {
  const devices = [
    { id: "free", deviceCode: "RailCam-1", deviceType: "esp32", status: "Online", farmingAreaId: "A" },
    { id: "busy", deviceCode: "RailCam-2", deviceType: "esp32", status: "Online", farmingAreaId: "A" },
    { id: "off", deviceCode: "RailCam-3", deviceType: "esp32", status: "Offline", farmingAreaId: "A" },
    { id: "cam", deviceCode: "CAM-1", deviceType: "camera", status: "Online", farmingAreaId: "A" },
    { id: "other", deviceCode: "RailCam-4", deviceType: "esp32", status: "Online", farmingAreaId: "B" },
    { id: "open", deviceCode: "RailCam-5", deviceType: "esp32", status: "connected", farmingAreaId: null },
  ];
  const rails = [{ controllerDeviceId: "busy" }];
  assert.deepEqual(idleBoards(devices, rails, { areaId: "A" }).map(item => item.id), ["free", "open"]);
  assert.deepEqual(idleBoards(devices, rails, { areaId: "A", currentDeviceId: "off" }).map(item => item.id), ["free", "off", "open"]);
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
  const rail = { homed: true, error: false, currentKind: null, motorsReleased: false, limitsEnabled: true, limitOpen: 0 };
  assert.equal(moveBlockReason(rail), "");
  assert.match(moveBlockReason({ ...rail, homed: false }), /tìm gốc/);
  assert.match(moveBlockReason({ ...rail, currentKind: "goto" }), /đang chạy/);
  assert.match(checkTarget(20, 20, 0, 0), /Lưu giới hạn/);
  assert.equal(checkTarget(20, 20, 800, 600), "");
  assert.notEqual(checkTarget("", 20, 800, 600), "");
  assert.notEqual(checkTarget(801, 20, 800, 600), "");
  assert.equal(jobLabel("goto"), "Đưa camera tới điểm");
});

// 2026-12-01 10:42 (+07): tóm tắt cấu trúc giá.
test("rail summary counts placed, switched off and scheduled boxes", () => {
  const slot = (column, extra) => ({ boxId: "b" + column, tier: 0, column, enabled: true, paused: false, stopStatus: "valid", ...extra });
  const slots = [slot(0), slot(1, { enabled: false }), slot(2, { stopStatus: "missing" }), slot(3, { paused: true })];
  assert.deepEqual(railSummary(2, 4, slots), { cells: 8, placed: 4, withStop: 3, off: 1, scheduled: 1 });
  assert.match(railErrorMessage("BR-78", "area"), /chuyển khu/);
});

// 2026-12-01 18:19 (+07): đưa camera tới hộp bằng lệnh nhích.
const atOrigin = { online: true, homed: true, positionX: 0, positionZ: 0, maxX: 630, maxZ: 450, limitsEnabled: true, limitOpen: 0 };
const boxAt = (stopX, stopZ) => ({ boxId: "b", stopX, stopZ });

/** Mạch giả: vị trí máy đếm ngược, nhận đúng quãng được gửi. */
function fakeRail(start, tweak = () => {}) {
  const rail = { ...start };
  const sent = [];
  return {
    sent,
    rail,
    readStatus: async () => ({ ...rail }),
    jog: async (axis, distance) => {
      sent.push([axis, distance]);
      rail[axis === "x" ? "positionX" : "positionZ"] += distance;
      tweak(rail, sent.length);
    },
  };
}

test("đoạn đi tới hộp tính theo tọa độ màn hình, ngang trước dọc sau", () => {
  assert.deepEqual(boxLegs(atOrigin, boxAt(130, 150)), [{ axis: "x", distance: 130 }, { axis: "z", distance: 150 }]);
  assert.deepEqual(boxLegs({ ...atOrigin, positionX: -430, positionZ: -150 }, boxAt(130, 150)), [{ axis: "x", distance: -300 }]);
  assert.deepEqual(boxLegs({ ...atOrigin, positionX: -130.2, positionZ: -150 }, boxAt(130, 150)), []);
  assert.deepEqual(boxLegs({ ...atOrigin, maxX: 2500 }, boxAt(1500, 0)), [{ axis: "x", distance: 1000 }]);
  assert.equal(boxLegs({ ...atOrigin, positionX: null }, boxAt(1, 1)), null);
  assert.equal(boxLegs(atOrigin, boxAt(null, null)), null);
});

test("chặn đưa camera tới hộp khi chưa an toàn", () => {
  assert.equal(boxMoveBlockReason(atOrigin, boxAt(130, 150)), "");
  assert.match(boxMoveBlockReason(atOrigin, boxAt(null, null)), /chưa có điểm/);
  assert.match(boxMoveBlockReason({ ...atOrigin, online: false }, boxAt(1, 1)), /mất kết nối/);
  assert.match(boxMoveBlockReason({ ...atOrigin, enabled: false }, boxAt(1, 1)), /tạm khóa/);
  assert.match(boxMoveBlockReason({ ...atOrigin, homed: false }, boxAt(1, 1)), /tìm gốc/);
  assert.match(boxMoveBlockReason({ ...atOrigin, currentKind: "capture" }, boxAt(1, 1)), /đang chạy/);
  assert.match(boxMoveBlockReason({ ...atOrigin, motorsReleased: true }, boxAt(1, 1)), /chỉnh tay/);
  assert.match(boxMoveBlockReason(atOrigin, boxAt(700, 100)), /Vượt khổ khung/);
});

test("lệnh gửi cho mạch đổi dấu như nút mũi tên và dừng khi tới hộp", async () => {
  const fake = fakeRail(atOrigin);
  await driveToBox({ slot: boxAt(130, 150), readStatus: fake.readStatus, jog: fake.jog, stopped: () => false });
  assert.deepEqual(fake.sent, [["x", -130], ["z", -150]]);
  assert.deepEqual([fake.rail.positionX, fake.rail.positionZ], [-130, -150]);
});

test("bấm Dừng giữa chừng thì không gửi đoạn tiếp theo", async () => {
  let stop = false;
  const fake = fakeRail(atOrigin, () => { stop = true; });
  await assert.rejects(driveToBox({ slot: boxAt(130, 150), readStatus: fake.readStatus, jog: fake.jog, stopped: () => stop }), /Đã dừng/);
  assert.equal(fake.sent.length, 1);
});

test("camera không đi hết đoạn thì ngưng, không đi tiếp", async () => {
  // Lệnh bị hủy từ nơi khác: mới đi được 40 mm.
  const fake = fakeRail(atOrigin, rail => { rail.positionX = -40; });
  await assert.rejects(driveToBox({ slot: boxAt(130, 150), readStatus: fake.readStatus, jog: fake.jog, stopped: () => false }), /chưa đi hết đoạn trục X/);
  assert.equal(fake.sent.length, 1);
});

// 2026-12-01 18:26 (+07): thời gian web chờ một lệnh nhích.
test("quãng dài ở tốc độ thấp được chờ lâu hơn 2 phút", () => {
  assert.equal(jogWaitMs(100, "x", 630), 120000);
  assert.equal(jogWaitMs(20, "z", 450), 228750);
  assert.equal(jogWaitMs(10, "z", -450), 397500);
  assert.equal(jogWaitMs(undefined, "z", 450), 228750);
});

// 2026-12-01 19:12 (+07): điều kiện bấm "Chạy lịch ngay".
test("run now needs an idle homed rail, an active schedule and a box with a stop", () => {
  const rail = { online: true, homed: true, schedulePaused: false, limitsEnabled: true, limitOpen: 0 };
  const slots = [{ enabled: true, paused: false, stopStatus: "valid" }];
  assert.equal(runNowBlockReason(rail, slots), "");
  assert.match(runNowBlockReason({ ...rail, schedulePaused: true }, slots), /Cho lịch chạy lại/);
  assert.match(runNowBlockReason({ ...rail, online: false }, slots), /mất kết nối/);
  assert.match(runNowBlockReason({ ...rail, homed: false }, slots), /tìm gốc/);
  assert.match(runNowBlockReason({ ...rail, currentKind: "scheduled" }, slots), /đang chạy/);
  assert.match(runNowBlockReason(rail, [{ enabled: false, stopStatus: "valid" }]), /Chưa có hộp/);
  assert.match(runNowBlockReason(null, slots), /trạng thái/);
});

test("chạy lịch từ gốc khi hộp có cua đầu tiên đi ra khỏi biên đang chạm", () => {
  const rail = {
    farmingRowId: "row", online: true, homed: true, lastHomedAt: "2027-01-02T07:00:00Z",
    positionX: 0, positionZ: 0, maxX: 800, maxZ: 800, limitsEnabled: true, limitOpen: 1,
  };
  const slots = [
    { tier: 1, column: 0, enabled: true, stopStatus: "valid", stopX: 84, stopZ: 14.62, crabCodes: ["CRAB-0181"] },
    { tier: 0, column: 0, enabled: true, stopStatus: "valid", stopX: 0, stopZ: 20, crabCodes: [] },
  ];
  assert.equal(runNowBlockReason(rail, slots), "");
  assert.match(runNowBlockReason({ ...rail, limitOpen: 2 }, slots), /biên phải/);
});

// 2026-12-01 22:06 (+07): 4 góc đổi qua lại với chuỗi controller giữ.
test("corner points round-trip through the controller text", () => {
  const marks = { 1: { x: 0, z: 0 }, 3: { x: 630.456, z: -450 } };
  assert.equal(encodeCorners(marks), "0,0;;630.46,-450;");
  assert.deepEqual(decodeCorners("0,0;;630.46,-450;"), { 1: { x: 0, z: 0 }, 3: { x: 630.46, z: -450 } });
  assert.equal(encodeCorners({}), ";;;");
  assert.deepEqual(decodeCorners(";;;"), {});
  assert.deepEqual(decodeCorners(null), {});
  assert.deepEqual(decodeCorners("a,b;1;,2;"), {});
});

// 2026-12-03 15:00 (+07): xoay và lật hình camera.
import { flipView, normalizeView, rotateView, viewSwapsSides, viewTransform } from "../src/components/rails/railModel.js";
test("camera view rotates in 90 degree steps, flips and ignores bad saved values", () => {
  let view = normalizeView(null);
  assert.deepEqual(view, { rot: 0, flip: false });
  for (let i = 0; i < 4; i += 1) view = rotateView(view);
  assert.equal(view.rot, 0);
  assert.equal(rotateView({ rot: 270 }).rot, 0);
  assert.equal(rotateView({ rot: 0 }, -90).rot, 270);
  assert.equal(flipView({ rot: 90, flip: false }).flip, true);
  assert.deepEqual(normalizeView({ rot: 45, flip: "yes" }), { rot: 0, flip: false });
  assert.equal(viewTransform({ rot: 180, flip: true }), "translate(-50%, -50%) rotate(180deg) scaleX(-1)");
  assert.equal(viewSwapsSides({ rot: 90 }), true);
  assert.equal(viewSwapsSides({ rot: 180 }), false);
});

// 2026-12-03 15:15 (+07): khai báo kích thước vật lý khi đăng ký hoặc sửa khung.
import { travelBody } from "../src/components/rails/railModel.js";
test("travel size is empty, or both X and Z above the soft margin", () => {
  assert.deepEqual(travelBody("", ""), { body: {}, error: "" });
  assert.deepEqual(travelBody("630", "450"), { body: { maxX: 630, maxZ: 450 }, error: "" });
  assert.deepEqual(travelBody("630,5", " 450 ").body, { maxX: 630.5, maxZ: 450 });
  assert.match(travelBody("630", "").error, /đủ cả X và Z/);
  assert.match(travelBody("10", "450").error, /lớn hơn 20 mm/);
  assert.match(travelBody("abc", "450").error, /lớn hơn 20 mm/);
});

// 2026-12-03 17:30 (+07): tiến trình từng bước và kết quả từng lượt.
test("jobSteps theo pha của việc chụp: gửi lệnh, di chuyển, chờ chụp, lưu ảnh", () => {
  const slots = [{ boxId: "b1", boxCode: "BOX-0084" }];
  assert.equal(jobSteps({ currentKind: null }, slots), null);
  const at = phase => jobSteps({ currentKind: "scheduled", currentPhase: phase, currentBoxId: "b1" }, slots);
  assert.equal(at("moving").title, "Chụp theo lịch · BOX-0084");
  assert.deepEqual(at("moving").steps.map(s => s.state), ["active", "todo", "todo", "todo"]);
  assert.deepEqual(at("received").steps.map(s => s.state), ["done", "active", "todo", "todo"]);
  assert.match(at("received").steps[1].label, /BOX-0084/);
  assert.deepEqual(at("stopped").steps.map(s => s.state), ["done", "done", "active", "todo"]);
});

test("jobSteps việc không chụp chỉ có ba bước", () => {
  const out = jobSteps({ currentKind: "home", currentPhase: "received" }, []);
  assert.equal(out.steps.length, 3);
  assert.deepEqual(out.steps.map(s => s.state), ["done", "active", "todo"]);
});

test("runOutcome nói rõ đã lưu ảnh, thiếu ảnh, hụt và đang chạy", () => {
  const done = { kind: "scheduled", phase: "done", finishedAt: "2026-12-03T10:00:00Z", mediaAssetId: "m1" };
  assert.deepEqual(runOutcome(done), { tone: "ok", text: "Đã chụp và lưu ảnh", saved: true });
  assert.equal(runOutcome({ ...done, mediaAssetId: null }).saved, false);
  assert.equal(runOutcome({ kind: "home", phase: "done", finishedAt: "x" }).text, "Hoàn tất");
  assert.equal(runOutcome({ kind: "scheduled", phase: "gap", attempts: 3, reason: "camera lỗi", finishedAt: "x" }).text, "Hụt ảnh sau 3 lần thử");
  assert.equal(runOutcome({ kind: "scheduled", phase: "stopped" }).tone, "busy");
});
