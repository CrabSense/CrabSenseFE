import { ArrowLeft, Bell } from "lucide-react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useDashboardQuery } from "../../hooks/useDashboardRefresh";
import useSelectedArea from "../../hooks/useSelectedArea";
import useTranslation from "../../hooks/useTranslation";
import alertService from "../../services/alertService";
import { canMonitor, groupTitle, guidance, returnPath, statusLabel } from "../dashboard/alerts/alertFlow";

export default function MonitoredAlert() {
  const [params] = useSearchParams();
  const { state } = useLocation();
  const { selectedAreaId, selectedArea } = useSelectedArea();
  const { language } = useTranslation();
  const tr = (vi, en) => language === "en" ? en : vi;
  const id = params.get("alertId");
  const enabled = !!id && !!selectedAreaId && selectedAreaId === params.get("farmingAreaId");
  // /alerts/{id} is scoped on the server. Reject any changed target before rendering it.
  const query = useDashboardQuery("monitoredAlert", [selectedAreaId, id], async signal => {
    let alert;
    try {
      alert = await alertService.getById(id, signal);
    } catch (error) {
      if (error.status === 404) return { alert: null };
      throw error;
    }
    return { alert: alert?.id === id && alert.farmingAreaId === selectedAreaId && canMonitor(alert) ? alert : null };
  }, { enabled, scoped: false });
  if (!id) return null;
  const alert = query.readOnly ? null : query.data?.alert;
  const source = alert?.source;
  const warning = source && guidance(source, tr).warning;
  return <section className="rounded-2xl border border-[#beded8] bg-white p-4 text-sm text-[#163750]">
    <Link className="mb-2 inline-flex items-center gap-2 font-medium text-[#087b72]"
      to={returnPath(selectedAreaId, state?.dashboardSearch)}>
      <ArrowLeft size={16} />{tr("Quay lại Dashboard", "Back to Dashboard")}
    </Link>
    {alert ? <>
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <Bell size={18} />{groupTitle(source.sourceKind, tr)} · {statusLabel(alert.status, tr)}
      </h2>
      <p className="mt-1 break-words">{[selectedArea?.code, source.boardRole, alert.sourceLabel].filter(Boolean).join(" · ")}</p>
      {source.stationLinked === false && <p className="mt-1 text-amber-800">
        {tr("Chưa khớp cấu hình trạm WaterBench.", "WaterBench station configuration mismatch.")}
      </p>}
      {warning && <p className="mt-1 text-amber-800">{warning.join(". ")}</p>}
    </> : <p role="status">{query.loading ? tr("Đang kiểm tra nguồn…", "Checking source…") :
      tr("Chưa xác minh được nguồn cảnh báo trong khu nuôi này.", "Cannot verify the alert source in this area.")}</p>}
  </section>;
}
