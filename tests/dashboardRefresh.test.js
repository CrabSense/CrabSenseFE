import test from "node:test";
import { setImmediate } from "node:timers";
import assert from "node:assert/strict";
import { createRefreshSchedule, nextFarmDay, responseScope } from "../src/hooks/refreshSchedule.js";

const settle = () => new Promise(resolve => setImmediate(resolve));
function setup(t) {
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const win = new EventTarget();
  const network = { onLine: true };
  let stop;
  t.after(() => stop?.());
  for (const [name, value] of Object.entries({ document: doc, window: win, navigator: network })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => old ? Object.defineProperty(globalThis, name, old) : delete globalThis[name]);
  }
  let now = 0, current = true, denied = 0;
  const schedule = createRefreshSchedule({
    now: () => now, isCurrent: () => current, onDenied: () => denied++,
  });
  stop = schedule.start();
  function job(name, load, interval = 30000, timeout = 10000) {
    const changes = [];
    const handle = schedule.register({
      name, load, interval: () => interval, timeout, update: change => changes.push(change),
    });
    return { ...handle, changes };
  }
  const tick = async ms => {
    now += ms;
    win.dispatchEvent(new Event("focus"));
    await settle();
  };
  return { job, schedule, tick, denied: () => denied, logout: () => { current = false; },
    hide(hidden) { doc.hidden = hidden; doc.dispatchEvent(new Event("visibilitychange")); },
    online(online) { network.onLine = online; win.dispatchEvent(new Event(online ? "online" : "offline")); },
  };
}

test("the eight cards start before analytics and refresh never exceeds four simultaneous reads", async t => {
  const { job, schedule, tick } = setup(t);
  const started = [], release = [];
  for (const name of ["lots", "trends", "kpis", "areas", "notifications", "overview"]) {
    job(name, () => new Promise(resolve => { started.push(name); release.push(resolve); }));
  }
  const refresh = schedule.refresh();
  await tick(0);
  assert.deepEqual(started, ["overview", "notifications", "areas", "lots"]);
  release.shift()();
  await settle();
  assert.equal(started.length, 5);
  while (release.length) { release.shift()(); await settle(); }
  await refresh;
  assert.equal(new Set(started).size, 6);
  assert.equal(schedule.snapshot().busy, false);
});

test("one successful batch only publishes two busy transitions", async t => {
  const { job, schedule } = setup(t);
  const changes = [];
  const unsubscribe = schedule.subscribe(() => changes.push(schedule.snapshot().busy));
  for (const name of ["overview", "water", "areas", "ras", "scope", "notifications"]) {
    job(name, () => name);
  }
  await schedule.refresh();
  unsubscribe();
  assert.deepEqual(changes, [true, false]);
});

test("queued analytics are discarded on area change even during a manual update", async t => {
  const { job, schedule, tick } = setup(t);
  const running = ["overview", "areas", "notifications", "water"].map(name => job(name, () => new Promise(() => {})));
  let calls = 0;
  const queued = job("trends", () => ++calls);
  const refresh = schedule.refresh();
  await tick(0);
  queued.remove();
  running.forEach(r => r.remove());
  await refresh;
  assert.equal(calls, 0);
});

test("switching analytical filters reuses only the same recent result, refresh always rechecks", async t => {
  const { schedule, tick } = setup(t);
  let reads = 0;
  const open = key => schedule.register({
    name: "trends", reuseKey: key, interval: () => 300000, timeout: 5000,
    update() {}, load: () => ({ range: key, count: ++reads }),
  });
  const month = open("30d");
  await tick(0);
  month.remove();
  const week = open("7d");
  await tick(20);
  week.remove();
  const back = open("30d");
  await tick(20);
  assert.equal(reads, 2);
  await schedule.refresh();
  assert.equal(reads, 3);
  back.remove();
  await tick(61000);
  open("30d");
  await tick(0);
  assert.equal(reads, 4);
});

test("the operator interval does not restart analytics or equipment schedules", async t => {
  const { job, tick, schedule } = setup(t);
  let overview = 0, trends = 0, ras = 0;
  job("overview", () => ++overview);
  job("trends", () => ++trends, 300000);
  job("ras", () => ++ras, 15000);
  await tick(0);
  await tick(15000);
  await tick(15000);
  assert.deepEqual([overview, trends, ras], [2, 1, 3]);
  await schedule.refresh();
  assert.deepEqual([overview, trends, ras], [3, 2, 4]);
});

test("concurrent triggers share one read, changing scope discards its late response", async t => {
  const { job, schedule, tick } = setup(t);
  let count = 0, resolve, request;
  const a = job("overview", signal => new Promise(done => { request = signal; count++; resolve = done; }));
  await tick(0);
  const first = schedule.refresh(), second = schedule.refresh();
  await tick(35000);
  assert.equal(count, 1);
  a.remove();
  assert.ok(request.aborted);
  const b = job("overview", () => "new area");
  resolve("old area");
  await Promise.all([first, second]);
  await tick(0);
  assert.ok(!a.changes.some(c => c.data));
  assert.equal(b.changes.at(-1).data, "new area");
});

test("no polling while offline or hidden, resume only due work, reconnect once", async t => {
  const { job, tick, hide, online, schedule } = setup(t);
  let count = 0;
  job("overview", () => ++count);
  await tick(0);
  hide(true);
  await tick(40000);
  assert.equal(count, 1);
  hide(false);
  await tick(0);
  assert.equal(count, 2);
  hide(true); hide(false);
  await tick(1000);
  assert.equal(count, 2);
  online(false);
  assert.equal(schedule.snapshot().disconnected, true);
  await tick(20000);
  assert.equal(count, 2);
  online(true);
  await tick(0);
  assert.equal(count, 3);
});

test("transient errors keep the prior value and clear independently on retry", async t => {
  const { job, tick, schedule } = setup(t);
  let fail = false;
  job("overview", () => 7);
  const ras = job("ras", () => { if (fail) throw new Error("unavailable"); return 0; });
  await tick(0);
  fail = true;
  await schedule.refresh();
  assert.deepEqual(schedule.snapshot().failures, ["ras"]);
  assert.equal(schedule.snapshot().disconnected, false);
  assert.equal(Object.assign({}, ...ras.changes).data, 0);
  fail = false;
  await ras.read();
  assert.deepEqual(schedule.snapshot().failures, []);
});

test("a revoked assignment clears every section and requests fresh assignments once", async t => {
  const { job, tick, schedule, denied } = setup(t);
  const card = job("overview", () => 23);
  await tick(0);
  job("areas", () => { throw Object.assign(new Error(), { status: 403 }); });
  await tick(0);
  assert.equal(schedule.snapshot().denied, true);
  assert.equal(card.changes.at(-1).denied, true);
  await tick(60000);
  assert.equal(denied(), 1);
});

test("logout cancels outstanding requests without fetching the next user's scope", async t => {
  const { job, tick, logout, denied } = setup(t);
  let signal;
  const c = job("overview", s => { signal = s; return new Promise(() => {}); });
  await tick(0); logout(); await tick(1);
  assert.equal(signal.aborted, true);
  assert.ok(c.changes.at(-1).denied);
  assert.equal(denied(), 0);
});

test("a timed-out request is aborted and cannot overwrite the retry", async t => {
  const { job, tick, schedule } = setup(t);
  let signal, late, attempt = 0;
  const q = job("water", s => ++attempt === 1
    ? new Promise(done => { signal = s; late = done; }) : "fresh", 30000, 15);
  await tick(0);
  await new Promise(resolve => setTimeout(resolve, 35));
  assert.equal(signal.aborted, true);
  assert.equal(schedule.snapshot().disconnected, true);
  await q.read();
  late("old");
  await settle();
  assert.equal(q.changes.at(-1).data, "fresh");
});

test("farm calendar uses UTC+7 and a scoped result must match the selected area", () => {
  assert.equal(nextFarmDay(Date.parse("2026-01-01T16:59:59Z")), 1000);
  assert.equal(nextFarmDay(Date.parse("2026-01-01T17:00:00Z")), 86400000);
  assert.ok(responseScope({ farmingAreaId: "a" }, "a"));
  assert.ok(!responseScope({ farmingAreaId: "a" }, "b"));
  assert.ok(!responseScope({ farmingAreaId: "a" }, null));
  assert.ok(!responseScope(null, "a"));
});

test("partial overview can be retried independently, stale sensors don't flag a disconnected API", async t => {
  const { job, schedule, tick } = setup(t);
  let attempts = 0, waterCalls = 0;
  job("overview", () => ({ unavailableSections: ++attempts === 1 ? ["alerts"] : [] }));
  job("water", () => { waterCalls++; return { dataStatus: "stale" }; });
  await tick(0);
  assert.deepEqual(schedule.snapshot().failures, ["overview"]);
  assert.equal(schedule.snapshot().disconnected, false);
  await schedule.refresh(schedule.snapshot().failures);
  assert.deepEqual(schedule.snapshot().failures, []);
  assert.equal(waterCalls, 1);
});
