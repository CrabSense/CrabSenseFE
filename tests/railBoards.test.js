// 2026-12-02 23:45 (+07): danh sách bộ mạch RailCam để chọn trong biểu mẫu khung ray.
import assert from "node:assert/strict";
import test from "node:test";
import { boardChoices, nextRailCode } from "../src/pages/system/rails/railBoards.js";

const rows = [
  { id: "1", deviceCode: "RailCam-8546", ipAddress: "172.16.1.245", edgeState: "Approved", lastSeenAt: null },
  { id: "2", deviceCode: "CrabSense-C115", ipAddress: "192.168.1.152", edgeState: "Approved" },
  { id: "3", deviceCode: "RailCam-AAAA", edgeState: "Pending" },
  { id: "4", deviceCode: "RailCam-BBBB", edgeState: "Revoked" },
];

test("only RailCam boards that are not revoked are offered", () => {
  assert.deepEqual(boardChoices(rows).map(item => item.code), ["RailCam-8546", "RailCam-AAAA"]);
});

test("a board used by another rail is hidden but the current board stays", () => {
  const used = new Set(["1", "3"]);
  assert.deepEqual(boardChoices(rows, used).map(item => item.code), []);
  assert.deepEqual(boardChoices(rows, used, "railcam-8546").map(item => item.code), ["RailCam-8546"]);
});

test("the label shows the ip, the state and when it was last seen", () => {
  const [first, second] = boardChoices(rows);
  assert.equal(first.label, "RailCam-8546 · 172.16.1.245 · Đã duyệt · chưa có tín hiệu");
  assert.match(second.label, /chưa có IP · Chờ duyệt/);
  const seen = boardChoices([{ id: "9", deviceCode: "RailCam-CCCC", ipAddress: "1.2.3.4", edgeState: "Online", lastSeenAt: "2026-12-02T16:30:00Z" }]);
  assert.match(seen[0].label, /Online · thấy \d{2}:\d{2}/);
});

test("nothing is offered when the list is missing", () => {
  assert.deepEqual(boardChoices(null), []);
});

test("prepared RailCam profile codes are selectable only for the chosen Kiosk", () => {
  const prepared = { id: "a", deviceCode: "CTRL-6837C5EE-23BD-4648-A535-AEE8D15A6ACD",
    deviceType: "esp32-rail", kioskId: "014", edgeState: "Unprovisioned" };
  const controllers = [
    prepared,
    { ...rows[0], kioskId: "012" },
    { ...rows[2], kioskId: "014", edgeState: "Rejected" },
    { ...rows[3], kioskId: "014" },
    { ...rows[1], kioskId: "014" },
  ];
  assert.deepEqual(boardChoices(controllers, new Set(), "", "014").map(board => board.code), [prepared.deviceCode]);
  assert.deepEqual(boardChoices(controllers, new Set(), "", ""), []);
  assert.deepEqual(boardChoices([prepared]), []);
  assert.deepEqual(boardChoices([prepared], new Set(), "", "012"), []);
  assert.deepEqual(boardChoices([
    { ...prepared, deviceType: "esp32-realtime-sensor" },
    { ...prepared, edgeState: "Approved" },
  ], new Set(), "", "014"), []);
  assert.deepEqual(boardChoices(controllers, new Set(["a"]), "", "014"), []);
});

test("new ray code skips existing codes in the selected area", () => {
  const rails = [
    { farmingAreaId: "area-21", code: "ray-001" },
    { farmingAreaId: "area-21", code: "RAY-002" },
    { farmingAreaId: "area-15", code: "RAY-003" },
  ];
  assert.equal(nextRailCode(rails, "area-21"), "RAY-003");
  assert.equal(nextRailCode(rails, "area-15"), "RAY-001");
  assert.equal(nextRailCode(rails, ""), "");
});
