import { useCallback, useEffect, useRef, useState } from "react";
import { currentSessionId } from "../services/api";
import notifications from "../services/notificationService";
import { useDashboardQuery, useRefreshSchedule } from "./useDashboardRefresh";

// The API caps a page at 200. Refresh the visible prefix as a unit so that
// a new arrival or a read on another client cannot shift the next page.
async function visiblePage(areaId, unreadOnly, limit, signal) {
  const size = Math.min(limit, 200);
  const rows = new Map();
  let page = 1;
  let result;
  do {
    result = await notifications.list(areaId, unreadOnly, page++, size, signal);
    const previous = rows.size;
    for (const item of result.rows) rows.set(item.id, item);
    if (result.more && rows.size === previous) throw new Error("Notification page did not advance");
  } while (result.more && rows.size < limit && result.rows.length === size && !signal.aborted);
  return {
    unread: result.unread,
    rows: Array.from(rows.values()).slice(0, limit),
    more: result.more || rows.size > limit,
  };
}

// The bell participates in a manual dashboard refresh and also works on
// the other farm routes. Reading the inbox never marks a notification.
export default function useNotifications(areaId) {
  const schedule = useRefreshSchedule();
  const [session] = useState(currentSessionId);
  const [open, setOpen] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [limit, setLimit] = useState(5);
  const [saveError, setSaveError] = useState(null);
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const mutation = useRef(null);
  useEffect(() => () => mutation.current?.abort(), []);
  const query = useDashboardQuery(
    "notifications", [areaId, open, unreadOnly, limit, revision], async signal => open
      ? visiblePage(areaId, unreadOnly, limit, signal)
      : { unread: await notifications.unread(areaId, signal) },
    { enabled: !saving });
  const { data, loading } = query;
  const unavailable = query.failed || query.offline || query.denied || query.stale;
  const changeView = useCallback((show, filter = false) => {
    setOpen(show);
    setUnreadOnly(filter);
    setLimit(5);
    setSaveError(null);
  }, []);

  async function markRead(item) {
    if (session !== currentSessionId() || mutation.current || query.readOnly) return false;
    if (item?.isRead) return true;
    const request = new AbortController();
    mutation.current = request;
    setSaving(true);
    setSaveError(null);
    const valid = () => !request.signal.aborted && session === currentSessionId();
    try {
      if (item) await notifications.markRead(areaId, item.id, request.signal);
      else await notifications.markAll(areaId, request.signal);
      if (!valid()) return false;
      return true;
    } catch (error) {
      if (valid()) {
        if ([401, 403].includes(error?.status)) schedule.revoke();
        else setSaveError("saveFailed");
      }
      return false;
    } finally {
      mutation.current = null;
      if (valid()) {
        setSaving(false);
        setRevision(n => n + 1);
      }
    }
  }

  return {
    rows: data?.rows ?? [], unread: data?.unread ?? null, more: data?.more ?? false,
    query, open, unreadOnly, loading, saving, error: unavailable ? "failed" : saveError, markRead, changeView,
    next: () => setLimit(n => n + 5),
  };
}
