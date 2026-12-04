// 2026-12-03 18:40 (+07): kiểm logic trang chụp ảnh huấn luyện.
import assert from "node:assert/strict";
import test from "node:test";
import {
  LABELS, TARGET, TARGETS, base64ToBytes, cleanNote, fileName, frameProblem, isJpeg, needMore, progress,
} from "../src/pages/system/trainingCaptureModel.js";

test("the target is 300 pictures per label", () => assert.equal(TARGET, 300));

test("notes keep only letters, digits and dashes", () => {
  assert.equal(cleanNote("BOX-0084 / cua đực!"), "BOX-0084-cua-duc");
  assert.equal(cleanNote("   "), "");
  assert.equal(cleanNote("a".repeat(40)).length, 24);
});

test("file names carry the folder, local time and note", () => {
  const when = new Date(2026, 11, 3, 18, 5, 9, 7);
  assert.equal(fileName("molt", when), "lot_20261203-180509-007.jpg");
  assert.equal(fileName("normal", when, "BOX 84"), "binh_thuong_20261203-180509-007_BOX-84.jpg");
  assert.equal(fileName("normal", when, "", 2), "binh_thuong_20261203-180509-007-2.jpg");
  assert.equal(LABELS.molt.folder, "lot");
  assert.equal(LABELS.molt.title, "Cua đã lột");
  assert.equal(LABELS.normal.title, "Bình thường");
  // 2026-12-03 19:35 (+07): nhãn thứ 3
  assert.equal(LABELS.none.title, "Không thấy cua");
  assert.equal(fileName("none", when), "khong_cua_20261203-180509-007.jpg");
  assert.equal(TARGETS.none, 150);
});

test("progress stops at 100 percent and counts what is left", () => {
  assert.deepEqual(progress(75), { count: 75, target: 300, percent: 25, finished: false, left: 225 });
  assert.equal(progress(300).finished, true);
  assert.equal(progress(450).percent, 100);
  assert.equal(progress(-3).count, 0);
});

test("the label that has fewer pictures is the one to take next", () => {
  assert.equal(needMore({ normal: 10, molt: 40 }), "normal");
  assert.equal(needMore({ normal: 40, molt: 10 }), "molt");
  assert.equal(needMore({ normal: 5, molt: 5 }), null);
  assert.equal(needMore({ normal: 300, molt: 400 }), null);
});

test("a rail frame must be fresh and different from the last saved one", () => {
  const now = Date.parse("2026-12-03T11:00:10Z");
  assert.match(frameProblem(null, null, now), /Chưa có hình/);
  assert.match(frameProblem({ takenAt: "2026-12-03T11:00:00Z" }, null, now), /cũ/);
  assert.match(frameProblem({ takenAt: "2026-12-03T11:00:08Z" }, "2026-12-03T11:00:08Z", now), /đã lưu/);
  assert.equal(frameProblem({ takenAt: "2026-12-03T11:00:08Z" }, "2026-12-03T11:00:05Z", now), "");
});

test("base64 turns back into JPEG bytes", () => {
  const bytes = base64ToBytes(btoa(String.fromCharCode(0xff, 0xd8, 0xff, 0xe0, 1)));
  assert.equal(isJpeg(bytes), true);
  assert.equal(isJpeg(new Uint8Array([1, 2, 3, 4])), false);
});
