import { useState } from "react";
import { useDashboardQuery } from "../../../hooks/useDashboardRefresh";
import dashboardService from "../../../services/dashboardService";
import { responseScope } from "../../../hooks/refreshSchedule";
import { validDevicePage } from "../../../services/monitoringInventory";

// The collapsed tile already gets the inventory totals from overview.
export default function useDeviceCard(areaId, refreshKey, standalone = false) {
  const [open, setOpen] = useState(standalone);
  const [query, setQuery] = useState({ page: 1, state: "" });
  const { page, state } = query;
  const result = useDashboardQuery("devices", [areaId, page, state, refreshKey], async signal => {
    const data = await dashboardService.getCard("devices", areaId, page, state, signal);
    if (!responseScope(data, areaId) || !validDevicePage(data, areaId, page, state)) {
      throw new Error("Invalid device page");
    }
    if (!signal.aborted && !data.items.length && page > 1) setQuery({ page: 1, state });
    return data;
  }, { enabled: open });

  return {
    ...result, open, page, state,
    toggle: () => {
      if (open) setQuery({ page: 1, state: "" });
      setOpen(value => !value);
    },
    refresh: result.reload,
    filter: state => setQuery({ page: 1, state }),
    changePage: page => setQuery({ page, state }),
  };
}
