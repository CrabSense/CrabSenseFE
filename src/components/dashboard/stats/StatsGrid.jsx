import { lazy, Suspense, useState } from "react";
import { Activity, Box, CalendarDays, CircleCheck, FileText, Info, Layers, Scale, TriangleAlert } from "lucide-react";
import PropTypes from "prop-types";
import useTranslation from "@/hooks/useTranslation";
import StatCard from "./StatCard";
import DeviceDetails from "./DeviceDetails";
import useDeviceCard from "./useDeviceCard";
import { cardFormat, known } from "./dashboardCards";
import styles from "./StatsGrid.module.css";

const InventoryDrawer = lazy(() => import("../inventory/InventoryDrawer"));
const ProductionTodayDrawer = lazy(() => import("../production-today/ProductionTodayDrawer"));

function Line({ label, value, dot, icon: Icon, warn }) {
  return (
    <div className={styles.line} data-dot={dot} data-warn={warn}>
      {Icon && <Icon aria-hidden="true" />}
      <span>{label}</span>
      {value != null && <strong>{value}</strong>}
    </div>
  );
}

Line.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.string,
  dot: PropTypes.string,
  icon: PropTypes.elementType,
  warn: PropTypes.bool,
};

function Occupancy({ rate, percent }) {
  if (!known(rate)) return null;
  return (
    <svg className={styles.ring} viewBox="0 0 72 72" aria-hidden="true">
      <circle cx="36" cy="36" r="32" fill="none" stroke="#e4f0fa" strokeWidth="6" />
      <circle cx="36" cy="36" r="32" fill="none" stroke="#0b86ea" strokeWidth="6"
        pathLength="100" strokeDasharray={Math.min(rate, 100) + " 100"}
        strokeLinecap={rate ? "round" : "butt"} transform="rotate(-90 36 36)" />
      <text x="36" y="42" textAnchor="middle" fontSize={Number.isInteger(rate) ? "17" : "14"} fill="currentColor" fontWeight="500">
        {percent(rate)}
      </text>
    </svg>
  );
}

Occupancy.propTypes = { rate: PropTypes.number, percent: PropTypes.func.isRequired };

export default function StatsGrid({ overview, alertsExpanded, onToggleAlerts, areaId, areas, readOnly, reload }) {
  const { t, language } = useTranslation();
  const [selection, select] = useState(null);
  const devices = useDeviceCard(areaId);
  if (!overview) return null;
  const d = overview;
  const { number, percent, date, kg } = cardFormat(language);
  const tr = (vi, en) => language === "en" ? en : vi;
  const text = (key) => t("dashboard.cards." + key);
  const crabs = (count) => text(count === 1 ? "oneCrab" : "crabUnit");
  const totals = devices.open && !devices.readOnly && devices.data?.deviceTotals
    && Date.parse(devices.data.asOfUtc) >= Date.parse(d.lastUpdated) ? devices.data.deviceTotals : d;
  const hasDevices = totals.totalDevices > 0;
  const deviceRate = hasDevices ? totals.iotOnlinePercentage : null;
  const open = d.operationalOpenAlerts ?? d.openAlerts;
  const critical = d.operationalCriticalAlerts ?? d.criticalAlerts;
  const alertTone = critical > 0 ? "critical" : open > 0 ? "warning" : undefined;
  const inventory = selection?.card === "boxes" || selection?.card === "crabs";
  const openDetail = card => ({
    onDetail: select, expanded: selection?.card === card,
  });
  const today = (card, count) => ({
    card, value: number(count), unit: known(count) ? crabs(count) : undefined, ...openDetail(card),
    disabled: readOnly || !known(count),
  });
  const empty = (count, vi, en) => <Line icon={Info} label={count === 0 ? tr(vi, en) : text("failed")} />;

  return (
    <section className={styles.overview} aria-label={t("dashboard.kpiAria")} data-today-open={!!selection}>
      <h2 className={styles.title}><Activity aria-hidden="true" />{text("current")}</h2>
      <div className={styles.grid}>
        <StatCard card="crabs" value={number(d.livingCrabs)} unit={crabs(d.livingCrabs)} {...openDetail("crabs")}
          disabled={readOnly || !known(d.livingCrabs)}>
          <Line dot="green" label={text("molted")} value={number(d.moltedCrabs)} />
          <Line dot="blue" label={text("unmolted")} value={number(d.unmoltedCrabs)} />
        </StatCard>
        <StatCard card="boxes" value={number(d.occupiedBoxes)} unit={"/ " + number(d.totalBoxes)}
          {...openDetail("boxes")} disabled={readOnly || !known(d.totalBoxes)}
          visual={<Occupancy rate={d.occupancyRate} percent={percent} />}>
          <Line dot="green" label={text("available")} value={number(d.availableBoxes)} />
          <Line dot="gray" label={text("unavailable")} value={number(d.unavailableBoxes)} />
        </StatCard>
        <StatCard card="alerts" value={number(open)} unit={text("open")} tone={alertTone}
          expanded={alertsExpanded} onToggle={onToggleAlerts}>
          <Line dot="red" label={text("critical")} value={number(critical)} />
          <Line dot="amber" label={text("toReceive")} value={number(d.acknowledgeableAlerts)} />
        </StatCard>
        <StatCard card="devices" value={hasDevices ? number(totals.onlineDevices) : "—"}
          unit={hasDevices ? "/ " + number(totals.totalDevices) + " " + text("online").toLowerCase() : undefined}
          expanded={devices.open} onToggle={devices.toggle}
          visual={hasDevices && <b className={styles.rate}>{percent(deviceRate)}</b>}>
          {hasDevices ? <>
            <Line dot="red" label={text("offline")} value={number(totals.offlineDevices)} />
            <Line dot="gray" label={text("unknown")} value={number(totals.unknownDevices)} />
            {totals.maintenanceDevices > 0 && <Line dot="amber" label={text("maintenance")} value={number(totals.maintenanceDevices)} />}
            {totals.errorDevices > 0 && <Line dot="purple" label={text("error")} value={number(totals.errorDevices)} />}
          </> : <Line label={totals.totalDevices === 0 ? t("monitoring.noRegisteredDevices") : text("failed")} />}
        </StatCard>
      </div>
      <div id="dashboard-devices" hidden={!devices.open}>
        {devices.open && <DeviceDetails control={devices} areaId={areaId} areas={areas} />}
      </div>

      <h2 className={styles.title}>
        <CalendarDays aria-hidden="true" />{text("today")}
        <span>{date(d.lastUpdated)}</span>
      </h2>
      <div className={styles.grid}>
        <StatCard {...today("stocking", d.stockedToday)}>
          {d.stockedToday > 0 ? <>
            <Line icon={Layers} label={number(d.stockedLotsToday) + " " + text(d.stockedLotsToday === 1 ? "lot" : "lots")} />
            <Line icon={Box} label={number(d.stockedBoxesToday) + tr(" hộp được thả", " boxes stocked")} />
          </> : empty(d.stockedToday, "Chưa có lượt thả", "No stocking yet")}
        </StatCard>
        <StatCard {...today("molting", d.moltedToday)}>
          {d.moltedToday > 0 ? <>
            <Line icon={CircleCheck} label={d.moltedAtHarvestToday > 0
              ? number(d.moltedAtHarvestToday) + tr(" từ thu hoạch", " at harvest") : text("recorded")} />
            {d.moltsToReviewToday > 0 && <Line icon={TriangleAlert} warn
              label={number(d.moltsToReviewToday) + tr(" cần đối soát", " to review")} />}
          </> : empty(d.moltedToday, "Chưa ghi nhận lột", "No molts yet")}
        </StatCard>
        <StatCard {...today("harvest", d.harvestedToday)}>
          {known(d.harvestedToday) ? <>
            <Line icon={Scale} label={d.missingWeightCount > 0 ? tr("Thiếu số cân", "Missing weight") : kg(d.harvestWeightTodayKg)}
              warn={d.missingWeightCount > 0} />
            {d.harvestedToday > 0 && <Line icon={FileText} label={d.harvestVouchersToday > 0
              ? number(d.harvestVouchersToday) + tr(" phiếu", d.harvestVouchersToday === 1 ? " voucher" : " vouchers")
              : tr("Chưa xác minh phiếu", "Unverified voucher")} />}
          </> : empty(null)}
        </StatCard>
        <StatCard {...today("mortality", d.deathsToday)} tone={d.deathsToday > 0 ? "critical" : undefined}>
          {d.deathsToday > 0 ? <>
            <Line icon={CircleCheck} label={number(d.deathsToday) + tr(" đã xác nhận", " confirmed")} />
            {d.unknownCauseDeathsToday > 0 && <Line icon={Info} label={number(d.unknownCauseDeathsToday)
              + tr(" chưa rõ nguyên nhân", " unknown cause")} />}
          </> : empty(d.deathsToday, "Chưa ghi nhận cua chết", "No deaths recorded")}
        </StatCard>
      </div>
      <Suspense fallback={null}>
        {inventory && <InventoryDrawer {...{ areaId, areas, selection, overview, readOnly, reload }}
          onClose={() => select(null)} />}
        {selection && !inventory && <ProductionTodayDrawer {...{ areaId, areas, selection, overview, readOnly, reload }}
          onClose={() => select(null)} />}
      </Suspense>
    </section>
  );
}

StatsGrid.propTypes = { areaId: PropTypes.string, areas: PropTypes.array, overview: PropTypes.object,
  alertsExpanded: PropTypes.bool, onToggleAlerts: PropTypes.func, readOnly: PropTypes.bool, reload: PropTypes.func };
