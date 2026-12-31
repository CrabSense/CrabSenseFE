import test from "node:test";
import assert from "node:assert/strict";
import { alertRoute, badgeText, notificationTime, notificationView, sourceName }
  from "../src/components/notifications/notificationModel.js";
import { translations } from "../src/i18n/translations.js";

const t = key => key.split(".").reduce((object, name) => object[name], translations.vi);

test("the badge hides zero and unknown counts and clips only the visible number", () => {
  assert.equal(badgeText(null), "");
  assert.equal(badgeText(0), "");
  assert.equal(badgeText(15), "15");
  assert.equal(badgeText(100), "99+");
});

test("the notification timestamp uses Vietnam time even across midnight", () => {
  assert.equal(notificationTime("2026-12-24T17:10:00Z"), "25/12 · 00:10");
  assert.equal(notificationTime(""), "—");
});

test("WaterBench suffixes distinguish devices without losing the source role", () => {
  assert.equal(sourceName("waterbench-master-00000000ab12"), "WaterBench Master · AB12");
  assert.equal(sourceName("waterbench-slave-00000000cd34"), "WaterBench Slave · CD34");
  assert.equal(sourceName("KIOSK-001"), "KIOSK-001");
  assert.equal(sourceName("another-master-00000000ab12"), "another-master-00000000ab12");
});

test("unread recovery and read acknowledgment use the current alert state", () => {
  const event = { typeCode: "device_disconnect", areaCode: "A", sourceLabel: "WB", isRead: false };
  const recovery = notificationView({ ...event, alertStatus: "Recovered" }, t, true);
  assert.equal(recovery.title, "Thiết bị mất kết nối");
  assert.equal(recovery.label, "Đã phục hồi");
  assert.equal(recovery.iconTone, "green");
  assert.equal(recovery.detail, "A · WB");
  const ack = notificationView({ ...event, alertStatus: "Acknowledged", isRead: true }, t, false);
  assert.equal(ack.label, "Đã tiếp nhận");
  assert.equal(ack.iconTone, "red");
  assert.equal(ack.detail, "WB");
  assert.equal(ack.tone, "blue");
});

test("unverified sources and notifications without linked alerts have safe labels", () => {
  const verify = notificationView({ typeCode: "sensor_threshold", requiresSourceVerification: true }, t, false);
  assert.equal(verify.label, "Cần xác minh");
  const general = notificationView({ typeCode: "system", title: "Thông tin", body: "Nội dung" }, t, false);
  assert.equal(general.detail, "Nội dung");
  assert.equal(general.label, null);
});

test("only authorized linked alerts open the alert detail route", () => {
  assert.equal(alertRoute({ targetType: "crab", targetId: "1" }), null);
  assert.equal(alertRoute({ canNavigate: true }), null);
  assert.equal(alertRoute({ alertId: "a", canNavigate: false }), null);
  assert.equal(alertRoute({ alertId: "a", canNavigate: true }), "/alerts?alertId=a");
});
