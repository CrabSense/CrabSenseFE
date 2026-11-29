// 2026-11-30 00:51 (+07): kiểm thử phần tính toán của màn khung ray.
import test from "node:test";
import assert from "node:assert/strict";
import {
  buildGrid, checkCaptureSettings, checkJog, checkLimits, checkStop, cornerCells, cornersReady,
  daysText, minuteToTime, railErrorMessage, railState, timeToMinute,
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
  const settings = { speedMmPerSec: "200", settleMs: "0", retries: "2" };
  assert.equal(checkCaptureSettings(settings), "");
  assert.notEqual(checkCaptureSettings({ ...settings, retries: "3" }), "");
  assert.notEqual(checkCaptureSettings({ ...settings, speedMmPerSec: "1.5" }), "");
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
