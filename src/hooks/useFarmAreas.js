import { useCallback, useEffect, useRef, useState } from "react";
import dashboardService from "../services/dashboardService";
import farmingService from "../services/farmingService";
import { validateAreaScope } from "./areaScope";

// Management screens still need the full active-area DTO (layout, coordinates, etc.).
export default function useFarmAreas(reporting) {
  const [state, setState] = useState({});
  const request = useRef(null);
  const load = useCallback((signal, invalidate = false) => {
    const previous = request.current;
    if (!invalidate && previous?.reporting === reporting && !previous.controller.signal.aborted) {
      return previous.promise;
    }
    previous?.controller.abort();
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) abort();
    const timer = setTimeout(abort, 18000);
    const job = { controller, reporting };
    request.current = job;
    setState(old => ({ ...(invalidate || old.reporting !== reporting ? {} : old), reporting, busy: true }));
    job.promise = (async () => {
      try {
        const scope = reporting
          ? validateAreaScope(await dashboardService.getAreaScope(controller.signal))
          : { areas: await farmingService.getAreas({ isActive: true }) };
        if (controller.signal.aborted || job !== request.current) {
          if (signal?.aborted || job !== request.current) return;
          throw new Error("Area lookup timed out");
        }
        setState({ reporting, scope });
        return scope;
      } catch (error) {
        if (job !== request.current || signal?.aborted) return;
        const denied = [401, 403].includes(error?.status);
        setState(old => ({ reporting, error, scope: denied ? null : old.scope }));
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", abort);
        if (job === request.current) {
          request.current = null;
          setState(old => old.busy ? { ...old, busy: false } : old);
        }
      }
    })();
    return job.promise;
  }, [reporting]);

  const reload = useCallback(() => load().catch(() => {}), [load]);
  const invalidate = useCallback(() => load(undefined, true).catch(() => {}), [load]);
  useEffect(() => {
    // An immediate unmount or a development StrictMode remount should not
    // start a redundant permission check against the server.
    let mounted = true;
    queueMicrotask(() => { if (mounted) reload(); });
    return () => {
      mounted = false;
      request.current?.controller.abort();
      request.current = null;
    };
  }, [reload]);

  useEffect(() => {
    // Once verified, reconnect is handled by DashboardRefreshProvider.
    if (!reporting || state.scope || !state.error || [401, 403].includes(state.error.status)) return;
    window.addEventListener("online", reload);
    return () => window.removeEventListener("online", reload);
  }, [reload, reporting, state.scope, state.error]);

  return { ...(state.reporting === reporting ? state : {}), reload, load, invalidate };
}
