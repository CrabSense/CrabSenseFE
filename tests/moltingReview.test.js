import test from "node:test";
import assert from "node:assert/strict";
import { liveReviewPage, outcome, reviewClock, targetPath, validDetail, validReviewPage } from "../src/components/dashboard/molting-review/moltingReview.js";

const now = Date.UTC(2026, 11, 28, 4, 2);
const after = ms => new Date(now + ms).toISOString();

test("countdown handles the 30 and 60 minute boundaries and expiration", () => {
  const clock = ms => reviewClock(after(ms), now, 30);
  assert.deepEqual(clock(3600001), { text: "01:00:01", tone: "normal" });
  assert.equal(clock(3600000).tone, "soon");
  assert.equal(clock(1800001).tone, "soon");
  assert.equal(clock(1800000).tone, "urgent");
  assert.equal(clock(1).text, "00:00:01");
  assert.deepEqual(clock(-1000), { text: "00:00:00", tone: "expired" });
  assert.equal(reviewClock(null, now, 30).tone, "unknown");
});

const reviewPage = () => ({
  page: 1, pageSize: 5, pendingCount: 7, urgentCount: 2, expiredTodayCount: 1,
  unverifiedCount: 0, urgentThresholdMinutes: 30, asOfUtc: after(0),
  items: [1, 2, 31, 60, 110].map((mins, i) => ({
    alertId: String(i), areaId: "A", boxId: "B" + i, crabId: "C" + i, reviewExpiresAt: after(mins * 60000),
  })),
});

test("visible countdown updates retain the server totals beyond the preview", () => {
  const page = reviewPage();
  const result = liveReviewPage(page, now + 60000);
  assert.equal(result.items.length, 4);
  assert.equal(result.pending, 6);
  assert.equal(result.urgent, 2);
  assert.equal(result.items[0].alertId, "1");
  assert.equal(page.items.length, 5);
});

test("rejects missing, malformed and cross-area responses without replacing missing data with zero", () => {
  const page = reviewPage();
  assert.ok(validReviewPage(page, "A"));
  assert.ok(validReviewPage(page, null));
  assert.ok(!validReviewPage(page, "B"));
  assert.ok(!validReviewPage(null, "A"));
  assert.ok(!validReviewPage({ ...page, pendingCount: null }, "A"));
  page.items[0].reviewExpiresAt = "invalid";
  assert.ok(!validReviewPage(page, "A"));
});

test("Filter counts refer to the selected queue, even with no pending reviews", () => {
  const data = { ...reviewPage(), filter: "reviewedToday", reviewedTodayCount: 1, totalCount: 1,
    pendingCount: 0, urgentCount: 0, items: [{ ...reviewPage().items[0], reviewStatus: "Confirmed" }] };
  assert.ok(validReviewPage(data, "A", "reviewedToday"));
  assert.ok(!validReviewPage(data, "A", "pending"));
  assert.ok(!validReviewPage(data, "A", "reviewedToday", "another-row"));
  assert.equal(liveReviewPage(data, now + 2 * 3600000).items.length, 1);
  assert.equal(outcome(data.items[0], vi => vi), "Đã xác nhận");
  assert.equal(outcome({ ...data.items[0], confirmedCondition: "softshell" }, vi => vi), "Cua lột mềm");
  assert.ok(!validReviewPage({ ...data, totalCount: 2 }, "A", "reviewedToday"));
});

test("A case moves to expired once at its deadline, urgent is always a subset", () => {
  const data = { ...reviewPage(), filter: "pending", totalCount: 7, reviewedTodayCount: 0 };
  const live = liveReviewPage(data, now + 120000);
  assert.equal(live.pending, 5);
  assert.equal(live.expiredToday, 3);
  assert.equal(live.urgent, 1);
  assert.equal(data.expiredTodayCount, 1);
});

test("Unverified cases never point to the current crab or box, verified links pin exact IDs", () => {
  const item = { ...reviewPage().items[0], firstDetectedAt: after(-1800), reviewStatus: "Pending", canViewCrab: true };
  const detail = { item, asOfUtc: after(0), urgentThresholdMinutes: 30, managers: [] };
  assert.ok(validDetail(detail, "0", "A"));
  assert.ok(!validDetail(detail, "0", "B"));
  assert.ok(!validDetail(detail, "different", "A"));
  assert.equal(targetPath(item, "boxes"), "/dashboard/cards/boxes?farmingAreaId=A&itemId=B0");
  assert.equal(targetPath(item, "crabs"), "/dashboard/cards/crabs?farmingAreaId=A&itemId=C0");
  assert.equal(targetPath({ ...item, canViewCrab: false }, "crabs"), null);
  const old = { ...item, crabId: null, requiresVerification: true, reviewStatus: "Expired" };
  assert.ok(validDetail({ ...detail, item: old }, "0", "A"));
  assert.equal(targetPath(old, "boxes"), null);
  assert.equal(targetPath(old, "crabs"), null);
  const data = { ...reviewPage(), items: [{ ...old, reviewStatus: "Unverified" }],
    filter: "unverified", totalCount: 1, unverifiedCount: 1, reviewedTodayCount: 0 };
  assert.ok(validReviewPage(data, "A", "unverified"));
});
