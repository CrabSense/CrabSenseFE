import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { ArrowUpRight, Box, ChevronRight, CircleHelp, Info, Power, Search, Waves, WifiOff } from "lucide-react";
import useTranslation from "../../../hooks/useTranslation";
import { explicitArea } from "../../../services/rasWaterModel";
import SectionState from "../states/SectionState";
import ChooseArea from "../states/ChooseArea";
import EquipmentIcon from "./EquipmentIcon";
import RasPumpDrawer from "./RasPumpDrawer";
import { describePump, filterPumps, rasPath, signalTime, states } from "./rasEquipment";
import useRasEquipmentOverview from "./useRasEquipmentOverview";
import styles from "./RasEquipmentOverview.module.css";

const cards = [
  ["on", Power, states.on],
  ["off", Power, states.off],
  ["offline", WifiOff, states.offline],
  ["unconfirmed", CircleHelp, ["Chưa xác nhận", "Unconfirmed"]],
];
const initialFilters = { search: "", status: "", check: false };

function PumpFilters({ filters, update, tr }) {
  const placeholder = tr("Tìm máy bơm", "Search pumps");
  const all = tr("Tất cả trạng thái", "All statuses");
  return <div className={styles.filters}>
    <label><Search size={18} aria-hidden="true" />
      <input type="search" placeholder={placeholder} aria-label={placeholder} value={filters.search}
        onChange={e => update({ ...filters, search: e.target.value })} />
    </label>
    <select aria-label={all} value={filters.status} onChange={e => update({ ...filters, status: e.target.value })}>
      <option value="">{all}</option>
      {cards.map(([key, , title]) => <option key={key} value={key}>{tr(...title)}</option>)}
    </select>
    <button type="button" role="switch" aria-checked={filters.check}
      onClick={() => update({ ...filters, check: !filters.check })}>
      <span aria-hidden="true" />{tr("Cần kiểm tra", "Needs attention")}
    </button>
  </div>;
}

function PumpTable({ rows, selectedId, select, tr }) {
  const controller = tr("Bộ điều khiển", "Controller");
  const signal = tr("Tín hiệu cuối", "Last signal");
  return <div className={styles.tableWrap}>
    <table className={styles.table} aria-label={tr("Máy bơm RAS", "RAS pumps")}>
      <thead><tr>
        <th scope="col">{tr("Thiết bị", "Equipment")}</th>
        <th scope="col">{tr("Vị trí", "Location")}</th>
        <th scope="col">{controller}</th>
        <th scope="col">{tr("Trạng thái", "Status")}</th>
        <th scope="col">{signal}</th>
        <th aria-hidden="true" />
      </tr></thead>
      <tbody>{rows.map(p => <tr key={p.id} data-selected={selectedId === p.id}>
        <th scope="row">
          <button className={styles.machine} type="button" aria-haspopup="dialog" aria-expanded={selectedId === p.id}
            onClick={event => select({ id: p.id, trigger: event.currentTarget })}>
            <EquipmentIcon group={p.group} />
            <span>{p.title}<small>{p.label}</small></span>
          </button>
        </th>
        <td>{p.tank}</td>
        <td><span className={styles.mobileLabel}>{controller} · </span>{p.controller}</td>
        <td><span className={styles.badge} data-kind={p.state}>{tr(...states[p.state])}</span></td>
        <td><span className={styles.mobileLabel}>{signal} · </span>
          {p.reportedAt ? <time dateTime={p.reportedAt}>{signalTime(p.reportedAt)}</time> : "—"}
        </td>
        <td><ChevronRight size={19} aria-hidden="true" /></td>
      </tr>)}</tbody>
    </table>
  </div>;
}

function OverviewContent({ query, areaCode, tr }) {
  const { equipment, summary, farmingAreaId } = query.data;
  const [filters, setFilters] = useState(initialFilters);
  const [selection, select] = useState(null);
  const pumps = equipment.map(p => describePump(p, tr));
  const filtered = filterPumps(pumps, filters);
  const selected = pumps.find(p => p.id === selection?.id);
  const missing = pumps.filter(p => p.state === "unlinked").length;
  const progress = Math.round(100 * summary.configuredGroups / summary.totalGroups);
  const configured = tr("bơm đã cấu hình", "pumps configured");
  useEffect(() => {
    if (selection && !selected) select(null);
  }, [selection, selected]);

  return <>
    <p className={styles.inventory} data-ras-open={!!selected}>{pumps.length} {tr("máy bơm cần theo dõi", pumps.length === 1 ? "pump monitored" : "pumps monitored")}</p>
    <dl className={styles.cards}>
      {cards.map(([key, Icon, title]) =>
        <div key={key} data-kind={key} data-active={summary[key] > 0} className={styles.card}>
          <dt><span className={styles.icon}><Icon aria-hidden="true" /></span>{tr(...title)}</dt>
          <dd>{summary[key]}</dd>
        </div>)}
    </dl>
    <PumpFilters filters={filters} update={setFilters} tr={tr} />
    {filtered.length ? <PumpTable rows={filtered} selectedId={selected?.id} select={select} tr={tr} />
      : <div className={styles.blank} role="status">
        {tr("Không có máy bơm phù hợp.", "No matching pumps.")}
        <button type="button" onClick={() => setFilters(initialFilters)}>{tr("Xóa bộ lọc", "Clear filters")}</button>
      </div>}
    <div className={styles.progress}>
      <div><span>{summary.configuredGroups}/{summary.totalGroups} {configured}</span><span>{progress}%</span></div>
      <progress value={summary.configuredGroups} max={summary.totalGroups} aria-label={configured} />
    </div>
    <footer className={styles.footer}>
      {missing > 0 && <span><Info size={18} aria-hidden="true" />
        {tr(`Chưa liên kết bộ điều khiển cho ${missing === pumps.length && missing > 1 ? "cả " : ""}${missing} bơm.`,
          `${missing} pump${missing === 1 ? " has" : "s have"} no controller linked.`)}</span>}
      {!query.readOnly && <Link to={rasPath("simulation-3d", farmingAreaId)}><Box aria-hidden="true" size={19} />
        {tr("Xem mô phỏng 3D", "View 3D simulation")}<ArrowUpRight aria-hidden="true" size={17} />
      </Link>}
    </footer>
    {selected && <RasPumpDrawer pump={selected} areaCode={areaCode} query={query} tr={tr}
      trigger={selection.trigger} close={() => select(null)} />}
  </>;
}

export default function RasEquipmentOverview({ areaId, areaCode, areasLoading, refreshKey }) {
  const { language } = useTranslation();
  const tr = (vi, en) => language === "en" ? en : vi;
  const hasArea = !areasLoading && explicitArea(areaId);
  const query = useRasEquipmentOverview(hasArea ? areaId : null, refreshKey);
  const { data } = query;
  const loading = areasLoading || query.loading;
  let message;
  if (!loading && !hasArea) message = tr("Chọn một khu nuôi để xem thiết bị RAS.", "Select an area to view RAS equipment.");
  else if (data && !data.hasRasSystem) message = tr("Chưa thiết lập hệ thống RAS", "No RAS system set up");
  else if (data && !data.equipment.length) message = tr("Chưa khai báo máy bơm RAS cho khu nuôi này.", "No RAS pumps registered for this area.");

  return <div className={styles.layout}>
    <section className={styles.panel} aria-labelledby="ras-overview-title" aria-busy={loading}>
      <header className={styles.heading}>
        <h2 id="ras-overview-title" tabIndex={-1}><Waves aria-hidden="true" />
          {tr("Tổng quan thiết bị RAS", "RAS equipment overview")}</h2>
        {hasArea && areaCode && <span className={styles.code}>{areaCode}</span>}
        {hasArea && !query.readOnly && <Link to={rasPath("ras-management", areaId)}>{tr("Quản lý RAS", "Manage RAS")}
          <ArrowUpRight size={18} aria-hidden="true" /></Link>}
      </header>
      <SectionState query={query} />
      {message && <div className={styles.blank} role="status"><strong>{message}</strong>
        {!hasArea && <ChooseArea />}
      </div>}
      {data?.equipment.length > 0 && <OverviewContent key={areaId} query={query} areaCode={areaCode} tr={tr} />}
    </section>
  </div>;
}

const shared = { query: PropTypes.object.isRequired, areaCode: PropTypes.string, tr: PropTypes.func.isRequired };
RasEquipmentOverview.propTypes = { areaId: PropTypes.string, areaCode: PropTypes.string, areasLoading: PropTypes.bool, refreshKey: PropTypes.string };
OverviewContent.propTypes = shared;
PumpFilters.propTypes = { filters: PropTypes.object.isRequired, update: PropTypes.func.isRequired, tr: shared.tr };
PumpTable.propTypes = { rows: PropTypes.array.isRequired, selectedId: PropTypes.string, select: PropTypes.func.isRequired, tr: shared.tr };
