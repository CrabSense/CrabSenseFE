import { useState } from "react";
import { Clock3, RefreshCw } from "lucide-react";
import { useLocation } from "react-router-dom";
import useSelectedArea from "../hooks/useSelectedArea";
import useTranslation from "../hooks/useTranslation";
import { useDashboardRefresh } from "../hooks/useDashboardRefresh";
import useMonitoring from "../hooks/useMonitoring";
import { waterFormat } from "../components/dashboard/water/waterQuality";
import SectionState from "../components/dashboard/states/SectionState";
import MonitoredAlert from "../components/monitoring/MonitoredAlert";
import { Metrics, Water, Devices, Incidents } from "../components/monitoring/LiveOverview";
import BoxMonitoringSection from "../components/monitoring/boxes/BoxMonitoringSection";
import MonitoringDrawer from "../components/monitoring/MonitoringDrawer";
import "../components/monitoring/monitoring.css";

function Workspace() {
  const { selectedArea, selectedAreaId: areaId, areas, supportsFarmMonitoring: modern } = useSelectedArea();
  const { language, t } = useTranslation();
  const format = waterFormat(language);
  const { tr } = format;
  const scope = { areaId, areas, selectedArea, modern, format, tr, t };
  const { refresh, denied, online, failures } = useDashboardRefresh();
  const [page, setPage] = useState(1);
  const [term, setTerm] = useState("");
  const [filter, setFilter] = useState({ state: "", rowId: "", search: "", page: 1 });
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const { overview, devices, water, ras } = useMonitoring(scope, page);
  const [legacyCounts, setLegacyCounts] = useState(null);
  const query = { ...scope, overview, devices, water, ras, open: setTarget };

  if (denied) return <SectionState query={overview} />;
  const sync = async () => {
    setBusy(true);
    try { await refresh(); } finally { setBusy(false); }
  };
  const latest = [overview, devices, water, ras].map(q => q.asOfUtc).filter(Boolean).sort().at(-1);
  const issue = !online || failures.some(name => name !== "notifications");
  const jump = (id, state) => {
    if (id === "monitor-boxes") {
      setTerm("");
      setFilter({ state, rowId: "", search: "", page: 1 });
    }
    const panel = document.getElementById(id);
    panel?.focus({ preventScroll: true });
    panel?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return <div className="farm-monitor">
    <div className="title">
      <h1>{tr("Giám sát vận hành trang trại", "Farm operations monitoring")}</h1>
      <div className="sync" data-issue={issue}><span className="pulse"/>
        {!online ? tr("Mất kết nối", "Offline") : issue ? tr("Đồng bộ gián đoạn", "Sync interrupted") :
          tr("Đang đồng bộ", "Sync active")}</div>
      <span className="stamp"><Clock3 size={16}/>{tr("Cập nhật", "Updated")} {format.precise(latest).split(" · ")[0]}</span>
      <button type="button" className="refresh" disabled={busy || !online} onClick={sync}>
        <RefreshCw size={16} className={busy ? "animate-spin" : ""}/>{t("common.refresh")}</button>
    </div>
    <MonitoredAlert />
    <SectionState query={overview} />
    <Metrics {...query} jump={jump} legacyCounts={legacyCounts} />
    <Water {...query} />
    <div className="dual">
      <Devices {...query} page={page} changePage={setPage}/>
      <Incidents {...query} reload={() => refresh()} />
    </div>
    <BoxMonitoringSection scope={scope} filter={filter} change={setFilter} open={setTarget}
      term={term} setTerm={setTerm} rememberCounts={setLegacyCounts}/>
    {target && <MonitoringDrawer scope={scope} target={target} water={water} devices={devices}
      close={() => setTarget(null)}/>}
  </div>;
}

export default function Monitoring() {
  const { selectedAreaId, supportsFarmMonitoring } = useSelectedArea();
  const { search } = useLocation();
  return <Workspace key={JSON.stringify([selectedAreaId, supportsFarmMonitoring, search])} />;
}
