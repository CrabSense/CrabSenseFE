export const ANALYTICS_MS = 300_000;
export const VIETNAM_DAY_MS = 86_400_000;
const MAX_ACTIVE_READS = 4;

function priority({ name }) {
  if (name === "overview") return 0;
  if (name === "notifications" || name === "scope") return 1;
  if (name === "lots" || name === "trends" || name === "kpis") return 3;
  return 2;
}

export function nextFarmDay(now) {
  return VIETNAM_DAY_MS - (now + 7 * 3600_000) % VIETNAM_DAY_MS;
}

export function responseScope(data, areaId) {
  // Accept older API versions that do not yet echo the scope.
  return data != null && (!Object.hasOwn(data, "farmingAreaId") ||
    (data.farmingAreaId ?? null) === (areaId || null));
}

// One scheduler per signed-in account and selected area. All dates used for
// scheduling are monotonic, except the boundary of the farm's calendar day.
export function createRefreshSchedule({ areaId, scopeVersion, isCurrent, onDenied, now = () => performance.now() }) {
  const jobs = new Set();
  const queue = new Set();
  // Owned by this account + authorized scope only. No live data or drawer pages.
  const recent = new Map();
  let running = 0;
  const listeners = new Set();
  let online = navigator.onLine !== false;
  let denied = false;
  let active = false;
  let timer;
  let status = { online, denied, busy: false, failures: [], disconnected: !online };

  function publish(force = false) {
    const failures = new Set();
    let busy = false;
    let unreachable = 0;
    for (const job of jobs) {
      if (job.failure || job.partial || job.stale) failures.add(job.name);
      if (job.failure === "network") unreachable++;
      if (job.pending) busy = true;
    }
    // Only changes to the shared status should rerender every subscriber.
    const disconnected = !online || (jobs.size > 0 && unreachable === jobs.size);
    if (!force && status.online === online && status.denied === denied &&
        status.busy === busy && status.disconnected === disconnected &&
        status.failures.length === failures.size && status.failures.every(name => failures.has(name))) return;
    status = { online, denied, busy, failures: [...failures], disconnected };
    for (const listener of listeners) listener();
  }

  function canRun() {
    return active && !document.hidden && online && !denied && isCurrent();
  }

  function plan() {
    clearTimeout(timer);
    if (!canRun()) return;
    let due = Infinity;
    for (const job of jobs) if (!job.pending) due = Math.min(due, job.due);
    if (Number.isFinite(due)) timer = setTimeout(runDue, Math.max(0, Math.ceil(due - now())));
  }

  function cancel(job) {
    if (!job.pending) return;
    if (queue.delete(job)) {
      job.resolve();
    } else {
      clearTimeout(job.deadline);
      job.controller.abort();
    }
    job.pending = null;
    job.due = 0;
  }

  // Aging continues while offline and while polling is paused in a hidden tab.
  function watchSnapshot(job, staleAt, dayEnd) {
    clearTimeout(job.ageTimer);
    function tick() {
      if (!jobs.has(job) || denied || !active) return;
      const time = now();
      job.stale = time >= staleAt || time >= dayEnd;
      const next = Math.min(time < staleAt ? staleAt : Infinity, dayEnd);
      if (next > time && Number.isFinite(next)) job.ageTimer = setTimeout(tick, Math.ceil(next - time));
      if (job.stale) publish(true); // Day boundaries must also expire already stale data.
    }
    tick();
  }

  function revoke(reason = "denied") {
    if (denied) return;
    denied = true;
    recent.clear();
    clearTimeout(timer);
    for (const job of jobs) {
      cancel(job);
      clearTimeout(job.ageTimer);
      job.failure = "denied";
      job.update({ denied: true, failed: true, pending: false });
    }
    publish();
    if (isCurrent()) onDenied?.(areaId, reason);
  }

  function run(job) {
    if (!isCurrent()) { revoke(); return; }
    if (!canRun() || !jobs.has(job)) return;
    if (job.pending) return job.pending;
    job.pending = new Promise(resolve => { job.resolve = resolve; });
    queue.add(job);
    // Batch registrations within one render before assigning the available slots.
    if (queue.size === 1) queueMicrotask(drain);
    publish();
    return job.pending;
  }

  function drain() {
    if (!isCurrent()) { revoke(); return; }
    if (!canRun()) return;
    for (const next of [...queue].sort((a, b) => priority(a) - priority(b))) {
      if (running >= MAX_ACTIVE_READS) break;
      if (!queue.delete(next)) continue;
      running++;
      const resolve = next.resolve;
      execute(next).finally(() => {
        running--;
        resolve();
        drain();
      });
    }
  }

  // Timeouts and snapshot ages start when the transport actually starts.
  function execute(job) {
    const controller = new AbortController();
    const { signal } = controller;
    job.controller = controller;
    const start = now();
    const calendarStart = Date.now();
    job.update({ pending: true });
    function finish(result, failure) {
      if (job.controller !== controller || !job.pending || !jobs.has(job)) return;
      clearTimeout(job.deadline);
      if (!isCurrent() || failure === "denied") { revoke(); return; }
      if (!failure && scopeVersion && job.scoped) {
        const pages = Array.isArray(result) ? result : [result];
        const expected = areaId ? "area:" + areaId : scopeVersion;
        if (pages.some(page => !page?.scopeVersion)) {
          // A partial deployment must not cause an endless revalidation loop.
          failure = "error";
        } else if (pages.some(page => page.scopeVersion !== expected)) {
          revoke("changed");
          return;
        }
      }
      job.pending = null;
      job.failure = failure;
      if (job.reuseKey) recent.delete(job.reuseKey);
      const delay = job.interval(result);
      // Slow requests must finish before their next cycle can start.
      const page = Array.isArray(result) ? result[0] : result;
      const asOf = Date.parse(page?.asOfUtc ?? page?.lastUpdated);
      const snapshotTime = Number.isFinite(asOf) ? asOf : calendarStart;
      const nextDay = job.daily ? start + nextFarmDay(snapshotTime) : Infinity;
      job.due = Math.max(now() + 250, Math.min(start + delay, nextDay));
      if (failure) {
        job.update({ failed: true, pending: false });
      } else {
        const received = now();
        const staleAt = received + 2 * delay;
        job.partial = Boolean(page?.unavailableSections?.length);
        watchSnapshot(job, staleAt, nextDay);
        const snapshot = { data: result, failed: false, pending: false, started: start, received,
          staleAt, dayEnd: nextDay, fetchedAt: new Date(snapshotTime).toISOString() };
        if (job.reuseKey && !job.partial) {
          if (recent.size >= 12) recent.delete(recent.keys().next().value);
          recent.set(job.reuseKey, { snapshot, due: Math.min(job.due, received + 60000) });
        }
        job.update(snapshot);
      }
      publish();
      plan();
    }
    job.deadline = setTimeout(() => {
      controller.abort();
      finish(null, "network");
    }, job.timeout);
    async function load() {
      if (!signal.aborted) return job.load(signal);
    }
    const work = load().then(result => {
      if (!signal.aborted) finish(result, null);
    }).catch(error => {
      if (signal.aborted) return;
      const failure = [401, 403].includes(error?.status) ? "denied"
        : error instanceof TypeError || error?.status >= 502 ? "network" : "error";
      controller.abort();
      finish(null, failure);
    });
    // Let a manual refresh settle even when a transport ignores cancellation.
    const aborted = new Promise(resolve => signal.addEventListener("abort", resolve, { once: true }));
    return Promise.race([work, aborted]);
  }

  function runDue() {
    if (!isCurrent()) { revoke(); return; }
    if (!canRun()) return;
    for (const job of jobs) if (!job.pending && job.due <= now()) run(job);
    plan();
  }

  function pause() {
    clearTimeout(timer);
    for (const job of jobs) {
      if (!job.pending) continue;
      cancel(job);
      job.update({ pending: false });
    }
    publish();
  }

  function resume(event) {
    if (!isCurrent()) { revoke(); return; }
    const reconnect = !online && navigator.onLine !== false;
    online = navigator.onLine !== false;
    if (reconnect || event.type === "online") {
      recent.clear();
      for (const job of jobs) job.due = 0;
    }
    if (!canRun()) { pause(); return; }
    publish();
    runDue();
  }

  return {
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    snapshot: () => status,
    start() {
      active = true;
      document.addEventListener("visibilitychange", resume);
      window.addEventListener("online", resume);
      window.addEventListener("offline", resume);
      window.addEventListener("focus", resume);
      plan();
      return () => {
        active = false;
        recent.clear();
        document.removeEventListener("visibilitychange", resume);
        window.removeEventListener("online", resume);
        window.removeEventListener("offline", resume);
        window.removeEventListener("focus", resume);
        clearTimeout(timer);
        for (const job of jobs) {
          clearTimeout(job.ageTimer);
          cancel(job);
        }
      };
    },
    register(options) {
      const job = { ...options, due: options.initialDelay ? now() + options.initialDelay : 0 };
      jobs.add(job);
      const saved = job.reuseKey && recent.get(job.reuseKey);
      if (saved && canRun() && saved.due > now() && saved.snapshot.dayEnd > now()) {
        job.due = saved.due;
        watchSnapshot(job, saved.snapshot.staleAt, saved.snapshot.dayEnd);
        job.update(saved.snapshot);
      }
      if (denied) job.update({ denied: true, failed: true, pending: false });
      publish();
      plan();
      return {
        read: () => run(job),
        remove() {
          clearTimeout(job.ageTimer);
          cancel(job);
          jobs.delete(job);
          publish();
          plan();
        },
      };
    },
    refresh(names) {
      recent.clear();
      if (denied && isCurrent()) {
        denied = false;
        for (const job of jobs) job.failure = null;
        publish();
      }
      return Promise.all([...jobs].filter(job => !names || names.includes(job.name)).map(run));
    },
    revoke,
  };
}
