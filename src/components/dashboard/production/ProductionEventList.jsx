import PropTypes from "prop-types";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, ChevronDown, ChevronRight, CircleAlert, FileText } from "lucide-react";
import { cardIcons } from "../stats/dashboardCards";
import { timeOf } from "./productionTrends";
import styles from "./ProductionDrawer.module.css";

import { causes, sources as moltSources } from "../production-today/productionToday";

const sources = { ...moltSources, mortality: ["Phiếu ghi nhận cua chết", "Mortality record"],
  harvest: ["Lịch sử thu hoạch", "Harvest history"] };

function EventRow({ row, format, series, harvest, showArea, showDay, readOnly, onVoucher }) {
  const { date, number, tr } = format;
  const { search } = useLocation();
  const stamp = value => date(value) + " · " + timeOf(date, value);
  const grams = value => value == null ? "—" : number(value) + " g";
  const type = series.find(s => s.category === row.category);
  const isHarvest = row.category === "harvest";
  const location = [row.boxCode, row.rowCode, showArea && row.areaCode].filter(Boolean).join(" · ");
  const fields = [
    [tr("Khu nuôi", "Area"), row.areaCode],
    [tr("Lô cua", "Lot"), row.lotCode || "—"],
    [tr("Thời gian (UTC+7)", "Time (UTC+7)"), stamp(row.occurredAt)],
    [tr("Nguồn ghi nhận", "Recorded via"), Object.hasOwn(sources, row.source) ? tr(...sources[row.source]) : "—"],
    [tr("Trước khi lột", "Before molt"), row.category === "molting" && grams(row.weightBeforeGram)],
    [tr("Sau khi lột", "After molt"), row.category === "molting" && grams(row.weightAfterGram)],
    [tr("Khối lượng", "Weight"), row.category !== "molting" && grams(row.weightGram)],
    [tr("Nguyên nhân", "Cause"), row.category === "mortality" &&
      (Object.hasOwn(causes, row.cause) ? tr(...causes[row.cause]) : "—")],
    [tr("Xác nhận lúc", "Confirmed at"), row.confirmedAt && stamp(row.confirmedAt)],
    [tr("Phiếu thu hoạch", "Voucher"), isHarvest && (row.voucher?.code || tr("Chưa xác minh", "Unverified"))],
    [tr("Hoàn tất phiếu", "Voucher completed"), row.voucher && stamp(row.voucher.completedAt)],
    [tr("Xác nhận phiếu", "Voucher confirmed"), row.voucher?.confirmedAt && stamp(row.voucher.confirmedAt)],
    [isHarvest ? tr("Ghi nhận lột", "Molt recorded") : tr("Thu hoạch", "Harvested"),
      row.reviewAgainstUtc && stamp(row.reviewAgainstUtc)],
  ];
  const box = new URLSearchParams({ farmingAreaId: row.areaId, itemId: row.boxId });
  return <details className={styles.row}>
    <summary>
      <span className={styles.icon} data-kind={harvest ? "harvest" : row.category}>
        <img alt="" src={import.meta.env.BASE_URL + "icons/" + cardIcons[harvest ? "crabs" : row.category] + ".svg"} />
      </span>
      <span className={styles.identity}>
        <strong>{row.crabCode || "—"}</strong>
        <span>{location}</span>
        {!harvest && <span style={{ color: type.color }}>
          {type.label}{isHarvest && " · " + grams(row.weightGram)}
        </span>}
        {!harvest && row.reviewAgainstUtc && <span className={styles.caution}>
          <CircleAlert size={14} />{tr("Cần đối soát thời gian", "Check event times")}
        </span>}
      </span>
      {harvest ? <strong>{grams(row.weightGram)}</strong> : <time dateTime={row.occurredAt}>
        {showDay && <span>{date(row.occurredAt)}</span>}{timeOf(date, row.occurredAt)}
      </time>}
      <ChevronRight size={17} aria-hidden="true" />
    </summary>
    <div className={styles.expanded}>
      {row.reviewAgainstUtc && <p className={styles.caution}>
        <CircleAlert size={15} />{tr("Cần đối soát thời gian. Giờ ghi nhận lột muộn hơn giờ thu hoạch.",
          "Check event times. The molt was logged after harvest.")}
      </p>}
      <dl>{fields.filter(([, value]) => value).map(([label, value]) =>
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {!readOnly && <div className={styles.links}>
        <Link to={"/dashboard/cards/boxes?" + box} state={{ dashboardSearch: search }}>
          {tr("Xem hộp nuôi", "View box")}<ArrowUpRight size={15} />
        </Link>
        {row.voucher && <button type="button" onClick={e => onVoucher(row, e.currentTarget)}>
          <FileText size={15} />{tr("Xem phiếu", "View voucher")}
        </button>}
      </div>}
    </div>
  </details>;
}

export default function ProductionEventList({ data, ...props }) {
  const { tr } = props.format;
  const renderRow = row => <EventRow key={row.category + row.eventId} row={row} {...props} />;
  if (!data.items.length) return <p className={styles.message} role="status">
    {tr("Không có sự kiện phù hợp.", "No matching events.")}
  </p>;
  if (!props.harvest || (data.voucherCount <= 1 && data.items.every(r => r.voucher)))
    return data.items.map(renderRow);
  const groups = new Map();
  for (const row of data.items) {
    const id = row.voucher?.id || "";
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(row);
  }
  return Array.from(groups, ([id, rows]) => <details key={id} className={styles.voucherGroup} open>
    <summary><FileText size={16} />{rows[0].voucher?.code || tr("Chưa xác minh phiếu", "Unverified voucher")}
      <ChevronDown size={17} />
    </summary>
    {rows.map(renderRow)}
  </details>);
}

const props = {
  format: PropTypes.object.isRequired, series: PropTypes.array.isRequired, harvest: PropTypes.bool.isRequired,
  readOnly: PropTypes.bool.isRequired, onVoucher: PropTypes.func.isRequired, showArea: PropTypes.bool, showDay: PropTypes.bool,
};
EventRow.propTypes = { ...props, row: PropTypes.object.isRequired };
ProductionEventList.propTypes = { ...props, data: PropTypes.object.isRequired };
