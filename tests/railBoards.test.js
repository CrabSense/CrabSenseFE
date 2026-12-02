// 2026-12-02 23:45 (+07): danh sách bộ mạch RailCam để chọn trong biểu mẫu khung ray.
import assert from "node:assert/strict";
import test from "node:test";
import { boardChoices } from "../src/pages/system/rails/railBoards.js";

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
