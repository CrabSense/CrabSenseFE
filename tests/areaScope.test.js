import assert from "node:assert/strict";
import test from "node:test";
import { areaStorageKey, matchesArea, selectionState, validateAreaScope } from "../src/hooks/areaScope.js";
import { createRefreshSchedule } from "../src/hooks/refreshSchedule.js";

test("different administrators cannot inherit the same remembered area", () => {
  const user = crypto.randomUUID();
  assert.equal(areaStorageKey(user), areaStorageKey(user));
  assert.notEqual(areaStorageKey(user), areaStorageKey(crypto.randomUUID()));
  assert.equal(areaStorageKey(null), null);
  assert.notEqual(areaStorageKey(user), "crabsense:selectedFarmingAreaId");
});

test("initial load, empty assignment, failed lookup and a revoked selection do not mean all", () => {
  const id = crypto.randomUUID();
  const scope = { areas: [{ id }] };
  assert.equal(selectionState(null, id, false), "loading");
  assert.equal(selectionState(null, null, true), "error");
  assert.equal(selectionState({ areas: [] }, null), "empty");
  assert.equal(selectionState(scope, crypto.randomUUID()), "choose");
  assert.equal(selectionState(scope, null), "ready");
  assert.equal(selectionState(scope, id, true), "ready");
});

test("search accepts Vietnamese with or without diacritics and partial area codes", () => {
  const area = { code: "AREA-X1", name: "Đầm Ánh Dương" };
  assert.ok(matchesArea(area, "  dam anh DUONG "));
  assert.ok(matchesArea(area, "Ánh"));
  assert.ok(matchesArea(area, "a-x1"));
  assert.ok(!matchesArea(area, "AREA-Y"));
});

test("a real zero is valid, missing box counts and duplicated areas are rejected", () => {
  const area = { id: crypto.randomUUID(), code: "X", name: "X", status: "Closed", isActive: false, boxCount: 0 };
  const scope = { scopeVersion: "all:v1", asOfUtc: new Date().toISOString(), areas: [area], totalAreas: 1, totalBoxes: 0 };
  assert.equal(validateAreaScope(scope), scope);
  assert.throws(() => validateAreaScope({ ...scope, totalBoxes: 2 }));
  assert.throws(() => validateAreaScope({ ...scope, areas: [{ ...area, boxCount: null }] }));
  assert.throws(() => validateAreaScope({ ...scope, areas: [area, area], totalAreas: 2 }));
});

function scheduleFor(t, areaId) {
  let stop;
  t.after(() => stop?.());
  for (const key of ["document", "window"]) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value: new EventTarget() });
    t.after(() => original ? Object.defineProperty(globalThis, key, original) : delete globalThis[key]);
  }
  const reasons = [];
  const schedule = createRefreshSchedule({ areaId, scopeVersion: "all:v1", isCurrent: () => true,
    onDenied: (id, reason) => reasons.push([id, reason]) });
  stop = schedule.start();
  function register(load, scoped = true) {
    const changes = [];
    const handle = schedule.register({ name: scoped ? "kpis" : "scope", load, scoped, timeout: 5000,
      initialDelay: 30000, interval: () => 30000, update: state => changes.push(state) });
    return { ...handle, changes };
  }
  return { register, reasons, schedule };
}

test("a HTTP 200 with changed assignments invalidates the whole dashboard including in-flight jobs", async t => {
  const { register, reasons, schedule } = scheduleFor(t, null);
  let signal;
  register(s => { signal = s; return new Promise(() => {}); });
  const query = register(() => [{ scopeVersion: "all:v1" }, { scopeVersion: "all:v2" }]);
  await schedule.refresh();
  assert.ok(signal.aborted);
  assert.deepEqual(reasons, [[null, "changed"]]);
  assert.ok(query.changes.at(-1).denied);
  assert.ok(!query.changes.some(state => state.data));
});

test("manual refresh includes the area lookup and accepts only the requested area", async t => {
  const id = crypto.randomUUID();
  const { register, reasons, schedule } = scheduleFor(t, id);
  let lookups = 0;
  register(() => { lookups++; return { scopeVersion: "all:v1" }; }, false);
  const valid = register(() => ({ scopeVersion: "area:" + id }));
  assert.equal(lookups, 0);
  await schedule.refresh();
  assert.equal(lookups, 1);
  assert.equal(valid.changes.at(-1).data.scopeVersion, "area:" + id);
  const missing = register(() => ({}));
  await missing.read();
  assert.equal(missing.changes.at(-1).failed, true);
  assert.deepEqual(reasons, []);
  await register(() => ({ scopeVersion: "all:v1" })).read();
  assert.deepEqual(reasons, [[id, "changed"]]);
});

test("an old area response arriving after switching cannot update the new selection", async t => {
  const { register } = scheduleFor(t, "current");
  let resolve, signal;
  const slow = register(s => { signal = s; return new Promise(done => { resolve = done; }); });
  const work = slow.read();
  await Promise.resolve();
  slow.remove();
  await work;
  resolve({ scopeVersion: "area:old" });
  await Promise.resolve();
  assert.ok(signal.aborted);
  assert.ok(!slow.changes.some(state => state.data));
});
