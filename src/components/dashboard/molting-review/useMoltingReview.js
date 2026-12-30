import { useEffect, useMemo, useState } from "react";
import dashboardService from "../../../services/dashboardService";
import { useDashboardQuery, useRefreshSchedule } from "../../../hooks/useDashboardRefresh";
import { responseScope } from "../../../hooks/refreshSchedule";
import { filters, liveReviewPage, PREVIEW_SIZE, PAGE_SIZE, validReviewPage } from "./moltingReview";

// Advance from the server clock, even when the user's system clock is inaccurate.
export function useReviewTime(data, deadline, receivedAt) {
  const schedule = useRefreshSchedule();
  // Returning from another tab must not restart the countdown of an older overview.
  const received = useMemo(() => receivedAt ?? (data ? performance.now() : 0), [data, receivedAt]);
  const [clock, setClock] = useState(0);
  useEffect(() => {
    if (!deadline || !data) return;
    const due = deadline - Date.parse(data.asOfUtc);
    let timer;
    function tick() {
      clearTimeout(timer);
      if (document.hidden) return;
      const time = performance.now();
      setClock(time);
      const remaining = due - (time - received);
      if (remaining <= 0) {
        if (due > 0) schedule.refresh(["overview", "molting", "areas", "moltDetail"]);
        return;
      }
      timer = setTimeout(tick, Math.min(1000, Math.ceil(remaining)));
    }
    tick();
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [data, deadline, received, schedule]);
  return data ? Date.parse(data.asOfUtc) + Math.max(0, clock - received) : null;
}

export default function useMoltingReview(initial, areaId, focus, initialReceived) {
  const schedule = useRefreshSchedule();
  const [query, setQuery] = useState(() => ({
    page: focus?.page || 1, size: focus?.size === PAGE_SIZE ? PAGE_SIZE : PREVIEW_SIZE,
    status: Object.hasOwn(filters, focus?.status) ? focus.status : "pending", rowId: focus?.rowId || null,
  }));
  const { page, size, status, rowId } = query;
  const preview = page === 1 && size === PREVIEW_SIZE && status === "pending" && !rowId;
  const valid = data => responseScope(data, areaId) && validReviewPage(data, areaId, status, rowId);
  const embedded = preview && valid(initial);
  const result = useDashboardQuery("molting", [areaId, page, size, status, rowId], async signal => {
    const data = await dashboardService.getMoltingReviews(areaId, page, size, signal, status, rowId);
    if (!valid(data) || data.page !== page || data.pageSize !== size) throw new Error("Invalid molting reviews");
    const last = Math.max(1, Math.ceil(data.totalCount / size));
    if (!signal.aborted && page > last) setQuery({ ...query, page: last });
    return data;
  }, { enabled: !embedded, daily: true });
  const data = embedded ? initial : result.data;
  const load = (changes = {}) => {
    const next = { ...query, page: 1, ...changes };
    if (Object.keys(next).some(key => next[key] !== query[key])) setQuery(next);
    else if (embedded) return schedule.refresh(["overview"]);
    else return result.reload();
  };
  const deadline = data?.items.length && ["pending", "urgent"].includes(status)
    ? Math.min(...data.items.map(item => Date.parse(item.reviewExpiresAt))) : null;
  const now = useReviewTime(data, deadline, embedded ? initialReceived : result.received);
  return { ...result, data, now, live: data && liveReviewPage(data, now), load, filters: query };
}
