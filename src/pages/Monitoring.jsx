// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import useMonitoring from "../hooks/useMonitoring";
import useRasWater from "../hooks/useRasWater";
import useSelectedArea from "../hooks/useSelectedArea";
import useTranslation from "../hooks/useTranslation";

import PageReveal from "../components/ui/PageReveal";

import MonitoredAlert from "../components/monitoring/MonitoredAlert";
import MonitoringHeader from "../components/monitoring/MonitoringHeader";
import MonitoringLoading from "../components/monitoring/MonitoringLoading";
import MonitoringError from "../components/monitoring/MonitoringError";

import EnvironmentGrid from "../components/monitoring/environment/EnvironmentGrid";
import MonitoringSummaryGrid from "../components/monitoring/summary/MonitoringSummaryGrid";
import BoxMonitoringSection from "../components/monitoring/boxes/BoxMonitoringSection";

import { useSearchParams } from "react-router-dom";
import authService from "../services/authService";
import { ranges, waterFormat, thresholdText } from "../components/dashboard/water/waterQuality";
import useWaterQuality from "../components/dashboard/water/useWaterQuality";
import { Indicator } from "../components/dashboard/water/WaterStatus";
import { MetricValue } from "../components/dashboard/water/WaterChart";
import SectionState from "../components/dashboard/states/SectionState";
import waterStyles from "../components/dashboard/water/WaterOverview.module.css";
import { RefreshCw } from "lucide-react";

// Keep the exact Dashboard source visible alongside the generic IoT inventory.
function DashboardWaterFocus() {
  const [params] = useSearchParams();
  const { selectedAreaId, selectedArea, areasLoading } = useSelectedArea();
  const { language } = useTranslation();
  const format = waterFormat(language);
  const linked = params.get("from") === "dashboard" && selectedAreaId === params.get("farmingAreaId");
  const range = linked && Object.hasOwn(ranges, params.get("waterRange")) ? params.get("waterRange") : "1h";
  const kind = linked && params.get("waterMetric");
  const source = linked && params.get("waterSource");
  const allowed = authService.getStoredUser()?.role === "FarmAdministrator" && !areasLoading &&
    selectedArea?.id === selectedAreaId && !!selectedAreaId;
  const query = useWaterQuality(allowed ? selectedAreaId : null, range);
  const field = query.data?.metrics?.[0]?.isFieldEstimate;
  if (!allowed || (!linked && !field)) return null;
  const items = query.data?.metrics.filter(m => (!kind || kind === m.kind) && (!source || source === m.sourceId));
  return <section className={waterStyles.layout}>
    <div className={waterStyles.panel}>
      <h2 className="mb-3 font-semibold">{field ? "WaterBench · ESP32 Slave" : format.tr("Nguồn đo trên Dashboard", "Dashboard readings")} · {selectedArea?.code}</h2>
      <SectionState query={query} />
      {items?.length === 0 && <p>{format.tr("Nguồn đo đã thay đổi.", "Reading source changed.")}</p>}
      <div className={waterStyles.grid}>
        {items?.map(m => <div key={m.kind} className={waterStyles.card} data-kind={m.kind} style={{cursor:"default"}}>
          <p className={waterStyles.sampleTitle}><Indicator kind={m.kind} tr={format.tr} /></p>
          <MetricValue metric={m} format={format} />
          <p className={waterStyles.meta}>{m.sensorCode || (m.source === "waterbench" ? "WaterBench" : "RAS")} · {format.precise(m.lastValidMeasuredAt)}</p>
          {!m.isFieldEstimate && <p className={waterStyles.limit}>{thresholdText(m, format)}</p>}
        </div>)}
      </div>
    </div>
  </section>;
}

function Monitoring() {
  const { t } = useTranslation();
  const { selectedAreaId, selectedArea, areasLoading } = useSelectedArea();
  const waterArea=!areasLoading && selectedArea?.id===selectedAreaId ? selectedAreaId : null;
  const ras=useRasWater(waterArea);

  const { data, loading, refreshing, error, reload, refreshInterval } =
    useMonitoring(selectedAreaId);

  if (loading) {
    return (
      <main className="mx-auto w-full min-w-0 max-w-[1600px] text-[#153b56]">
        <MonitoringLoading />
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto w-full min-w-0 max-w-[1600px] text-[#153b56]">
        <MonitoredAlert />
        <MonitoringError
          message={error}
          onRetry={reload}
          refreshing={refreshing}
        />
      </main>
    );
  }

  return (
    <main className="mx-auto w-full min-w-0 max-w-[1600px] space-y-6 text-[#153b56]">
      <MonitoredAlert />
      {/* MONITORING HEADER */}
      <PageReveal delay={0}>
        <MonitoringHeader
          syncedAt={data?.syncedAt}
          refreshing={refreshing}
          onRefresh={reload}
        />
      </PageReveal>

      <DashboardWaterFocus />
      {/* AUTO REFRESH INFORMATION */}
      <PageReveal delay={70}>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#dcebe8] bg-[#ffffff] px-4 py-3">
          <div className="flex items-center gap-2">
            <RefreshCw
              size={14}
              className={[
                "text-[#147e75]",
                refreshing ? "animate-spin" : "",
              ].join(" ")}
            />

            <span className="text-xs font-medium text-[#244b60]">
              {t("monitoring.autoRefresh")}
            </span>

            <span className="rounded-md border border-[#147e75]/20 bg-[#147e75]/[0.05] px-2 py-1 text-[10px] font-semibold text-[#147e75]">
              {t("monitoring.every")} {refreshInterval}s
            </span>
          </div>

          <span className="text-[11px] text-[#526f79]">
            {refreshing
              ? t("monitoring.syncingData")
              : t("monitoring.refreshActive")}
          </span>
        </div>
      </PageReveal>

      {/* WATER QUALITY & IoT DEVICES */}
      <PageReveal delay={140}>
        <EnvironmentGrid readings={ras.readings} now={ras.now} areaId={waterArea} devices={data?.farmingAreaId === waterArea && waterArea ? data.areaDevices : null} />
      </PageReveal>

      {/* BOX HEALTH SUMMARY */}
      <PageReveal delay={220}>
        <MonitoringSummaryGrid summary={data?.summary} boxes={data?.items} scoped={Boolean(waterArea && data?.farmingAreaId === waterArea)} />
      </PageReveal>

      {/* BOX MONITORING TABLE */}
      <PageReveal delay={0}>
        <BoxMonitoringSection boxes={data?.items ?? []} />
      </PageReveal>
    </main>
  );
}

export default Monitoring;
