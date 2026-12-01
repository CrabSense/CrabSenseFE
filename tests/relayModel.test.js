// 2026-12-01 14:23 (+07): luật chọn đầu ra, luật tự động, nghiệm thu và ô CSV.
import test from "node:test";
import assert from "node:assert/strict";

import { autoRuleError, buildParamJson, commissionBlocker, outputOptions, readAutoRule } from "../src/components/ras/relayModel.js";
import { csvCell } from "../src/pages/system/csvCell.js";

const now = Date.parse("2026-12-01T08:00:00Z");
const port = (channel, extra = {}) => ({
  id: "p" + channel, portCode: "DO" + channel, type: "DIGITAL_OUTPUT", channel, isPresent: true,
  reportedOn: false, commissioningStatus: "Pending", lastReportedAt: "2026-12-01T07:59:30Z", ...extra,
});
const inventory = (extra = {}) => ({
  deviceId: "d1", capabilityVersion: 2, hardwareControlDisabled: true,
  ports: [port(1), port(2, { reportedOn: true }), port(3, { commissioningStatus: "Disabled" }), port(4)],
  equipment: [{ id: "n2", name: "Bơm 2", relayChannel: "4", controllerPortId: "p4" }],
  sensors: [], ...extra,
});

test("chỉ chọn được đầu ra rảnh và vừa báo đang tắt", () => {
  const options = outputOptions(inventory(), "n1", null, now);
  assert.deepEqual(options.map((item) => Boolean(item.reason)), [false, true, true, true]);
  assert.match(options[3].reason, /Bơm 2/);
});

test("đầu ra đang gán của chính thành phần vẫn chọn được", () => {
  const options = outputOptions(inventory(), "n1", { deviceId: "d1", channel: "2" }, now);
  assert.equal(options[1].reason, "");
});

test("controller đời cũ có đầu ra 1 đến 4", () => {
  const options = outputOptions(inventory({ capabilityVersion: 0, ports: [] }), "n1", null, now);
  assert.equal(options.length, 4);
  assert.match(options[3].reason, /Bơm 2/);
});

test("luật tự động giữ khóa khác và chỉ gửi khi có thay đổi", () => {
  const json = '{"group":"pump","auto":{"onSensor":"F1","onValue":1,"firmwareInterlock":true}}';
  const rule = readAutoRule(json);
  assert.equal(buildParamJson(json, rule), null);
  const next = JSON.parse(buildParamJson(json, { ...rule, offSensor: "F2", offValue: "0" }));
  assert.equal(next.group, "pump");
  assert.deepEqual(next.auto, { onSensor: "F1", onValue: 1, firmwareInterlock: true, offSensor: "F2", offValue: 0 });
});

test("xóa hết luật thì gửi đối tượng rỗng", () => {
  const json = '{"onSensor":"F1","onValue":1,"firmwareInterlock":false}';
  assert.equal(buildParamJson(json, { ...readAutoRule(json), onSensor: "" }), "{}");
});

test("không cho điều kiện bật trùng điều kiện tắt", () => {
  const rule = { onSensor: "F1", onValue: "1", offSensor: "F1", offValue: "1.0", firmwareInterlock: false };
  assert.ok(autoRuleError(rule));
  assert.equal(autoRuleError({ ...rule, offValue: "0" }), "");
});

test("nghiệm thu đạt cần khóa phần cứng, báo tắt và đúng một liên kết", () => {
  const data = inventory();
  assert.equal(commissionBlocker(data, data.ports[3], "Verified", now), "");
  assert.ok(commissionBlocker(data, data.ports[0], "Verified", now));
  assert.ok(commissionBlocker({ ...data, hardwareControlDisabled: false }, data.ports[3], "Verified", now));
  assert.ok(commissionBlocker(data, data.ports[3], "Verified", now + 600000));
});

test("ô CSV chặn công thức và không làm hỏng nội dung", () => {
  assert.equal(csvCell("=1+1"), '"\'=1+1"');
  assert.equal(csvCell("-5"), '"\'-5"');
  assert.equal(csvCell('a "b"'), '"a ""b"""');
  assert.equal(csvCell(null), '""');
});
