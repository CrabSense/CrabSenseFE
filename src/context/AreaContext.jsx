import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import PropTypes from "prop-types";
import { AreaContext } from "../hooks/useSelectedArea";
import useFarmAreas from "../hooks/useFarmAreas";
import { areaStorageKey, selectionState } from "../hooks/areaScope";
import authService from "../services/authService";
import { currentSessionId } from "../services/api";

export { AreaContext };

function AreaProvider({ children }) {
  const owner = authService.getStoredUser()?.id;
  return <AccountAreas key={JSON.stringify([owner, currentSessionId()])} storageKey={areaStorageKey(owner)}>
    {children}
  </AccountAreas>;
}

function AccountAreas({ children, storageKey }) {
  const { pathname, search, state } = useLocation();
  const navigate = useNavigate();
  const incidentView = pathname === "/monitoring" && new URLSearchParams(search).has("alertId");
  const reporting = incidentView || /^\/(dashboard|analytics|alerts)(\/|$)/.test(pathname);
  const { scope, busy, error, reload, load, invalidate } = useFarmAreas(reporting);
  const [savedId, request] = useState(() => storageKey && localStorage.getItem(storageKey) || null);
  const routeArea = /^\/(dashboard|analytics|alerts|monitoring|water-bench|ras-management|simulation-3d|farm-management)(\/|$)/.test(pathname)
    ? new URLSearchParams(search).get("farmingAreaId") : null;
  // Resolve deep links before mounting any query. Unknown areas must never widen to "all".
  const requestedId = routeArea === null ? savedId : routeArea === "all" ? null : routeArea || "choose";
  const areas = scope?.areas ?? [];
  const areaState = selectionState(scope, requestedId, error);
  const selectedArea = areas.find(area => area.id === requestedId) ?? null;
  // A missing preference means "all". An unavailable preference must stay
  // distinct from it until the administrator explicitly chooses another scope.
  const remember = useCallback(id => {
    request(id || null);
    if (!storageKey) return;
    if (id) localStorage.setItem(storageKey, id);
    else localStorage.removeItem(storageKey);
  }, [storageKey]);
  useEffect(() => {
    if (areaState === "ready" && requestedId !== savedId) remember(requestedId);
  }, [areaState, requestedId, savedId, remember]);
  const setSelectedAreaId = useCallback(id => {
    remember(id);
    if (routeArea !== null || pathname === "/dashboard" || pathname.startsWith("/dashboard/cards/")) {
      const params = new URLSearchParams(search);
      for (const key of ["page", "search", "rowId", "itemId", "state", "condition", "reason", "crabLotId", "alertId", "sourceKind", "incidentStatus", "lot", "waterMetric", "waterSource", "waterBatch", "analyte", "waterRange"]) params.delete(key);
      params.set("farmingAreaId", id || "all");
      navigate({ pathname, search: params.toString() }, { replace: true, state: state?.review || state?.areaView ? null : state });
    }
  }, [remember, navigate, pathname, routeArea, search, state]);
  const clearSelectedArea = useCallback(() => setSelectedAreaId(null), [setSelectedAreaId]);
  // Search and pagination must not restart all of the area-wide polling jobs.
  const select = useRef(setSelectedAreaId);
  useLayoutEffect(() => { select.current = setSelectedAreaId; }, [setSelectedAreaId]);
  const handleDenied = useCallback((id, reason) => {
    if (reason !== "changed" && reporting) select.current("choose");
    return invalidate();
  }, [invalidate, reporting]);
  const scopeVersion = scope?.scopeVersion;
  return <AreaContext.Provider value={{
    areas, areaState, reporting, selectedArea, selectedAreaId: selectedArea?.id ?? null,
    areasLoading: areaState === "loading", areasError: error?.message, areasRefreshing: !!busy,
    areasDenied: reporting && [401, 403].includes(error?.status),
    setSelectedAreaId, clearSelectedArea, reloadAreas: reload, pollAreas: load, handleDenied, scopeVersion,
  }}>{children}</AreaContext.Provider>;
}

AccountAreas.propTypes = { children: PropTypes.node.isRequired, storageKey: PropTypes.string };
AreaProvider.propTypes = { children: PropTypes.node.isRequired };
export default AreaProvider;
