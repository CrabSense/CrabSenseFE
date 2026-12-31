import SectionState from "../states/SectionState";
import { Camera, ChevronUp, Cpu, RefreshCw } from "lucide-react";
import PropTypes from "prop-types";
import useTranslation from "../../../hooks/useTranslation";
import { deviceStates } from "../../../services/monitoringInventory";
import { cardFormat, devicePresentation, displayName } from "./dashboardCards";
import styles from "./DeviceDetails.module.css";

export default function DeviceDetails({ control, areaId, areas = [], standalone = false }) {
  const { t, language } = useTranslation();
  const { date, number } = cardFormat(language);
  const text = key => t("dashboard.cards." + key);
  const { data, state, filter, changePage, page, loading, refresh, toggle } = control;
  const areaLabel = id => {
    const area = areas.find(a => a.id === id);
    return area?.code || area?.name || "—";
  };
  const columns = ["device", ...(!areaId ? ["area"] : []), "status", "lastSignal", "notes"];
  const lastSignal = value => {
    const day = date(value);
    return day === "—" ? day : day + " " + date(value, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  };
  const Title = standalone ? "h1" : "h3";
  return (
    <section className={styles.panel} aria-label={text("deviceDetails")} aria-busy={loading}>
      <div className={styles.head}>
        <Title>{text("deviceDetails")}</Title>
        {areaId && <span className={styles.area}>{areaLabel(areaId)}</span>}
        <select aria-label={text("filterStatus")} value={state} onChange={e => filter(e.target.value)}>
          <option value="">{text("allStates")}</option>
          {deviceStates.map(key => <option value={key} key={key}>{text(key)}</option>)}
        </select>
        {standalone
          ? <button type="button" onClick={refresh} disabled={control.offline || control.refreshing} aria-label={t("dashboard.refresh")}><RefreshCw size={17} /></button>
          : <button type="button" onClick={() => {
            toggle();
            document.querySelector('[aria-controls="dashboard-devices"]')?.focus({ preventScroll: true });
          }} aria-label={text("collapse")}><ChevronUp size={20} /></button>}
      </div>
      <SectionState query={control} />
      {!data ? null : !data.items.length ? <p role="status">{data.deviceTotals.totalDevices ? text("empty") : t("monitoring.noRegisteredDevices")}</p>
        : <>
          <table className={styles.table}>
            <thead><tr>{columns.map(key => <th key={key} scope="col">{text(key)}</th>)}</tr></thead>
            <tbody>{data.items.map(row => {
              const Icon = row.deviceKind === "camera" ? Camera : Cpu;
              const device = devicePresentation(row);
              return <tr key={row.id}>
                <th scope="row"><span className={styles.device} title={row.code}>
                  <Icon size={18} aria-hidden="true" />{displayName(row)}
                </span></th>
                {!areaId && <td data-label={text("area")}>{areaLabel(row.areaId)}</td>}
                <td data-label={text("status")}><span className={styles.pill} data-state={row.state}>{text(device.status)}</span></td>
                <td data-label={text(device.camera ? "lastVerifiedFrame" : "lastSignal")}>{lastSignal(row.occurredAt)}</td>
                <td data-label={text("notes")}>{device.note ? text(device.note) : "—"}</td>
              </tr>;
            })}</tbody>
          </table>
          {(page > 1 || data.hasMore) && <div className={styles.pages}>
            <button type="button" disabled={page === 1} onClick={() => changePage(page - 1)}>{text("previous")}</button>
            <span>{text("page")} {number(page)}</span>
            <button type="button" disabled={!data.hasMore} onClick={() => changePage(page + 1)}>{text("next")}</button>
          </div>}
        </>}
    </section>
  );
}
DeviceDetails.propTypes = {
  control: PropTypes.object.isRequired, areaId: PropTypes.string,
  areas: PropTypes.array, standalone: PropTypes.bool,
};
