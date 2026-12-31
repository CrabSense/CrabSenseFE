import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { currentSessionId } from "../services/api";
import { createRefreshSchedule } from "./refreshSchedule";
import { displayState } from "../utils/dashboardDataState";
import useRefreshSeconds from "./useRefreshSeconds";
import { SectionReady } from "./sectionReady";

export const DashboardRefreshContext = createContext(null);

export function useRefreshSchedule(areaId, onDenied, scopeVersion) {
  const parent = useContext(DashboardRefreshContext);
  const session = currentSessionId();
  const schedule = useMemo(() => parent ?? createRefreshSchedule({
    areaId, scopeVersion, isCurrent: () => session === currentSessionId(), onDenied,
  }), [parent, areaId, session, onDenied, scopeVersion]);
  useEffect(() => {
    if (!parent) return schedule.start();
  }, [parent, schedule]);
  return schedule;
}

export function useDashboardRefresh() {
  const schedule = useRefreshSchedule();
  const status = useSyncExternalStore(schedule.subscribe, schedule.snapshot);
  const seconds = useRefreshSeconds();
  return { ...status, seconds, refresh: schedule.refresh };
}

// Query identity includes every filter that changes which rows may be displayed.
// A timer tick is never part of that identity.
export function useDashboardQuery(name, filters, load, options = {}) {
  const ready = useContext(SectionReady);
  const schedule = useRefreshSchedule();
  const seconds = useRefreshSeconds();
  const key = JSON.stringify(filters);
  const { online, denied } = useSyncExternalStore(schedule.subscribe, schedule.snapshot);
  const { enabled = true, timeout = 20000, interval, daily = false, pageLimit, scoped = name !== "notifications" } = options;
  const [result, setResult] = useState(null);
  const job = useRef(null);
  const latest = useRef({ load, interval });
  useLayoutEffect(() => { latest.current = { load, interval }; });

  useEffect(() => {
    if (!enabled || !ready) return;
    const handle = schedule.register({
      name, timeout, daily,
      reuseKey: options.reuse ? JSON.stringify([name, key]) : null,
      scoped,
      load: signal => latest.current.load(signal),
      interval(data) {
        const rule = latest.current.interval;
        return typeof rule === "function" ? rule(data) : rule ?? seconds * 1000;
      },
      update(change) {
        setResult(previous => {
          const keep = !change.denied && previous?.key === key && previous.schedule === schedule;
          return { ...(keep ? previous : {}), key, schedule, ...change };
        });
      },
    });
    job.current = handle;
    return () => {
      handle.remove();
      job.current = null;
    };
  }, [enabled, ready, name, key, schedule, seconds, timeout, daily, pageLimit, scoped, options.reuse]);

  const reload = useCallback(() => job.current?.read(), []);
  const current = enabled && result?.key === key && result.schedule === schedule ? result : null;
  return {
    ...displayState(current, { enabled, online, denied }, performance.now()),
    started: current?.started, received: current?.received, reload,
  };
}

// A previously loaded observation can expire during a slow request or an outage.
export function useExpiringSnapshot(data, started, evaluate) {
  const [snapshot, setSnapshot] = useState(null);
  useLayoutEffect(() => {
    if (!data) return;
    let timer;
    function update() {
      clearTimeout(timer);
      const value = evaluate(data, Math.max(0, performance.now() - started));
      setSnapshot({ data, started, value: value.data });
      if (Number.isFinite(value.next)) timer = setTimeout(update, Math.max(1, Math.ceil(value.next)));
    }
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [data, started, evaluate]);
  return data && snapshot?.data === data && snapshot.started === started ? snapshot.value : undefined;
}
