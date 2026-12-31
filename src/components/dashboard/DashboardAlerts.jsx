import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import PropTypes from "prop-types";
import {
  Activity, ArrowRight, Bell, Camera, ChevronRight, Droplets,
  MonitorX, Search, TriangleAlert, WifiOff,
} from "lucide-react";
import useTranslation from "../../hooks/useTranslation";
import useSelectedArea from "../../hooks/useSelectedArea";
import { useRefreshSchedule } from "../../hooks/useDashboardRefresh";
import authService from "../../services/authService";
import alertService from "../../services/alertService";
import { cardPath } from "./details/navigation";
import { cardFormat } from "./stats/dashboardCards";
import { groupSubtitle, groupTitle, mayReceive } from "./alerts/alertFlow";
import AlertDetailDrawer from "./alerts/AlertDetailDrawer";
import styles from "./DashboardAlerts.module.css";

const icons = {
  kiosk: MonitorX, waterbench: WifiOff, device: WifiOff, sensor: Activity, threshold: Droplets,
  tank: Droplets, camera: Camera, verify: Search,
};
const groupKey = group => [group.areaId, group.kind].join("/");
const iconFor = kind => Object.hasOwn(icons, kind) ? icons[kind] : TriangleAlert;

export default function DashboardAlerts({ overview, reload, refreshing, renderPreview }) {
  const { language } = useTranslation();
  const { areas, selectedAreaId } = useSelectedArea();
  const schedule = useRefreshSchedule();
  const { search } = useLocation();
  const dashboardParams = new URLSearchParams(search);
  dashboardParams.set("farmingAreaId", selectedAreaId || "all");
  const returnState = { dashboardSearch: "?" + dashboardParams,
    ...(renderPreview && { monitoringAreaId: selectedAreaId || "all" }) };
  const tr = (vi, en) => language === "en" ? en : vi;
  const { number } = cardFormat(language);
  const [selected, setSelected] = useState(null);
  const [pending, setPending] = useState(null);
  const [notice, setNotice] = useState(null);
  const trigger = useRef(null);
  const inFlight = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const role = authService.getStoredUser()?.role;
  const groups = overview.alertGroups;
  const valid = Array.isArray(groups) && groups.every(group =>
    (group.kind === "verify" && !group.areaId || ((!selectedAreaId || group.areaId === selectedAreaId) &&
      areas.some(a => a.id === group.areaId))) &&
    group.items?.length && group.items.every(i => i.farmingAreaId === group.areaId && i.source?.sourceKind === group.kind));
  const group = valid && groups.find(g => groupKey(g) === selected?.key);
  const item = group?.items?.find(i => i.id === selected?.id);
  const canAct = !!item && mayReceive(role, item);
  const lostSelection = selected && !item;
  const openCount = overview.operationalOpenAlerts ?? overview.openAlerts;
  const stats = [
    [openCount, tr("Đang mở", "Open")],
    [overview.acknowledgedAlerts, tr("Đã tiếp nhận", "Acknowledged")],
    [overview.acknowledgeableAlerts, tr("Có thể tiếp nhận", "Can acknowledge")],
  ];

  function select(key, id) {
    setNotice(null);
    setSelected(id ? { key, id } : null);
  }

  async function acknowledge() {
    if (inFlight.current || refreshing || !canAct || schedule.snapshot().denied || !schedule.snapshot().online) return;
    inFlight.current = true;
    setNotice(null);
    setPending(item.id);
    try {
      await alertService.acknowledge(item.id);
      if (mounted.current) setNotice({ id: item.id, message: tr("Đã tiếp nhận cảnh báo.", "Alert acknowledged.") });
    } catch (error) {
      if (mounted.current && [401, 403].includes(error?.status)) {
        schedule.revoke();
        return;
      }
      if (mounted.current) setNotice({ id: item.id, error: true, message: [404, 409].includes(error?.status)
        ? tr("Cảnh báo đã thay đổi. Vui lòng kiểm tra lại.", "The alert changed. Please review it again.")
        : tr("Không thể tiếp nhận. Hãy kiểm tra kết nối và thử lại.", "Could not acknowledge. Check your connection and retry.") });
    } finally {
      if (mounted.current && !schedule.snapshot().denied) await reload();
      if (mounted.current) setPending(null);
      inFlight.current = false;
    }
  }

  return (
    <section className={renderPreview ? undefined : styles.panel}
      aria-labelledby={renderPreview && valid ? "monitor-heading" : "attention-heading"}>
      {renderPreview && valid ? renderPreview(groups, (event, group) => {
        trigger.current = event.currentTarget;
        select(groupKey(group), group.items[0].id);
      }) : <>
      <div className={styles.header}>
        <h2 id="attention-heading"><Bell aria-hidden="true" />{tr("Cảnh báo cần chú ý", "Alerts requiring attention")}</h2>
        <Link to={cardPath("alerts", selectedAreaId)} state={returnState}>
          {tr("Xem tất cả", "View all")} <ArrowRight size={16} aria-hidden="true" /></Link>
      </div>
      {!valid ? <p className={styles.notice} role="alert">
        {tr("Chưa tải được chi tiết cảnh báo.", "Alert details unavailable.")}{" "}
        <button type="button" onClick={() => reload()} disabled={refreshing}>{tr("Thử lại", "Retry")}</button>
      </p> : <>
        <dl className={styles.stats}>
          {stats.map(([value, label]) => <div key={label}><dt>{label}</dt><dd>{number(value)}</dd></div>)}
        </dl>
        {overview.openAlerts > openCount && <p className={styles.scopeNote}>
          {tr("Cảnh báo lột xác được theo dõi riêng ở mục Cua nghi lột cần kiểm tra.",
            "Molting alerts are tracked separately in Suspected molting.")}
        </p>}
        {lostSelection && <p role="status" className={styles.notice}>
          {tr("Cảnh báo đã thay đổi hoặc không còn trong danh sách nhanh.", "Alert changed or left this preview.")}{" "}
          <button type="button" onClick={() => select(null, null)}>{tr("Đóng", "Close")}</button></p>}
        {!item && notice && <p role={notice.error ? "alert" : "status"} className={styles.notice}>{notice.message}</p>}
        {!groups.length && <p className={styles.notice}>{openCount === 0
          ? tr("Không có cảnh báo vận hành đang mở.", "No open operational alerts.")
          : tr("Chưa tải được nhóm cảnh báo.", "Alert groups unavailable.")}</p>}
        {groups.map(g => {
          const key = groupKey(g);
          const Icon = iconFor(g.kind);
          const area = areas.find(a => a.id === g.areaId);
          return <article key={key} className={styles.group} data-kind={g.kind}
            data-level={g.kind === "verify" ? "verify" : g.severity}>
            <button className={styles.row} type="button" aria-haspopup="dialog" aria-expanded={group === g}
              onClick={event => { trigger.current = event.currentTarget; select(key, g.items[0].id); }}>
              <span className={styles.icon}><Icon size={24} aria-hidden="true" /></span>
              <span className={styles.name}>{groupTitle(g.kind, tr)}
                {!selectedAreaId && area && <small> · {area.code || area.name}</small>}
                <span className={styles.subtitle}>{groupSubtitle(g, tr)}</span>
              </span>
              <span className={styles.count}>{number(g.count)}</span>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </article>;
        })}
      </>}
      </>}
      {renderPreview && lostSelection && <p role="status">{tr("Cảnh báo đã thay đổi.", "Alert changed.")}</p>}
      {item && <AlertDetailDrawer group={group} area={areas.find(a => a.id === group.areaId)} item={item}
        icon={iconFor(group.kind)} asOf={overview.asOfUtc ?? overview.lastUpdated} trigger={trigger.current}
        onClose={() => select(null, null)} onSelect={id => select(groupKey(group), id)}
        canAct={canAct} busy={!!pending} readOnly={refreshing} onReceive={acknowledge}
        notice={notice?.id === item.id ? notice : null} returnState={returnState} />}
    </section>
  );
}

DashboardAlerts.propTypes = {
  renderPreview: PropTypes.func,
  overview: PropTypes.object.isRequired, reload: PropTypes.func.isRequired, refreshing: PropTypes.bool,
};
