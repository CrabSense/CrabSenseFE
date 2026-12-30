import PropTypes from "prop-types";
import { useEffect } from "react";
import useSelectedArea from "../hooks/useSelectedArea";
import { DashboardRefreshContext, useRefreshSchedule } from "../hooks/useDashboardRefresh";
import useRefreshSeconds from "../hooks/useRefreshSeconds";

export default function DashboardRefreshProvider({ children }) {
  const { selectedAreaId, scopeVersion, handleDenied, pollAreas } = useSelectedArea();
  const schedule = useRefreshSchedule(selectedAreaId, handleDenied, scopeVersion);
  const interval = useRefreshSeconds() * 1000;
  useEffect(() => {
    if (!scopeVersion) return;
    // Initial verification is owned by AreaProvider. Subsequent reads join
    // manual refresh, reconnect and the existing visibility-aware clock.
    const task = schedule.register({
      name: "scope", timeout: 20000, initialDelay: interval, interval: () => interval,
      load: pollAreas, update: () => {},
    });
    return task.remove;
  }, [schedule, scopeVersion, pollAreas, interval]);
  return <DashboardRefreshContext.Provider value={schedule}>{children}</DashboardRefreshContext.Provider>;
}

DashboardRefreshProvider.propTypes = { children: PropTypes.node.isRequired };
